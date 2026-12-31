import { useEffect, useMemo, useRef, useState } from 'react';
import type { NhsSite, ScenarioId, SiteForecast } from '../data/nhsDemo';
import { MITIGATIONS, forecastFor, mitigationById } from '../data/nhsDemo';
import type { ComplexBuilding, HospitalComplex } from '../data/hospitalComplexes';

type VisualMode = 'thermal' | 'humidity' | 'solar' | 'airflow';

interface Props {
  site: NhsSite;
  complex: HospitalComplex;
  scenario: ScenarioId;
  satelliteOn: boolean;
  horizonHours: number;
  tempThreshold: number;
  rhThreshold: number;
  initialMitigationId?: string | null;
  initialBuildingId?: string | null;
  onClose: () => void;
}

interface WingMesh { id: string; mesh: any; sideMat: any; roofMat: any; outline: any; peakOffset: number; rhOffset: number }
interface Handles {
  renderer: any; camera: any; controls: any; targetMeshes: any[]; wingMeshes: WingMesh[];
  groundMat: any; groundTex: any; contextLines: any; solarGroup: any; airGroup: any; heatPts: any; humPts: any;
  sun: any; heatSeeds: Float32Array; humSeeds: Float32Array; span: number; maxH: number;
  resetCamera: () => void;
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
    const s = document.createElement('script'); s.src = url; s.async = true;
    const timer = window.setTimeout(() => reject(new Error('3D library load timed out')), 20000);
    s.onload = () => { window.clearTimeout(timer); resolve(); };
    s.onerror = () => { window.clearTimeout(timer); reject(new Error('Could not load Three.js modules')); };
    document.head.appendChild(s);
  })), Promise.resolve());
  return threePromise;
}

