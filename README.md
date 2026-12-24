# SWYSH · Workout Animation Studio

877 short exercise loops and their original 3D animation pipeline. Everything here is for making or viewing the trainer demonstrations. No mobile app, camera tracking, model weights for computer vision, or user recordings are needed.

[Browse the 877 exercises](docs/workout-catalog.md) · [Watch nine before/after examples](docs/Trainer-Review.mp4) · [Movement QA](docs/workout-motion-qa.md)

| [Spiderman forearm plank](assets/workouts/spider.mp4) | [Half-kneeling overhead reach](assets/workouts/flKneelOverhead.mp4) | [Seated reverse fly](assets/workouts/fly.mp4) |
|---|---|---|
| ![Spiderman](assets/workouts/spider.png) | ![Overhead reach](assets/workouts/flKneelOverhead.png) | ![Reverse fly](assets/workouts/fly.png) |

## Visual library

- [Balance](gallery/balance-1.md) · 68 exercises · 3 pages
- [Conditioning](gallery/conditioning-1.md) · 41 exercises · 2 pages
- [Core](gallery/core-1.md) · 124 exercises · 6 pages
- [Explosiveness](gallery/explosiveness-1.md) · 78 exercises · 4 pages
- [Mobility](gallery/mobility-1.md) · 52 exercises · 3 pages
- [Speed & agility](gallery/speed-agility-1.md) · 19 exercises
- [Strength](gallery/strength-1.md) · 495 exercises · 21 pages

## Just want to use the clips?

Open the index above, click an exercise, and download its MP4 if your browser doesn't play it inline. Every ID has a silent 960 × 720 H.264 video at 30 fps and a matching PNG preview under `assets/workouts/`. [catalog.json](catalog.json) maps IDs to names, categories, equipment, cues and sources. Only the 877 IDs in [studio-selection.json](scripts/studio-selection.json) are published. Authoring tables also contain unused candidates.

## Rebuild four examples

Run commands from the repository root. No npm dependencies, API keys, Blender project, or paid trainer footage. The reference build used Node 26, Python 3.12, ModernGL, glcontext, NumPy, FFmpeg 7.1 with libx264, and an RTX 4070 Laptop GPU on Windows. A working standalone OpenGL 4.3 context and driver are required to **render**, not for playback. The pins are in [requirements.txt](requirements.txt).

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run setup
npm test
npm run sample
$env:OUTPUT = "dist/preview"
.\.venv\Scripts\python.exe scripts/check-skin.py spider flKneelOverhead flSidePlankElbow fly
.\.venv\Scripts\python.exe scripts/studio.py spider flKneelOverhead flSidePlankElbow fly
```

Put `ffmpeg` on PATH or set `$env:FFMPEG` to the full executable path. On Linux use `.venv/bin/python` and `export OUTPUT=dist/preview` with a compatible OpenGL context. **Keep OUTPUT set**, since the renderer otherwise replaces the corresponding published files. Use `PREVIEW=0.44` for only a still at 44% of the cycle; unset it to bake video. The Python renderer reads intermediate JSON, so always export the poses again after editing them.

## How the animations work

1. **Build the athlete.** [prepare-athlete.mjs](scripts/prepare-athlete.mjs) checks the five local [MPFB inputs](athlete/) against pinned SHA-256 hashes and stages them under `dist/court-athlete/`. Pass `--fetch` to use the same upstream revision instead. [athlete.mjs](scripts/athlete.mjs) applies body targets and maps the original skin weights onto the trainer skeleton.
2. **Author the motion.** [render-drills.mjs](scripts/render-drills.mjs) dispatches movement families, normalizes time over a repetition, and solves joint positions. [strength-motion.mjs](scripts/strength-motion.mjs) handles strength variations and [performance.mjs](scripts/performance.mjs) handles numbered BSC motions. Coordinates are in centimetres, with Y up and +Z forward. These are procedural poses, not motion capture or AI-generated video.
3. **Keep the movement legible.** [coach-rig.mjs](scripts/coach-rig.mjs) controls timing, support points, prop paths and selected camera angles. For example, `spiderStep` sweeps the knee outward before driving forward, and alternates sides. [foot-rig.mjs](scripts/foot-rig.mjs) orients the shoes relative to the shin and floor. The skeleton carries joint orientation between frames, with corrections for joint volume and [shoulder stretch](scripts/shoulder_seam.py).
4. **Export the scene.** [studio.mjs](scripts/studio.mjs) emits the shared mesh plus one scene JSON per exercise. Each frame describes the pose, projected framing inputs, joints, and equipment. For a single exercise run `node scripts/studio.mjs spider`; then run `python scripts/studio.py spider` in the activated environment. The older diagnostic rasterizer in render-drills is not the final renderer.
5. **Render and encode.** [studio.py](scripts/studio.py) deforms the mesh, computes normals, frames the entire rep and renders shadows, apparel, skin and props with [studio.frag](scripts/studio.frag). FFmpeg encodes the loop plus a representative still. GPU and encoder differences can change output bytes.

## Validate or rebuild the entire collection

Run `npm run motion` for the full joint, orientation, support and extension checks. To rebuild everything, first run setup, then use this PowerShell example with the Python environment installed as above. Stage the output separately and visually review it before replacing media.

```powershell
$env:OUTPUT = "dist/review"
$ids = (Get-Content -Raw catalog.json | ConvertFrom-Json).id
for ($i = 0; $i -lt $ids.Count; $i += 32) {
  $batch = $ids[$i..([Math]::Min($i + 31, $ids.Count - 1))]
  node scripts/studio.mjs @batch
  if ($LASTEXITCODE) { throw "Pose export failed" }
  .\.venv\Scripts\python.exe scripts/check-skin.py @batch
  if ($LASTEXITCODE) { throw "Mesh check failed" }
  .\.venv\Scripts\python.exe scripts/studio.py @batch
  if ($LASTEXITCODE) { throw "Rendering failed" }
}
node scripts/check-motion.mjs --verify-scenes
```

`node scripts/check-motion.mjs --verify-videos` decodes the published videos in `assets/workouts/` (not the staging directory). [QA notes](docs/workout-motion-qa.md) describe check coverage and limits. Automated checks do not certify exercise technique; review the actual motion, especially hands, joint direction, contact, and the loop seam, with a qualified coach.

## References and scope

- [MPFB source data](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data) · [upstream CC0 asset notice](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.ASSETS.md). The five files under `athlete/` are the base geometry, skeleton, skin weights and two body-shape targets. The asset notice applies to those inputs, not a blanket license for the rest of the repository.
- [Lower body](docs/lower-research.md), [upper body](docs/upper-research.md), [floor work](docs/floor-research.md), [500-row movement crosswalk](docs/bsc-coverage.md). The crosswalk is historical: it maps exercise aliases to the clips, not to a separate set of 500 videos. A reference may support the movement family rather than each variation.
- Only animation production code, reference material, clips and posters are included. No proprietary motion packs or external exercise videos are required.
