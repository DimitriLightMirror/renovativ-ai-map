import { useEffect, useMemo, useRef, useState } from 'react';
import type { NhsSite, ScenarioId, SiteForecast } from '../data/nhsDemo';
import { MITIGATIONS, forecastFor, mitigationById } from '../data/nhsDemo';

type VisualMode = 'thermal' | 'humidity' | 'solar' | 'airflow';

interface Props {
  site: NhsSite;
  scenario: ScenarioId;
  satelliteOn: boolean;
  horizonHours: number;
  tempThreshold: number;
  rhThreshold: number;
  initialMitigationId?: string | null;
  onClose: () => void;
}

interface Handles {
  renderer: any; scene: any; camera: any; controls: any; modelGroup: any; targetMesh: any;
  sideMat: any; roofMat: any; heatPts: any; humPts: any; solarGroup: any; airGroup: any;
  groundMat: any; sun: any; hemi: any; levelLines: any;
  resetCamera: () => void; height: number; span: number;
}

let threePromise: Promise<void> | null = null;
function loadThree(): Promise<void> {
  if ((window as any).THREE?.OrbitControls && (window as any).THREE?.GLTFExporter) return Promise.resolve();
  if (threePromise) return threePromise;
  const urls = [
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/exporters/GLTFExporter.js',
  ];
  threePromise = urls.reduce((chain, url) => chain.then(() => new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url; s.async = true;
    const timer = window.setTimeout(() => reject(new Error('3D library timed out')), 20000);
    s.onload = () => { window.clearTimeout(timer); resolve(); };
    s.onerror = () => { window.clearTimeout(timer); reject(new Error('Could not load 3D library')); };
    document.head.appendChild(s);
  })), Promise.resolve());
  return threePromise;
}