const R = 6378137;
const CIRC = 2 * Math.PI * R;
const mercX = (lng: number) => ((lng + 180) / 360) * CIRC;
const mercY = (lat: number) => ((1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2) * CIRC;

function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function hash01(str: string): number {
  let h = 0; for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  const x = Math.sin(h + 19.3) * 43758.5453; return x - Math.floor(x);
}
function wingOffsets(b: ComplexBuilding): { peakOffset: number; rhOffset: number } {
  const h = hash01(b.id);
  return { peakOffset: Number(((h - 0.5) * 2.4).toFixed(2)), rhOffset: Number(((hash01(b.id + 'rh') - 0.5) * 6).toFixed(1)) };
}

function makePrismWithHoles(THREE: any, b: ComplexBuilding, mats: any[], clat: number, clng: number) {
  const cosLat = Math.cos((clat * Math.PI) / 180);
  const cxm = mercX(clng), cym = mercY(clat);
  // Local east and local north ground metres, exact Web-Mercator registration with ground tiles.
  const pt = ([la, ln]: [number, number]) => new THREE.Vector2((mercX(ln) - cxm) * cosLat, (cym - mercY(la)) * cosLat);
  const outer = b.poly.map(pt);
  const shape = new THREE.Shape(outer);
  for (const h of b.holes) {
    if (h.length >= 4) shape.holes.push(new THREE.Path(h.map(pt)));
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: b.heightM, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); geo.computeVertexNormals();
  return new THREE.Mesh(geo, mats);
}

function wingBlenderScript(complex: HospitalComplex, f: SiteForecast, mitigationId: string | null): string {
  const cosLat = Math.cos((complex.lat * Math.PI) / 180);
  const cxm = mercX(complex.lng), cym = mercY(complex.lat);
  const conv = (ring: [number, number][]) => ring.map(([la, ln]) => [Number(((mercX(ln) - cxm) * cosLat).toFixed(2)), Number(((cym - mercY(la)) * cosLat).toFixed(2))]);
  const items = complex.buildings.map((b) => ({ name: b.displayName, h: b.heightM, outer: conv(b.poly), holes: b.holes.map(conv) }));
  return `# Full hospital complex Blender model — LightMirror / Renovativ
# Hospital: ${complex.name.replaceAll('\n', ' ')}
# All ${complex.buildingCount} constituent building masses from OpenStreetMap (ODbL, OpenStreetMap contributors).
# Includes courtyard holes via Blender tessellate_polygon. No surrounding grey blocks included.
# Metric units: X=east, Y=north, Z=up, 1 unit = 1 metre. No proprietary Google Maps meshes.
import bpy, bmesh, os, mathutils
from mathutils.geometry import tessellate_polygon

HOSPITAL = ${JSON.stringify(complex.name)}
COMPLEX_ID = ${JSON.stringify(complex.id)}
BUILDINGS = ${JSON.stringify(items)}
COMPLEX_ID_STR = COMPLEX_ID

def make_mat(name, rgba):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgba, 1.0)
    if m.node_tree is None:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*rgba, 1.0)
        bsdf.inputs['Roughness'].default_value = 0.55
    return m

def extrude(name, outer, holes, h, mat):
    loops = [outer] + list(holes)
    vecs = [[mathutils.Vector((x, y, 0.0)) for (x, y) in loop] for loop in loops]
    tris = tessellate_polygon(vecs)
    flat = [p for loop in loops for p in loop]
    n = len(flat)
    verts = [(x, y, 0.0) for (x, y) in flat] + [(x, y, h) for (x, y) in flat]
    faces = []
    for (a, b, c) in tris:
        faces.append((c, b, a))
        faces.append((n + a, n + b, n + c))
    idx = 0
    for loop in loops:
        m = len(loop)
        for j in range(m):
            j2 = (j + 1) % m
            i1, i2 = idx + j, idx + j2
            faces.append((i1, i2, i2 + n, i1 + n))
        idx += m
    me = bpy.data.meshes.new(name + '_Mesh')
    me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free(); me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

mats = [make_mat('Complex risk cool', (0.22, 0.75, 0.65)), make_mat('Complex risk medium', (0.95, 0.65, 0.22)), make_mat('Complex risk high', (0.95, 0.33, 0.23))]
for idx, item in enumerate(BUILDINGS):
    ob = extrude('B%02d_' % (idx + 1) + ''.join(ch if ch.isalnum() or ch in ' _-' else '' for ch in item['name'])[:35], item['outer'], item['holes'], item['h'], mats[idx % 3])
    ob['hospital_complex_id'] = COMPLEX_ID_STR
    ob['hospital_complex_name'] = HOSPITAL
    ob['building_index'] = idx + 1
    ob['wing_name'] = item['name']

# Clean ground reference and solar/camera framing (no grey context masses).
all_xy = [(x, y) for item in BUILDINGS for (x, y) in item['outer']]
xs = [p[0] for p in all_xy]; ys = [p[1] for p in all_xy]
span = max(max(xs) - min(xs), max(ys) - min(ys), 100.0)
bpy.ops.mesh.primitive_plane_add(size=max(600.0, span * 2.4), location=(0, 0, -0.2))
ground = bpy.context.object; ground.name = 'Satellite_ground_reference'; ground.data.materials.append(make_mat('Ground reference', (0.26, 0.31, 0.29)))
bpy.ops.object.light_add(type='SUN', location=(80, -90, 180)); sun = bpy.context.object; sun.data.energy = 3.0; sun.rotation_euler = (0.55, -0.4, 0.3)
bpy.ops.object.camera_add(location=(span * 0.95, -span * 1.2, span * 0.85))
cam = bpy.context.object
cam.rotation_euler = (mathutils.Vector((0, 0, 8.0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.engine = 'CYCLES'; scene.render.resolution_x = 1400; scene.render.resolution_y = 1000
save_to = os.environ.get('LIGHTMIRROR_SAVE_BLEND', '')
if save_to:
    bpy.ops.wm.save_as_mainfile(filepath=save_to)
print('FULL_HOSPITAL_COMPLEX_READY', HOSPITAL, 'buildings=', len(BUILDINGS), 'peakC=', ${f.peakTemp})
`;
}

export default function Complex3DModal({ site, complex, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, initialMitigationId, initialBuildingId, onClose }: Props) {
  const [mode, setMode] = useState<VisualMode>('thermal');
  const [hour, setHour] = useState(15);
  const [mitigationId, setMitigationId] = useState<string | null>(initialMitigationId ?? null);
  const [selectedWingId, setSelectedWingId] = useState<string | null>(initialBuildingId && complex.buildings.some((b) => b.id === initialBuildingId) ? initialBuildingId : null);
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
  const liveRef = useRef({ mode, hour, paused, autoRotate, mitigationId: initialMitigationId ?? null as string | null, selectedWingId, wingPeakDelta: 0, peakTemp: 30, peakRh: 55, degreeHours: 10 });
  const listRef = useRef<HTMLDivElement | null>(null);

  const baseline = useMemo(() => forecastFor(site, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId: null }), [site, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold]);
  const forecast = useMemo(() => forecastFor(site, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId }), [site, scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId]);
  const selectedWing = selectedWingId ? complex.buildings.find((b) => b.id === selectedWingId) ?? null : null;
  const activeOffsets = selectedWing ? wingOffsets(selectedWing) : null;
  const shownPeak = Number((forecast.peakTemp + (activeOffsets?.peakOffset ?? 0)).toFixed(1));
  const shownRh = Number(Math.max(32, Math.min(95, forecast.peakRh + (activeOffsets?.rhOffset ?? 0))).toFixed(1));
  const shownDh = selectedWing ? Math.max(0, Math.round(forecast.degreeHours * (selectedWing.areaM2 / complex.footprintM2) * 2.5)) : forecast.degreeHours;

  useEffect(() => {
    liveRef.current = { mode, hour, paused, autoRotate, mitigationId, selectedWingId, wingPeakDelta: forecast.peakTemp - baseline.peakTemp, peakTemp: shownPeak, peakRh: shownRh, degreeHours: shownDh };
  }, [mode, hour, paused, autoRotate, selectedWingId, forecast, baseline, shownPeak, shownRh, shownDh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const h = handlesRef.current; if (!h) return;
    h.contextLines.visible = showContext;
    h.groundMat.map = satelliteGround ? h.groundMat.userData.satMap || h.groundTex : null;
    h.groundMat.color.set(satelliteGround ? '#ffffff' : '#263c3e'); h.groundMat.needsUpdate = true;
  }, [showContext, satelliteGround]);

  useEffect(() => {
    let cancelled = false; let frame = 0; let cleanupFn: (() => void) | null = null;
    setReady(false); setLoadError(null); (window as any).__BLD3D_READY__ = false;
    loadThree().then(() => {
      if (cancelled || !stageRef.current) return;
      const THREE = (window as any).THREE;
      const stage = stageRef.current;
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor('#081719'); renderer.outputEncoding = THREE.sRGBEncoding;
      stage.prepend(renderer.domElement); renderer.domElement.className = 'b3d-webgl';
      const scene = new THREE.Scene();
      const cosLat = Math.cos((complex.lat * Math.PI) / 180), cxm = mercX(complex.lng), cym = mercY(complex.lat);
      const toXY = ([la, ln]: [number, number]) => [(mercX(ln) - cxm) * cosLat, (cym - mercY(la)) * cosLat];

      // Complex bounding span in local ground metres.
      let minX = Infinity, maxX = -Infinity, minN = Infinity, maxN = -Infinity;
      for (const b of complex.buildings) for (const p of b.poly) { const [x, n] = toXY(p); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minN = Math.min(minN, n); maxN = Math.max(maxN, n); }
      const span = Math.max(80, maxX - minX, maxN - minN);
      const maxH = Math.max(...complex.buildings.map((b) => b.heightM), 12);
      scene.fog = new THREE.Fog('#081719', span * 2.2, span * 5.5);

      const camera = new THREE.PerspectiveCamera(43, 1, 0.5, span * 14);
      const homePos = new THREE.Vector3(span * 0.72, span * 0.84 + maxH, span * 0.80);
      const homeTarget = new THREE.Vector3(0, maxH * 0.22, 0);
      camera.position.copy(homePos);
      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.target.copy(homeTarget); controls.enableDamping = true; controls.dampingFactor = 0.06;
      controls.minDistance = Math.max(25, span * 0.18); controls.maxDistance = span * 4.5; controls.maxPolarAngle = Math.PI * 0.47;

      scene.add(new THREE.HemisphereLight('#d5f4ff', '#1c2d29', 0.78));
      const sun = new THREE.DirectionalLight('#ffe3bd', 1.25); sun.position.set(span, span * 1.5, span * 0.8); scene.add(sun);

      // Adaptive satellite ground grid scaled to hospital complex size.
      const z = span > 520 ? 17 : 18; const nTiles = Math.pow(2, z); const tilePx = 256;
      const tileGround = (CIRC / nTiles) * cosLat;
      const gridN = [5, 7, 9].find((n) => tileGround * n >= span * 2.5) || 9;
      const sizeMeters = tileGround * gridN;
      const tx = Math.floor((cxm / CIRC) * nTiles), ty = Math.floor((mercY(complex.lat) / CIRC) * nTiles);
      const tx0 = tx - Math.floor(gridN / 2), ty0 = ty - Math.floor(gridN / 2);
      const gridMidMercX = ((tx0 + gridN / 2) / nTiles) * CIRC, gridMidMercY = ((ty0 + gridN / 2) / nTiles) * CIRC;
      const canvas = document.createElement('canvas'); canvas.width = gridN * tilePx; canvas.height = gridN * tilePx;
      const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#1b2f2c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const groundTex = new THREE.CanvasTexture(canvas); groundTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); groundTex.generateMipmaps = false; groundTex.minFilter = THREE.LinearFilter; groundTex.magFilter = THREE.LinearFilter;
      const groundMat = new THREE.MeshBasicMaterial({ color: '#ffffff', map: groundTex }); groundMat.userData.satMap = groundTex;
      const groundGeo = new THREE.PlaneGeometry(sizeMeters, sizeMeters); groundGeo.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.set((gridMidMercX - cxm) * cosLat, -0.3, -(cym - gridMidMercY) * cosLat);
      scene.add(ground);
      const skirtGeo = new THREE.PlaneGeometry(sizeMeters * 3, sizeMeters * 3); skirtGeo.rotateX(-Math.PI / 2);
      const skirt = new THREE.Mesh(skirtGeo, new THREE.MeshBasicMaterial({ color: '#050c0d', fog: false })); skirt.position.set(ground.position.x, -0.65, ground.position.z); scene.add(skirt);
      Promise.all(Array.from({ length: gridN * gridN }, (_, idx) => {
        const r = Math.floor(idx / gridN), c = idx % gridN;
        return new Promise<void>((resolve) => {
          const img = new Image(); img.crossOrigin = 'anonymous'; let doneCalled = false;
          const done = () => { if (!doneCalled) { doneCalled = true; resolve(); } };
          const timer = window.setTimeout(done, 7000);
          img.onload = () => { if (!cancelled) { ctx.drawImage(img, c * tilePx, r * tilePx, tilePx, tilePx); groundTex.needsUpdate = true; } window.clearTimeout(timer); done(); };
          img.onerror = () => { window.clearTimeout(timer); done(); };
          img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty0 + r}/${tx0 + c}`;
        });
      })).then(() => { groundTex.needsUpdate = true; });

      // Target hospital complex — every constituent building mesh, coloured risk (never grey target blocks).
      const targetMeshes: any[] = []; const wingMeshes: WingMesh[] = [];
      complex.buildings.forEach((b, idx) => {
        const off = wingOffsets(b);
        const sideMat = new THREE.MeshStandardMaterial({ color: '#d9654f', roughness: 0.62, transparent: true, opacity: 0.92 });
        const roofMat = new THREE.MeshStandardMaterial({ color: '#f2835f', roughness: 0.45, transparent: true, opacity: 0.92, emissive: '#2a1006', emissiveIntensity: 0.2 });
        const mesh = makePrismWithHoles(THREE, b, [sideMat, roofMat], complex.lat, complex.lng);
        mesh.position.y = 0.05; mesh.name = `B${idx + 1}_${b.displayName.replace(/\W+/g, '_').slice(0, 30)}`;
        mesh.userData.wingPeak = Number((baseline.peakTemp + off.peakOffset).toFixed(2));
        mesh.userData.wingRh = Number((baseline.peakRh + off.rhOffset).toFixed(1));
        // Crisp outline on roof/floor edges for legibility.
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), new THREE.LineBasicMaterial({ color: '#e8fff9', transparent: true, opacity: 0.32 }));
        edges.position.copy(mesh.position); edges.name = 'outline';
        scene.add(mesh); scene.add(edges); targetMeshes.push(mesh);
        wingMeshes.push({ id: b.id, mesh, sideMat, roofMat, outline: edges, peakOffset: off.peakOffset, rhOffset: off.rhOffset });
      });

      // Surroundings OUTSIDE hospital complex rendered ONLY as faint wireframe outlines (never grey cubes).
      const contextLines = new THREE.Group();
      const ctxLineMat = new THREE.LineBasicMaterial({ color: '#86c8bd', transparent: true, opacity: 0.28 });
      for (const nb of complex.context) {
        const pts: any[] = [];
        const xy = nb.poly.map(toXY);
        for (let i = 0; i < xy.length; i += 1) {
          const [x1, n1] = xy[i], [x2, n2] = xy[(i + 1) % xy.length];
          pts.push(new THREE.Vector3(x1, 0.2, -n1), new THREE.Vector3(x2, 0.2, -n2));
          pts.push(new THREE.Vector3(x1, nb.heightM, -n1), new THREE.Vector3(x2, nb.heightM, -n2));
          pts.push(new THREE.Vector3(x1, 0.2, -n1), new THREE.Vector3(x1, nb.heightM, -n1));
        }
        const g = new THREE.BufferGeometry().setFromPoints(pts); contextLines.add(new THREE.LineSegments(g, ctxLineMat));
      }
      scene.add(contextLines);

      const heatSeeds = new Float32Array(220 * 3), humSeeds = new Float32Array(260 * 3);
      for (let i = 0; i < 220; i += 1) { heatSeeds[i * 3] = hash01(`h${i}a`); heatSeeds[i * 3 + 1] = (i % 41) / 41; heatSeeds[i * 3 + 2] = hash01(`h${i}b`); }
      for (let i = 0; i < 260; i += 1) { humSeeds[i * 3] = hash01(`u${i}a`); humSeeds[i * 3 + 1] = (i % 47) / 47; humSeeds[i * 3 + 2] = hash01(`u${i}b`); }
      const hpGeo = new THREE.BufferGeometry(); hpGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3), 3));
      const heatPts = new THREE.Points(hpGeo, new THREE.PointsMaterial({ color: '#ff6b47', size: Math.max(2.2, span / 90), transparent: true, opacity: 0.85, depthWrite: false })); scene.add(heatPts);
      const hupGeo = new THREE.BufferGeometry(); hupGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(260 * 3), 3));
      const humPts = new THREE.Points(hupGeo, new THREE.PointsMaterial({ color: '#55d8ff', size: Math.max(2.2, span / 95), transparent: true, opacity: 0.82, depthWrite: false })); scene.add(humPts);

      const solarGroup = new THREE.Group(), airGroup = new THREE.Group();
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2;
        const origin = new THREE.Vector3(Math.cos(a) * span, span * 1.2, Math.sin(a) * span);
        solarGroup.add(new THREE.ArrowHelper(origin.clone().multiplyScalar(-1).normalize(), origin, span * 0.5, '#ffd35c', 8, 4));
      }
      scene.add(solarGroup);
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        const origin = new THREE.Vector3(Math.cos(a) * span * 0.62, 12 + (i % 4) * (maxH * 0.25), Math.sin(a) * span * 0.62);
        airGroup.add(new THREE.ArrowHelper(origin.clone().multiplyScalar(-1).setY(25).normalize(), origin, span * 0.12, '#66f2d4', 6, 4));
      }
      scene.add(airGroup);

      const resetCamera = () => { camera.position.copy(homePos); controls.target.copy(homeTarget); controls.update(); };
      const handles: Handles = { renderer, camera, controls, targetMeshes, wingMeshes, groundMat, groundTex, contextLines, solarGroup, airGroup, heatPts, humPts, sun, heatSeeds, humSeeds, span, maxH, resetCamera };
      handlesRef.current = handles; resetCamera();

      const ro = new ResizeObserver(() => {
        if (!stageRef.current) return;
        const w = stageRef.current.clientWidth || 800, hgt = stageRef.current.clientHeight || 560;
        camera.aspect = w / hgt; camera.updateProjectionMatrix(); renderer.setSize(w, hgt, false);
      });
      ro.observe(stage);
      const tStart = performance.now();

      const animate = () => {
        if (cancelled) return;
        frame = requestAnimationFrame(animate);
        const t = (performance.now() - tStart) / 1000; const p = liveRef.current;
        controls.autoRotate = p.autoRotate && !p.paused; controls.autoRotateSpeed = 0.55; controls.update();

        const az = ((p.hour - 6) / 15) * Math.PI, elev = Math.max(0.12, Math.sin(((p.hour - 6) / 15) * Math.PI));
        sun.position.set(Math.cos(az) * span, span * 0.4 + elev * span, Math.sin(az) * span);
        solarGroup.children.forEach((ar: any, idx: number) => {
          const off = (idx / 14) * Math.PI * 2;
          const from = new THREE.Vector3(sun.position.x * 0.75 + Math.cos(off) * span * 0.25, sun.position.y * 0.85, sun.position.z * 0.75 + Math.sin(off) * span * 0.25);
          const to = new THREE.Vector3(Math.cos(off) * span * 0.3, maxH, Math.sin(off) * span * 0.3);
          ar.position.copy(from); ar.setDirection(to.clone().sub(from).normalize()); ar.setLength(from.distanceTo(to), span * 0.04, span * 0.025); ar.visible = p.mode === 'solar';
        });

        for (const wm of wingMeshes) {
          const isSel = p.selectedWingId === wm.id, isDim = Boolean(p.selectedWingId) && !isSel;
          const peak = wm.mesh.userData.wingPeak + p.wingPeakDelta; const tempNorm = Math.max(0, Math.min(1, (peak - 24) / 12));
          wm.sideMat.color.setHSL(0.53 - tempNorm * 0.53, 0.78, 0.46);
          wm.roofMat.color.setHSL(0.55 - tempNorm * 0.53, 0.86, 0.56);
          wm.roofMat.emissive.set(isSel ? '#ff9d2e' : p.mode === 'thermal' ? '#5a1508' : '#082c2a');
          wm.roofMat.emissiveIntensity = isSel ? 0.55 : 0.22;
          wm.sideMat.opacity = isDim ? 0.28 : p.mode === 'humidity' ? 0.58 : 0.93;
          wm.roofMat.opacity = isDim ? 0.3 : 0.94;
          wm.outline.material.color.set(isSel ? '#ffe28a' : '#d9fff7');
          wm.outline.material.opacity = isSel ? 0.95 : isDim ? 0.15 : 0.38;
        }

        // Plume/particles centred over whole complex or selected wing.
        let cx = 0, cz = 0, spread = span * 0.36, baseH = maxH * 0.7;
        if (p.selectedWingId) {
          const wb = complex.buildings.find((b) => b.id === p.selectedWingId);
          if (wb) { const [wx, wn] = toXY([wb.centroidLat, wb.centroidLng]); cx = wx; cz = -wn; spread = Math.max(14, Math.sqrt(wb.areaM2) * 0.6); baseH = wb.heightM; }
        }
        const purgeBoost = mitigationIdEffect(p.mitigationId);
        const hp = heatPts.geometry.attributes.position.array as Float32Array;
        const plumeH = (16 + p.degreeHours * 0.16) * purgeBoost;
        for (let i = 0; i < 220; i += 1) {
          const life = (heatSeeds[i * 3 + 1] + (p.paused ? 0 : t * 0.11 * purgeBoost)) % 1;
          const a = heatSeeds[i * 3] * Math.PI * 2 + life * 1.6, rad = spread * (0.4 + life * 0.5);
          hp[i * 3] = cx + Math.cos(a) * rad; hp[i * 3 + 1] = baseH + life * plumeH; hp[i * 3 + 2] = cz + Math.sin(a) * rad;
        }
        heatPts.geometry.attributes.position.needsUpdate = true; heatPts.visible = p.mode === 'thermal' || p.mode === 'solar';

        const hup = humPts.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < 260; i += 1) {
          const ph = (humSeeds[i * 3 + 1] + (p.paused ? 0 : t * 0.05)) % 1, a = humSeeds[i * 3] * Math.PI * 2 + (p.paused ? 0 : t * 0.14), rad = spread * (0.4 + ph * 1.5);
          hup[i * 3] = cx + Math.cos(a) * rad; hup[i * 3 + 1] = 4 + humSeeds[i * 3 + 2] * baseH * 1.1; hup[i * 3 + 2] = cz + Math.sin(a) * rad;
        }
        humPts.geometry.attributes.position.needsUpdate = true; humPts.visible = p.mode === 'humidity';
        airGroup.visible = p.mode === 'airflow'; airGroup.rotation.y = p.paused ? airGroup.rotation.y : t * 0.15 * purgeBoost;
        airGroup.children.forEach((ar: any) => ar.setLength(span * 0.09 * purgeBoost + (p.paused ? 0 : Math.sin(t * 3) * 2), span * 0.025, span * 0.02));

        const placeLabel = (el: HTMLDivElement | null, v: any) => {
          if (!el) return; const pr = v.project(camera); const w = stage.clientWidth, hgt = stage.clientHeight;
          el.style.left = `${(pr.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-pr.y * 0.5 + 0.5) * hgt}px`; el.style.opacity = pr.z < 1 ? '1' : '0';
        };
        const anchorX = p.selectedWingId ? cx : 0, anchorZ = p.selectedWingId ? cz : 0, topY = p.selectedWingId ? baseH + 8 : maxH + 6;
        placeLabel(label1Ref.current, new THREE.Vector3(anchorX + spread * 0.2, topY, anchorZ));
        placeLabel(label2Ref.current, new THREE.Vector3(anchorX - spread * 0.5, topY * 0.62, anchorZ + spread * 0.25));
        placeLabel(label3Ref.current, new THREE.Vector3(anchorX, topY + (p.mode === 'thermal' ? 26 : 10), anchorZ - spread * 0.3));

        renderer.render(scene, camera);
        if (!scene.userData.readyFlag) { scene.userData.readyFlag = true; setReady(true); (window as any).__BLD3D_READY__ = true; (window as any).__COMPLEX_BUILDINGS_RENDERED__ = complex.buildingCount; }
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
  }, [complex, baseline]);

  // Reference live mitigationId used inside the Three animation closure via liveRef.
  useEffect(() => { liveRef.current.mitigationId = mitigationId; }, [mitigationId]);

  const exportGlb = () => {
    const THREE = (window as any).THREE, h = handlesRef.current;
    if (!THREE?.GLTFExporter || !h) { setNotice('3D scene is still loading; try again in a moment.'); return; }
    // Always export ALL constituent complex target buildings (no context wireframes/blocks).
    const exportGroup = new THREE.Group(); exportGroup.name = `HospitalComplex_${complex.id}`;
    complex.buildings.forEach((b, idx) => {
      const src = h.targetMeshes[idx]; if (!src) return;
      const mesh = new THREE.Mesh(src.geometry.clone(), new THREE.MeshStandardMaterial({ color: '#df7c5d', roughness: 0.6 }));
      mesh.position.copy(src.position); mesh.name = `B${idx + 1}_${b.displayName.replace(/\W+/g, '_').slice(0, 30)}`;
      mesh.userData.hospital_complex_id = complex.id; mesh.userData.wing_name = b.displayName;
      exportGroup.add(mesh);
    });
    try {
      new THREE.GLTFExporter().parse(exportGroup, (result: any) => {
        if (!(result instanceof ArrayBuffer)) { setNotice('GLB exporter returned an unexpected format.'); return; }
        saveBlob(`${complex.id}-full-hospital-complex.glb`, new Blob([result], { type: 'model/gltf-binary' }));
        setNotice(`Downloaded complete hospital complex GLB with all ${complex.buildingCount} building masses.`);
      }, { binary: true });
    } catch (e) { setNotice('GLB export failed: ' + String(e)); }
  };

  const exportBlenderPy = () => {
    saveBlob(`${complex.id}-full-hospital-complex-blender.py`, new Blob([wingBlenderScript(complex, forecast, mitigationId)], { type: 'text/x-python;charset=utf-8' }));
    setNotice(`Downloaded Blender script for all ${complex.buildingCount} complex buildings (with courtyards).`);
  };

  const solarFactor = Math.round(Math.max(0, Math.sin(((hour - 6) / 15) * Math.PI)) * 100);
  const mit = mitigationById(mitigationId);

  return (
    <div className="b3d-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="b3d-modal b3d-modal--complex" role="dialog" aria-modal="true" aria-label={`Full hospital complex 3D model of ${complex.name}`}>
        <header className="b3d-head">
          <div>
            <span className="eyebrow">FULL HOSPITAL COMPLEX · REAL OSM FOOTPRINTS · SATELLITE 3D</span>
            <h2>{complex.name} <span className="complex-count-pill">{complex.buildingCount} building masses</span></h2>
            <p>{complex.address} · footprint {complex.footprintM2.toLocaleString('en-GB')} m² · <a href={`https://www.google.com/maps/@?api=1&map_action=map&center=${complex.lat},${complex.lng}&zoom=18&basemap=satellite`} target="_blank" rel="noreferrer">Google Maps satellite ↗</a> · <a href={`https://www.openstreetmap.org/#map=17/${complex.lat}/${complex.lng}`} target="_blank" rel="noreferrer">OSM area ↗</a></p>
          </div>
          <div className="b3d-head__actions">
            <button type="button" className="b3d-btn" onClick={() => handlesRef.current?.resetCamera()}>Fit whole complex</button>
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
              {!ready && !loadError && <div className="b3d-loading" role="status">Assembling {complex.buildingCount} hospital building masses &amp; satellite ground tiles…</div>}
              <div ref={label1Ref} className="b3d-label b3d-label--hot"><strong>{shownPeak}°C</strong><span>{selectedWing ? 'selected wing · modelled' : 'complex peak · modelled'}</span></div>
              <div ref={label2Ref} className="b3d-label b3d-label--rh"><strong>{shownRh}% RH</strong><span>trigger {rhThreshold}%</span></div>
              <div ref={label3Ref} className="b3d-label"><strong>{mode === 'solar' ? `${solarFactor}% solar` : mode === 'airflow' ? 'Airflow & purge' : mode === 'humidity' ? 'Humidity field' : `${complex.buildingCount} masses`}</strong><span>{mit ? mit.name.split(' ').slice(0, 2).join(' ') : selectedWing ? selectedWing.displayName.slice(0, 18) : 'whole hospital complex'}</span></div>
            </div>
            <div className="b3d-playbar">
              <label>Solar hour <strong>{String(hour).padStart(2, '0')}:00</strong><input type="range" min={6} max={21} step={0.5} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Solar position hour" /></label>
              <button type="button" className={`b3d-btn ${paused ? 'is-active' : ''}`} onClick={() => setPaused((v) => !v)}>{paused ? 'Resume animation' : 'Pause animation'}</button>
              <button type="button" className={`b3d-btn ${autoRotate ? 'is-active' : ''}`} onClick={() => setAutoRotate((v) => !v)} aria-pressed={autoRotate}>{autoRotate ? 'Auto-rotate on' : 'Auto-rotate off'}</button>
              <label className="b3d-check"><input type="checkbox" checked={satelliteGround} onChange={(e) => setSatelliteGround(e.target.checked)} /> Satellite ground</label>
              <label className="b3d-check"><input type="checkbox" checked={showContext} onChange={(e) => setShowContext(e.target.checked)} /> Surrounding outlines</label>
            </div>
            <p className="b3d-credit">Satellite ground: Esri World Imagery (verify tile licence for production deployment). Footprints: © OpenStreetMap contributors (ODbL). Courtyard holes are cut in 3D; surroundings outside the hospital are wireframe outlines only — no grey blocks on top of hospital buildings. Drag to orbit, scroll to zoom.</p>
          </div>

          <aside className="b3d-side">
            <div className="b3d-card">
              <h3>{selectedWing ? selectedWing.displayName : 'Whole complex model calculations'}</h3>
              <div className="b3d-metrics">
                <div><span>{selectedWing ? 'Wing est. peak' : 'Complex peak'}</span><strong>{shownPeak}°C</strong><small>baseline {Number((baseline.peakTemp + (activeOffsets?.peakOffset ?? 0)).toFixed(1))}°C</small></div>
                <div><span>{selectedWing ? 'Wing est. RH' : 'Complex peak RH'}</span><strong>{shownRh}%</strong><small>trigger {rhThreshold}%</small></div>
                <div><span>Deg-hours</span><strong>{shownDh}</strong><small>{selectedWing ? 'wing-scaled model' : `above ${tempThreshold}°C`}</small></div>
                <div><span>Uncertainty</span><strong>±{forecast.uncertaintyC}°C</strong><small>{selectedWing ? 'area-scaled wing model' : satelliteOn ? 'EO + ground' : 'baseline only'}</small></div>
              </div>
              <label className="b3d-select-label">Test mitigation on complex
                <select value={mitigationId ?? ''} onChange={(e) => setMitigationId(e.target.value || null)} aria-label="3D model mitigation">
                  <option value="">Unmitigated baseline</option>
                  {MITIGATIONS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              {mit && <p className="b3d-mit-note"><strong>{mit.evidence}:</strong> {mit.detail}</p>}
            </div>

            <div className="b3d-card wing-list-card">
              <h3>Constituent buildings ({complex.buildingCount})</h3>
              <button type="button" className={`wing-select-btn ${selectedWingId === null ? 'is-active' : ''}`} onClick={() => setSelectedWingId(null)}>
                <strong>Whole hospital complex</strong><span>{complex.buildingCount} building masses · {complex.footprintM2.toLocaleString('en-GB')} m²</span>
              </button>
              <div className="wing-list" ref={listRef}>
                {complex.buildings.map((b, i) => (
                  <button key={b.id} type="button" className={`wing-select-btn ${selectedWingId === b.id ? 'is-active' : ''}`} data-wing-id={b.id} onClick={() => setSelectedWingId(b.id)}>
                    <strong>{i + 1}. {b.displayName}</strong>
                    <span>{b.areaM2.toLocaleString('en-GB')} m² · {b.heightM} m{b.heightEstimated ? ' (est.)' : ''}</span>
                  </button>
                ))}
              </div>
              {selectedWing && (
                <p className="b3d-mit-note">Selected wing height basis: <strong>{selectedWing.heightEstimated ? 'estimated model height (not tagged in OSM)' : 'OSM height/levels tag'}</strong> · {selectedWing.levels} storeys.</p>
              )}
            </div>

            <div className="b3d-card b3d-export-card">
              <h3>Export complete hospital complex</h3>
              <p>Both exports contain all <strong>{complex.buildingCount}</strong> constituent building masses (with courtyards in Blender). Surrounding wireframes and non-hospital blocks are excluded.</p>
              <div className="b3d-export-actions">
                <button type="button" className="btn-accent" onClick={exportGlb}>Download complex GLB (.glb)</button>
                <button type="button" className="b3d-btn b3d-btn--wide" onClick={exportBlenderPy}>Download Blender complex (.py)</button>
              </div>
              {notice && <p className="b3d-notice" role="status">{notice}</p>}
            </div>
            <p className="fine-print">Complex scope: {complex.boundarySource}. Constituent footprints are de-duplicated OSM multipolygon relations (outer minus courtyards) and non-member building ways; non-hospital residential/school uses are excluded. Envelope and ventilation inputs are modelled where untagged.</p>
          </aside>
        </div>
      </section>
    </div>
  );
}

function mitigationIdEffect(id?: string | null): number {
  return id === 'night-purge' ? 1.65 : id === 'solar-shading' ? 0.78 : id === 'targeted-dehumidification' ? 0.62 : 1;
}
