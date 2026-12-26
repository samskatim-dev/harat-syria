# كعك سوري — 3D model (Kaak bi-seme)

Procedurally built from the photo `inbox/2026-12-26/attachment-1-0dd312.jpg`.

- **Viewer (live):** https://samskatim-dev.github.io/harat-syria/kaak/ — drag to rotate, wheel to zoom, auto-rotate toggle.
- `kaak.glb` — 15,360 triangles, 7,889 vertices, one PBR material, 1024x1024 embedded JPEG base-color texture (polar-unwrapped from the photo, underside darkened). 642,068 bytes (627 KB). Units: meters (17 cm tall, 12.7 cm wide, 4.7 cm thick). +Y up, hole centered at origin. sha256 `a5c26946a6aa6b32ebdea9f3ea287754d79eda77bc99b9232c1106c1aecfabbc`.
- `index.html` — three.js r160 via CDN importmap (GLTFLoader + OrbitControls + RoomEnvironment + sRGB/ACES). Loads `./kaak.glb`; falls back to the `kaak-model-v1` release asset only if the local file is missing.
- `shots/` — `shot_top.jpg`, `shot_front.jpg`, `shot_side.jpg`, `shot_perspective.jpg` (software-rasterized previews, 900x900).
- `.github/workflows/kaak-fetch.yml` — fetches the GLB + shots from the `kaak-model-v1` release into `kaak/` via GitHub Actions (used because the binary cannot be pushed through the text-only API).

Geometry: torus-like ring whose mean radius R(theta) and tube radius r(theta) are measured per-angle from the photo silhouette (hole center as origin); vertical radius is 0.95 to 0.60 x horizontal radius (fat belly flatter, handle rounder); fbm value-noise displacement along the tube normal (+-5% of local radius) for bread unevenness. UV: u = theta/2pi, v = phi/2pi; texture sampled from the photo in polar coordinates with radius clamped inside the eroded silhouette so no white background leaks.

Verified 2026-12-26: page loads `kaak/kaak.glb` with HTTP 200 (642,068 bytes decoded), WebGL2 canvas renders, no console errors, loading overlay removed.

Rebuild: `python3 build_kaak.py && python3 render.py` after extracting `profile.npz` (numpy, scipy, Pillow, numba).