const R = 6378137;
const CIRC = 2 * Math.PI * R;
const mercX = (lng: number) => ((lng + 180) / 360) * CIRC;
const mercNorthY = (lat: number) => ((1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2) * CIRC;

function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function localMeters(lng: number, lat: number, clng: number, clat: number): [number, number] {
  return [(lng - clng) * 111320 * Math.cos((clat * Math.PI) / 180), (lat - clat) * 111320]; // east, north
}

function makeExtrusion(THREE: any, polygon: [number, number][], height: number, mats: any[], clng: number, clat: number) {
  let xy = polygon.map(([la, ln]) => localMeters(ln, la, clng, clat));
  const area = xy.reduce((s, p, i) => { const q = xy[(i + 1) % xy.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (area < 0) xy = [...xy].reverse();
  const shape = new THREE.Shape(xy.map((p) => new THREE.Vector2(p[0], p[1])));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mats);
}

function prismBlenderScript(site: NhsSite, f: SiteForecast, mitigationId: string | null): string {
  const pts = site.polygon.map(([la, ln]) => { const [x, y] = localMeters(ln, la, site.lng, site.lat); return [Number(x.toFixed(3)), Number(y.toFixed(3))]; });
  const neighbours = site.neighbors.map((n) => ({ pts: n.polygon.map(([la, ln]) => { const [x, y] = localMeters(ln, la, site.lng, site.lat); return [Number(x.toFixed(3)), Number(y.toFixed(3))]; }), h: n.heightM }));
  const rgb = f.riskScore >= 68 ? [0.95, 0.28, 0.18] : f.riskScore >= 46 ? [0.95, 0.58, 0.15] : [0.2, 0.72, 0.62];
  return `# LightMirror / Renovativ — real OSM footprint Blender model
# Footprint: OpenStreetMap way ${site.osmId} (ODbL, (c) OpenStreetMap contributors).
# Generated in browser from exact WGS84 footprint projected to local metres (X=east, Y=north, Z=up).
# No Google Maps proprietary 3D mesh is included.
import bpy, bmesh, math, os

SITE_NAME = ${JSON.stringify(site.block)}
POINTS = ${JSON.stringify(pts)}
NEIGHBOURS = ${JSON.stringify(neighbours)}
HEIGHT_M = ${site.heightM}
LEVELS = ${site.levels}

def make_mat(name, rgba, rough=0.55):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgba, 1.0)
    if m.node_tree is None:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*rgba, 1.0)
        bsdf.inputs['Roughness'].default_value = rough
    return m

def extrude(name, pts, h, mat):
    n = len(pts)
    verts = [(x, y, 0.0) for x, y in pts] + [(x, y, h) for x, y in pts]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        faces.append((i, (i + 1) % n, (i + 1) % n + n, i + n))
    me = bpy.data.meshes.new(name + '_Mesh')
    me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob

# Clear only the current scene objects so the script is self-contained.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

target_mat = make_mat('Modelled heat risk - ${rgb[0]} ${rgb[1]} ${rgb[2]}', (${rgb.join(', ')}))
ctx_mat = make_mat('Neighbouring OSM buildings', (0.42, 0.49, 0.48))
ground_mat = make_mat('Satellite ground reference (add texture in Blender)', (0.22, 0.27, 0.25))
target = extrude('${site.osmName ? site.osmName.replaceAll("'", '') : 'OSM_' + site.osmId}', POINTS, HEIGHT_M, target_mat)
target.location.z = 0.02
target['osm_way_id'] = '${site.osmId}'
target['osm_url'] = 'https://www.openstreetmap.org/way/${site.osmId}'
target['latitude'] = ${site.lat}
target['longitude'] = ${site.lng}
target['address_display'] = ${JSON.stringify(site.contextLabel)}
target['address_source'] = ${JSON.stringify(site.addressSource)}
target['height_source'] = ${JSON.stringify(site.heightSource)}
target['modelled_peak_temp_c'] = ${f.peakTemp}
target['modelled_peak_rh_pct'] = ${f.peakRh}
target['active_mitigation'] = ${JSON.stringify(mitigationById(mitigationId)?.name || 'None')}
for idx, nb in enumerate(NEIGHBOURS):
    extrude('OSM_context_' + str(idx + 1), nb['pts'], nb['h'], ctx_mat)

bpy.ops.mesh.primitive_plane_add(size=420, location=(0, 0, -0.2))
ground = bpy.context.object; ground.name = 'Ground_reference_420m'; ground.data.materials.append(ground_mat)
bpy.ops.object.light_add(type='SUN', location=(50, -60, 120))
sun = bpy.context.object; sun.name = 'Solar_risk_light'; sun.data.energy = 3.0; sun.rotation_euler = (0.6, -0.45, 0.35)
bpy.ops.object.camera_add(location=(85, -105, 82))
cam = bpy.context.object
direction = __import__('mathutils').Vector((0, 0, HEIGHT_M * 0.4)) - cam.location
cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.engine = 'CYCLES'
scene.render.resolution_x = 1280; scene.render.resolution_y = 960
save_to = os.environ.get('LIGHTMIRROR_SAVE_BLEND', '')
if save_to:
    bpy.ops.wm.save_as_mainfile(filepath=save_to)
print('LightMirror Blender model ready:', target.name, 'footprint_vertices=', len(POINTS), 'context_buildings=', len(NEIGHBOURS))
`;
}

export default function Building3DModal({ site, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, initialMitigationId, onClose }: Props) {
  const [mode, setMode] = useState<VisualMode>('thermal');
  const [hour, setHour] = useState(15);
  const [mitigationId, setMitigationId] = useState<string | null>(initialMitigationId ?? null);
  const [paused, setPaused] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [satelliteGround, setSatelliteGround] = useState(true);
  const [showContext, setShowContext] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const label1Ref = useRef<HTMLDivElement | null>(null);
  const label2Ref = useRef<HTMLDivElement | null>(null);
  const label3Ref = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<Handles | null>(null);
  const liveRef = useRef({ mode, hour, paused, autoRotate, mitigationId, peakTemp: 30, peakRh: 55, degreeHours: 10, span: 100, height: 20 });
  const contextGroupRef = useRef<any>(null);

  const baseline = useMemo(() => forecastFor(site, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId: null }), [site, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold]);
  const forecast = useMemo(() => forecastFor(site, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId }), [site, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId]);

  useEffect(() => {
    liveRef.current = { mode, hour, paused, autoRotate, mitigationId, peakTemp: forecast.peakTemp, peakRh: forecast.peakRh, degreeHours: forecast.degreeHours, span: handlesRef.current?.span ?? 100, height: site.heightM };
  }, [mode, hour, paused, autoRotate, mitigationId, forecast, site.heightM]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!handlesRef.current) return;
    contextGroupRef.current && (contextGroupRef.current.visible = showContext);
    const { groundMat } = handlesRef.current;
    groundMat.map = satelliteGround ? groundMat.userData.satMap || null : null;
    groundMat.color.set(satelliteGround ? '#ffffff' : '#273e40');
    groundMat.needsUpdate = true;
  }, [showContext, satelliteGround]);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    let cleanupFn: (() => void) | null = null;
    setReady(false); setLoadError(null);
    loadThree().then(() => {
      if (cancelled || !stageRef.current) return;
      const THREE = (window as any).THREE;
      const stage = stageRef.current;
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor('#081719');
      renderer.outputEncoding = THREE.sRGBEncoding;
      stage.prepend(renderer.domElement);
      renderer.domElement.className = 'b3d-webgl';
      renderer.domElement.setAttribute('aria-label', 'Interactive 3D satellite model of selected OSM building footprint');

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog('#081719', 280, 780);
      const spanCoords = site.polygon.map(([la, ln]) => localMeters(ln, la, site.lng, site.lat));
      const xs = spanCoords.map((p) => p[0]), ys = spanCoords.map((p) => p[1]);
      const span = Math.max(35, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)));
      const h = site.heightM;
      const camera = new THREE.PerspectiveCamera(43, 1, 0.5, 2200);
      const dist = Math.max(85, span * 1.55 + h * 1.2);
      const homePos = new THREE.Vector3(dist * 0.85, dist * 0.78, dist * 1.05);
      const homeTarget = new THREE.Vector3(0, h * 0.45, 0);
      camera.position.copy(homePos);
      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.target.copy(homeTarget); controls.enableDamping = true; controls.dampingFactor = 0.06;
      controls.minDistance = 28; controls.maxDistance = 360; controls.maxPolarAngle = Math.PI * 0.47;

      const hemi = new THREE.HemisphereLight('#d5f4ff', '#1c2d29', 0.72); scene.add(hemi);
      const sun = new THREE.DirectionalLight('#ffe3bd', 1.15); sun.position.set(90, 150, 70); scene.add(sun);

      // 5x5 satellite tile ground plane in exact Web-Mercator registration.
      const z = 18, nTiles = Math.pow(2, z), tilePx = 256, gridN = 5, spanMeters = (gridN * CIRC) / nTiles;
      const centerMercX = mercX(site.lng), centerMercY = mercNorthY(site.lat);
      const tx = Math.floor((centerMercX / CIRC) * nTiles), ty = Math.floor((centerMercY / CIRC) * nTiles);
      const tx0 = tx - 2, ty0 = ty - 2;
      const gridWest = (tx0 / nTiles) * CIRC, gridNorthY = (ty0 / nTiles) * CIRC;
      const canvas = document.createElement('canvas'); canvas.width = gridN * tilePx; canvas.height = gridN * tilePx;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#1b2f2c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const groundTex = new THREE.CanvasTexture(canvas);
      const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: groundTex, roughness: 0.95, metalness: 0 });
      groundTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      groundMat.userData.satMap = groundTex;
      const groundGeo = new THREE.PlaneGeometry(spanMeters, spanMeters); groundGeo.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.set(gridWest + spanMeters / 2 - centerMercX, -0.25, gridNorthY + spanMeters / 2 - centerMercY);
      scene.add(ground);
      Promise.all(Array.from({ length: gridN * gridN }, (_, idx) => {
        const r = Math.floor(idx / gridN), c = idx % gridN;
        return new Promise<void>((resolve) => {
          const img = new Image(); img.crossOrigin = 'anonymous';
          const done = () => resolve();
          const timer = window.setTimeout(done, 7000);
          img.onload = () => { ctx.drawImage(img, c * tilePx, r * tilePx, tilePx, tilePx); groundTex.needsUpdate = true; window.clearTimeout(timer); done(); };
          img.onerror = () => { window.clearTimeout(timer); done(); };
          img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty0 + r}/${tx0 + c}`;
        });
      })).then(() => { groundTex.needsUpdate = true; });

      const sideMat = new THREE.MeshStandardMaterial({ color: '#d9654f', roughness: 0.6, transparent: true, opacity: 0.86 });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#f2835f', roughness: 0.48, transparent: true, opacity: 0.88, emissive: '#3b1208', emissiveIntensity: 0.25 });
      const targetMesh = makeExtrusion(THREE, site.polygon, h, [sideMat, roofMat], site.lng, site.lat);
      targetMesh.position.y = 0.05; targetMesh.name = `OSM_way_${site.osmId}`;
      const modelGroup = new THREE.Group(); modelGroup.add(targetMesh); scene.add(modelGroup);

      // Floor band lines make storey scale legible while keeping true footprint outline.
      const levelGroup = new THREE.Group();
      for (let fl = 1; fl < site.levels; fl += 1) {
        const y = (h * fl) / site.levels + 0.08;
        const pts = site.polygon.map(([la, ln]) => { const [x, nn] = localMeters(ln, la, site.lng, site.lat); return new THREE.Vector3(x, y, -nn); });
        const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#d7fff6', transparent: true, opacity: 0.34 }));
        levelGroup.add(line);
      }
      modelGroup.add(levelGroup);

      // Dark contact shadow footprint on satellite ground.
      const shadowShape = new THREE.Shape(site.polygon.map(([la, ln]) => { const [x, nn] = localMeters(ln, la, site.lng, site.lat); return new THREE.Vector2(x, nn); }));
      const shadowGeo = new THREE.ShapeGeometry(shadowShape); shadowGeo.rotateX(-Math.PI / 2);
      const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: '#020808', transparent: true, opacity: 0.38 })); shadow.position.set(1.4, 0.02, 1.8); scene.add(shadow);

      const contextGroup = new THREE.Group(); contextGroupRef.current = contextGroup;
      const ctxMat = new THREE.MeshStandardMaterial({ color: '#5d7773', roughness: 0.85, transparent: true, opacity: 0.62 });
      for (const nb of site.neighbors) {
        if (nb.polygon.length < 4) continue;
        const m = makeExtrusion(THREE, nb.polygon, nb.heightM, [ctxMat, ctxMat], site.lng, site.lat);
        m.position.y = 0.04; contextGroup.add(m);
      }
      scene.add(contextGroup);

      // Seeded thermal plume and humidity flow point clouds.
      const heatSeeds = new Float32Array(180 * 3), humSeeds = new Float32Array(220 * 3);
      for (let i = 0; i < 180; i += 1) { heatSeeds[i * 3] = Math.sin(i * 17.13) * 0.5 + 0.5; heatSeeds[i * 3 + 1] = (i % 31) / 31; heatSeeds[i * 3 + 2] = Math.sin(i * 47.71) * 0.5 + 0.5; }
      for (let i = 0; i < 220; i += 1) { humSeeds[i * 3] = Math.sin(i * 9.17) * 0.5 + 0.5; humSeeds[i * 3 + 1] = (i % 43) / 43; humSeeds[i * 3 + 2] = Math.sin(i * 29.37) * 0.5 + 0.5; }
      const hpGeo = new THREE.BufferGeometry(); hpGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(180 * 3), 3));
      const heatPts = new THREE.Points(hpGeo, new THREE.PointsMaterial({ color: '#ff6b47', size: 2.6, transparent: true, opacity: 0.82, depthWrite: false })); scene.add(heatPts);
      const hupGeo = new THREE.BufferGeometry(); hupGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3), 3));
      const humPts = new THREE.Points(hupGeo, new THREE.PointsMaterial({ color: '#55d8ff', size: 2.4, transparent: true, opacity: 0.8, depthWrite: false })); scene.add(humPts);

      const solarGroup = new THREE.Group(), airGroup = new THREE.Group();
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        const origin = new THREE.Vector3(Math.cos(a) * 100, 95, Math.sin(a) * 100);
        const dir = new THREE.Vector3(-origin.x, -origin.y * 0.7, -origin.z).normalize();
        solarGroup.add(new THREE.ArrowHelper(dir, origin, 85, '#ffd35c', 8, 4));
      }
      scene.add(solarGroup);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const origin = new THREE.Vector3(Math.cos(a) * (span * 0.68), 8 + (i % 4) * (h * 0.2), Math.sin(a) * (span * 0.68));
        const dir = new THREE.Vector3(-origin.x, 14 + (i % 3) * 8, -origin.z).normalize();
        airGroup.add(new THREE.ArrowHelper(dir, origin, 24, '#66f2d4', 5, 3));
      }
      scene.add(airGroup);

      const resetCamera = () => { camera.position.copy(homePos); controls.target.copy(homeTarget); controls.update(); };
      const handles: Handles = { renderer, scene, camera, controls, modelGroup, targetMesh, sideMat, roofMat, heatPts, humPts, solarGroup, airGroup, groundMat, sun, hemi, levelLines: levelGroup, resetCamera, height: h, span };
      handlesRef.current = handles;
      resetCamera();

      const ro = new ResizeObserver(() => {
        if (!stageRef.current) return;
        const w = stageRef.current.clientWidth || 800, hgt = stageRef.current.clientHeight || 560;
        camera.aspect = w / hgt; camera.updateProjectionMatrix(); renderer.setSize(w, hgt, false);
      });
      ro.observe(stage);

      let t0 = performance.now();
      const animate = () => {
        if (cancelled) return;
        frame = requestAnimationFrame(animate);
        const now = performance.now(); const t = (now - t0) / 1000;
        const p = liveRef.current;
        const purgeBoost = p.mitigationId === 'night-purge' ? 1.7 : p.mitigationId === 'solar-shading' ? 0.78 : p.mitigationId === 'targeted-dehumidification' ? 0.62 : 1;
        controls.autoRotate = p.autoRotate && !p.paused;
        controls.autoRotateSpeed = 0.65;
        controls.update();

        // Solar position and directional light from hour slider.
        const az = ((p.hour - 6) / 15) * Math.PI;
        const elev = Math.max(0.12, Math.sin(((p.hour - 6) / 15) * Math.PI));
        sun.position.set(Math.cos(az) * 150, 40 + elev * 150, Math.sin(az) * 110);
        solarGroup.children.forEach((ar: any, idx: number) => {
          const off = ((idx / 10) * Math.PI * 2);
          ar.position.set(0, 0, 0);
          const from = new THREE.Vector3(sun.position.x * 0.7 + Math.cos(off) * 28, sun.position.y * 0.75, sun.position.z * 0.7 + Math.sin(off) * 28);
          const to = new THREE.Vector3(Math.cos(off) * span * 0.2, h, Math.sin(off) * span * 0.2);
          ar.position.copy(from); ar.setDirection(to.clone().sub(from).normalize()); ar.setLength(from.distanceTo(to), 8, 4);
          ar.visible = p.mode === 'solar';
        });

        const tempNorm = Math.max(0, Math.min(1, (p.peakTemp - 24) / 12));
        sideMat.color.setHSL(0.52 - tempNorm * 0.5, 0.75, 0.46);
        roofMat.color.setHSL(0.54 - tempNorm * 0.52, 0.86, 0.55);
        roofMat.emissive.set(p.mode === 'thermal' ? '#6b1808' : '#092d2b');
        sideMat.opacity = p.mode === 'humidity' ? 0.55 : 0.84;

        const hp = heatPts.geometry.attributes.position.array as Float32Array;
        const plumeH = (18 + p.degreeHours * 0.22) * purgeBoost;
        for (let i = 0; i < 180; i += 1) {
          const life = (heatSeeds[i * 3 + 1] + (p.paused ? 0 : t * 0.11 * purgeBoost)) % 1;
          const a = heatSeeds[i * 3] * Math.PI * 2 + life * 1.8;
          const rad = span * 0.3 * (0.5 + life * 0.5);
          hp[i * 3] = Math.cos(a) * rad; hp[i * 3 + 1] = h + 1 + life * plumeH; hp[i * 3 + 2] = Math.sin(a) * rad;
        }
        heatPts.geometry.attributes.position.needsUpdate = true; heatPts.visible = p.mode === 'thermal' || p.mode === 'solar';

        const hup = humPts.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < 220; i += 1) {
          const ph = (humSeeds[i * 3 + 1] + (p.paused ? 0 : t * 0.05)) % 1;
          const a = humSeeds[i * 3] * Math.PI * 2 + (p.paused ? 0 : t * 0.14);
          const rad = span * (0.2 + ph * 0.48);
          hup[i * 3] = Math.cos(a) * rad; hup[i * 3 + 1] = 3 + humSeeds[i * 3 + 2] * h * 0.95 + Math.sin(ph * 6.28) * 3; hup[i * 3 + 2] = Math.sin(a) * rad;
        }
        humPts.geometry.attributes.position.needsUpdate = true; humPts.visible = p.mode === 'humidity';
        airGroup.visible = p.mode === 'airflow';
        airGroup.rotation.y = p.paused ? airGroup.rotation.y : t * 0.16 * purgeBoost;
        airGroup.children.forEach((ar: any) => ar.setLength(20 * purgeBoost + (p.paused ? 0 : Math.sin(t * 3) * 2), 5, 3));

        // Project three HTML telemetry callouts onto 3D anchors.
        const placeLabel = (el: HTMLDivElement | null, v: any) => {
          if (!el) return;
          const pr = v.clone().project(camera);
          const w = stage.clientWidth, hgt = stage.clientHeight;
          el.style.left = `${(pr.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-pr.y * 0.5 + 0.5) * hgt}px`;
          el.style.opacity = pr.z < 1 ? '1' : '0';
        };
        placeLabel(label1Ref.current, new THREE.Vector3(span * 0.18, h * 1.05, 0));
        placeLabel(label2Ref.current, new THREE.Vector3(-span * 0.42, h * 0.55, span * 0.1));
        placeLabel(label3Ref.current, new THREE.Vector3(0, h + (p.mode === 'thermal' ? 30 : 10), -span * 0.25));

        renderer.render(scene, camera);
        if (!handles.modelGroup.userData.readyFlag) { handles.modelGroup.userData.readyFlag = true; setReady(true); (window as any).__BLD3D_READY__ = true; }
        t0 = t0; // single monotonic clock
      };
      animate();

      cleanupFn = () => {
        cancelAnimationFrame(frame); ro.disconnect(); controls.dispose();
        scene.traverse((obj: any) => {
          obj.geometry?.dispose?.();
          if (Array.isArray(obj.material)) obj.material.forEach((m: any) => m.dispose?.()); else obj.material?.dispose?.();
        });
        groundTex.dispose(); renderer.dispose(); renderer.domElement.remove(); handlesRef.current = null;
      };
    }).catch((err) => { if (!cancelled) { setLoadError(String(err.message || err)); threePromise = null; } });

    return () => { cancelled = true; cleanupFn?.(); (window as any).__BLD3D_READY__ = false; };
  }, [site, loadAttempt]);

  const exportGlb = () => {
    const THREE = (window as any).THREE, h = handlesRef.current;
    if (!THREE?.GLTFExporter || !h) { setNotice('3D scene is still loading; try export again in a moment.'); return; }
    const exportGroup = new THREE.Group();
    const cleanMesh = new THREE.Mesh(h.targetMesh.geometry.clone(), new THREE.MeshStandardMaterial({ color: '#e37b5e', roughness: 0.6 }));
    exportGroup.add(cleanMesh);
    if (showContext) {
      contextGroupRef.current?.children.forEach((m: any) => { const c = new THREE.Mesh(m.geometry.clone(), new THREE.MeshStandardMaterial({ color: '#6d8580', roughness: 0.8 })); exportGroup.add(c); });
    }
    try {
      new THREE.GLTFExporter().parse(exportGroup, (result: any) => {
        const buf = result instanceof ArrayBuffer ? result : null;
        if (!buf) { setNotice('GLB exporter returned an unexpected format.'); return; }
        saveBlob(`osm-way-${site.osmId}-lightmirror-model.glb`, new Blob([buf], { type: 'model/gltf-binary' }));
        setNotice('GLB downloaded — in Blender choose File > Import > glTF 2.0 (.glb/.gltf).');
      }, { binary: true });
    } catch (e) { setNotice('GLB export failed: ' + String(e)); }
  };

  const exportBlenderPy = () => {
    const py = prismBlenderScript(site, forecast, mitigationId);
    saveBlob(`osm-way-${site.osmId}-blender-model.py`, new Blob([py], { type: 'text/x-python;charset=utf-8' }));
    setNotice('Blender Python script downloaded — open it in Blender’s Scripting workspace and press Run Script.');
  };

  const solarFactor = Math.round(Math.max(0, Math.sin(((hour - 6) / 15) * Math.PI)) * 100);
  const mit = mitigationById(mitigationId);

  return (
    <div className="b3d-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="b3d-modal" role="dialog" aria-modal="true" aria-label={`Interactive 3D model of ${site.block}`}>
        <header className="b3d-head">
          <div>
            <span className="eyebrow">REAL OSM FOOTPRINT · INTERACTIVE 3D SATELLITE VIEW</span>
            <h2>{site.block}</h2>
            <p>{site.contextLabel} · <a href={`https://www.openstreetmap.org/way/${site.osmId}`} target="_blank" rel="noreferrer">OSM way {site.osmId}</a></p>
          </div>
          <div className="b3d-head__actions">
            <button type="button" className="b3d-btn" onClick={() => handlesRef.current?.resetCamera()}>Reset camera</button>
            <button type="button" className="b3d-close" aria-label="Close 3D building view" onClick={onClose}>×</button>
          </div>
        </header>

        <div className="b3d-body">
          <div className="b3d-stage-col">
            <div className="b3d-toolbar" role="group" aria-label="3D risk visualisation layer">
              {([['thermal', 'Heat risk'], ['humidity', 'Humidity field'], ['solar', 'Solar gain'], ['airflow', 'Airflow & purge']] as [VisualMode, string][]).map(([id, label]) => (
                <button key={id} type="button" className={mode === id ? 'is-active' : ''} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
              ))}
            </div>
            <div className="b3d-canvas-wrap" ref={stageRef} data-testid="b3d-stage">
              {loadError && <div className="b3d-error" role="alert"><p>{loadError}</p><button type="button" className="b3d-btn" onClick={() => setLoadAttempt((n) => n + 1)}>Retry 3D load</button></div>}
              {!ready && !loadError && <div className="b3d-loading" role="status">Building real footprint geometry &amp; loading satellite ground tiles…</div>}
              <div ref={label1Ref} className="b3d-label b3d-label--hot"><strong>{forecast.peakTemp}°C</strong><span>modelled peak indoor</span></div>
              <div ref={label2Ref} className="b3d-label b3d-label--rh"><strong>{forecast.peakRh}% RH</strong><span>trigger {rhThreshold}%</span></div>
              <div ref={label3Ref} className="b3d-label"><strong>{mode === 'solar' ? `${solarFactor}% solar` : mode === 'airflow' ? 'Night-air flux' : mode === 'humidity' ? `±RH field` : `+${site.lstAnomalyC}°C LST anomaly`}</strong><span>{mit ? mit.name.split(' ').slice(0, 2).join(' ') : 'baseline envelope'}</span></div>
            </div>
            <div className="b3d-playbar">
              <label>Solar / scenario hour <strong>{String(hour).padStart(2, '0')}:00</strong><input type="range" min={6} max={21} step={0.5} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Solar position hour" /></label>
              <button type="button" className={`b3d-btn ${paused ? 'is-active' : ''}`} onClick={() => setPaused((v) => !v)}>{paused ? 'Resume animation' : 'Pause animation'}</button>
              <button type="button" className={`b3d-btn ${autoRotate ? 'is-active' : ''}`} onClick={() => setAutoRotate((v) => !v)} aria-pressed={autoRotate}>{autoRotate ? 'Auto-rotate on' : 'Auto-rotate off'}</button>
              <label className="b3d-check"><input type="checkbox" checked={satelliteGround} onChange={(e) => setSatelliteGround(e.target.checked)} /> Satellite ground</label>
              <label className="b3d-check"><input type="checkbox" checked={showContext} onChange={(e) => setShowContext(e.target.checked)} /> Neighbour roofs</label>
            </div>
            <p className="b3d-credit">Ground imagery: Esri World Imagery (demonstrator reference — verify tile licence for production NHS deployment). Footprints: © OpenStreetMap contributors (ODbL). Drag to orbit, scroll to zoom, right-drag to pan.</p>
          </div>

          <aside className="b3d-side">
            <div className="b3d-card">
              <h3>Live model calculations</h3>
              <div className="b3d-metrics">
                <div><span>Peak indoor T</span><strong>{forecast.peakTemp}°C</strong><small>baseline {baseline.peakTemp}°C</small></div>
                <div><span>Peak RH</span><strong>{forecast.peakRh}%</strong><small>trigger {rhThreshold}%</small></div>
                <div><span>Deg-hours</span><strong>{forecast.degreeHours}</strong><small>above {tempThreshold}°C</small></div>
                <div><span>Uncertainty</span><strong>±{forecast.uncertaintyC}°C</strong><small>{satelliteOn ? 'EO + ground' : 'baseline only'}</small></div>
              </div>
              <label className="b3d-select-label">Test mitigation on this 3D model
                <select value={mitigationId ?? ''} onChange={(e) => setMitigationId(e.target.value || null)} aria-label="3D model mitigation">
                  <option value="">Unmitigated baseline</option>
                  {MITIGATIONS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              {mit && <p className="b3d-mit-note"><strong>{mit.evidence}:</strong> {mit.detail}</p>}
            </div>

            <div className="b3d-card">
              <h3>Geometry &amp; address provenance</h3>
              <table className="mini-table"><tbody>
                <tr><th>Real footprint</th><td>{site.footprintAreaM2.toLocaleString('en-GB')} m² · OSM {site.osmType} {site.osmId}</td></tr>
                <tr><th>Interior point</th><td>{site.lat.toFixed(6)}, {site.lng.toFixed(6)}</td></tr>
                <tr><th>Height / levels</th><td>{site.heightM} m · {site.levels} storeys</td></tr>
                <tr><th>Height basis</th><td>{site.heightSource} ({site.levelsSource})</td></tr>
                <tr><th>Address source</th><td>{site.addressSource}</td></tr><tr><th>Check exact pin</th><td><a className="b3d-map-link" href={`https://www.google.com/maps/@?api=1&map_action=map&center=${site.lat},${site.lng}&zoom=20&basemap=satellite`} target="_blank" rel="noreferrer">Google Maps satellite ↗</a> · <a className="b3d-map-link" href={`https://www.openstreetmap.org/way/${site.osmId}`} target="_blank" rel="noreferrer">OSM way ↗</a></td></tr>
              </tbody></table>
            </div>

            <div className="b3d-card b3d-export-card">
              <h3>Take this building into Blender</h3>
              <p>Exports use this exact OSM footprint and local metric coordinates — not Google Maps proprietary meshes. To import surrounding buildings in Blender with Blender-OSM, run its OSM query for the same coordinates and keep metric scale (1 unit = 1 m).</p>
              <div className="b3d-export-actions">
                <button type="button" className="btn-accent" onClick={exportGlb}>Download 3D model (.glb)</button>
                <button type="button" className="b3d-btn b3d-btn--wide" onClick={exportBlenderPy}>Download Blender script (.py)</button>
              </div>
              {notice && <p className="b3d-notice" role="status">{notice}</p>}
            </div>
            <p className="fine-print">Visual particles and arrows are schematic illustrations of modelled heat, humidity, solar and airflow drivers — not CFD simulations, clinical guidance or measured room-level flow. Envelope/ventilation inputs not tagged in OSM are scenario assumptions.</p>
          </aside>
        </div>
      </section>
    </div>
  );
}
