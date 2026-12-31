# Acceptance criteria v3 — real footprints, addresses and 3D building view

All v2 country-tab behaviour remains required:
1. Original multi-country map remains default, with `NHS Heat & Humidity Risk` adjacent inside the country selector and working two-way navigation.
2. NHS dataset contains >=30 real OpenStreetMap building footprints (33 at implementation): every point `(lat,lng)` lies within its polygon bounds, polygon has >=4 closed points, and UI never uses schematic campus offsets. Each site displays an OSM way ID and either OSM address tags or explicitly labelled centroid reverse-geocoded address.
3. Map renders building polygons (not only colour circles), popups/tooltips show building name, address and OSM ID, and clicking a map footprint opens its 3D view.
4. 3D modal loads Three.js, renders a non-blank WebGL canvas with real extruded footprint on satellite ground context and neighbouring footprint masses, and supports Heat, Humidity, Solar, Airflow visual modes; hour slider, pause, auto-rotate, satellite-ground toggle, reset camera and mitigation selector all update visible state/calculations.
5. 3D sidebar shows modelled peak temperature, RH, degree-hours, uncertainty, active mitigation and honest model limitations. Export GLB downloads a valid glTF binary file and Export Blender script downloads valid Python that executes in Blender `/usr/local/bin/3dpy`, producing expected extruded mesh and custom OSM properties. Exports must not claim to contain proprietary Google Maps meshes.
6. Clean checkout `npm run typecheck`, `npm run build` and Playwright desktop/mobile browser checks pass with zero app-origin HTTP errors, zero page errors, zero console errors and zero horizontal overflow. Modal closes via close button, backdrop and Escape.
7. Push to GitHub `main`, Pages workflow succeeds, and live public URL is verified for default country map, NHS tab, exact footprint location/address and working 3D viewer.
