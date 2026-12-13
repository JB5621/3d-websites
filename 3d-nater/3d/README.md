# Forma Studio — Hero

Cinematic, interactive 3D hero for Forma Studio (React + Vite + Three.js).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Structure

| Path | Role |
| --- | --- |
| `public/models/pagoda.glb` | Original model (copied from `VEYRA-main/3d model.glb`, untouched) |
| `public/models/pagoda-lite.glb` | Same geometry/material, texture 4096² → 2048² (low tier + phones) |
| `src/three/Experience.js` | Renderer, loading, camera rig, transitions, parallax, hover, adaptive quality, post |
| `src/three/stages.js` | The five camera stages + responsive framing rules |
| `src/three/building.js` | Clear-coat material patch (window glow, icy rim, inspection mask), edge wireframe, tier analysis |
| `src/three/guides.js` | SVG architectural guides re-projected from the model every frame |
| `src/three/water.js`, `snow.js`, `environment.js` | Reflective water, layered snowfall, sky / ridges / treeline / env map |
| `src/hooks/useStageInput.js` | Wheel / trackpad-momentum / touch / keyboard stage control |
| `src/components/*` | Editorial UI, scan headline, views panel, info area, cursor, loader |
| `src/content.js` | Copy for stages, services, process (`*italic*`, `[cyan]`, `{vermilion}` markup) |
| `src/components/StructureSection.jsx` | "From Structure to Atmosphere": pinned top-to-bottom reveal (line → material → light → finished) |
| `src/components/InsideSection.jsx`, `planData.js` | "Inside the Design": the pavilion plan assembling layer by layer, process steps, note markers |
| `src/components/Footer.jsx`, `src/site.config.js` | Contact invitation + footer. **Fill in `site.config.js`** — empty contact fields are not rendered |
| `src/audio/AudioEngine.js` | Procedural winter ambience, whoosh, inspection cue, UI tick (Web Audio); set `ASSET_URLS` to use audio files instead |
| `src/hooks/useStageInput.js`, `src/lib/scroll.js` | Hero ⇄ page hand-off: stage 5 + scroll down eases into the page; momentum never overshoots |
| `tools/pavilion/` | Offline renderer for the four pixel-aligned reveal layers (`capture.mjs`, then `encode.sh`) |

## Controls

Scroll / swipe / ↑ ↓ / PageUp PageDown / Space / Home End / 1–5 / Views panel.
Hover (or tap) the pavilion to inspect; **Explore the Structure** toggles inspection mode (Esc closes).

After the fifth view, the next downward gesture flows into the page; scrolling back to the top restores the hero at view 5.
Sound starts only after the visitor presses the Sound toggle.

Append `?quality=low|medium|high` to force a render tier.
