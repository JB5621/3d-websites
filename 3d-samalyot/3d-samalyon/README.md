# Noctis: private jet site

A one-page site built with three.js, React 19 and Vite.

- **Hero:** a full-screen 3D flight. Each scroll, swipe or arrow-key gesture plays one camera move (five moves). After the last one, a forward gesture hands scrolling over to the page.
- **Aircraft:** a pinned video-card reel of five finish editions, with a detail dialog for each.
- **Charter:** an expanding cinematic film panel, then a benefits list with the GLB jet seen from above, gliding alongside it.
- **Ownership:** a 3D arc carousel. Use the arrows, the keyboard (← →) or a swipe.
- **Contact:** a validated form posting to a configurable endpoint.
- **Footer:** brand, navigation, sound toggle and back-to-top.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static output in dist/
npm run preview
```

## Deploying

`dist/` is a plain static site (about 9 MB, mostly the model and videos), so any static host works. If the site is served from a sub-path, set `base` in `vite.config.js`.

### Contact form

The form posts JSON `{ name, email, interest, message }` to `VITE_CONTACT_ENDPOINT` (see `.env.example`), which is set at build time. Any endpoint that answers 2xx on success will work, for example a Formspree form URL or your own serverless function. A success message appears only after a 2xx response. Without an endpoint, the form validates but tells visitors that their message was not sent.

## Videos

Every clip in `public/media` is rendered from the GLB, so the aircraft's geometry stays identical in every frame. The five finishes repaint only the body; trim, glass frames and the normal map are kept. Each loop is seamless: the jet's float, the camera glide and the strobe all repeat exactly over the loop length, and the clouds are crossfaded at the wrap point.

```bash
npm run dev                      # the renderer page is dev-only: /render.html
RENDER_URL=http://127.0.0.1:5173/render.html npm run render:videos
npm run render:videos -- --only aircraft-pearl,own-cabin   # re-render some clips
npm run render:videos -- --preview                         # posters only
```

Shots (camera paths, finish, size, length) are defined in `src/render/shots.js`. Finish colours are in `FINISHES` in `src/experience/environment.js`. Encoding needs `ffmpeg` with libx264.

## Structure

| File | Role |
| --- | --- |
| `src/experience/Experience.js` | Renderer, lights, sky, jet loading, nav lights, speed streaks, stage state machine |
| `src/experience/cameraPath.js` | The 6 camera stops, 5 curved transitions, easing, responsive framing |
| `src/experience/CloudField.js` | Procedural cloud puffs: instanced, depth-sorted, recycled seamlessly |
| `src/experience/GestureInput.js` | Wheel, touch and keyboard input: one gesture per transition, inertia discarded |
| `src/audio/AmbientAudio.js` | Generative Web Audio soundtrack and transition whooshes (starts only on the sound toggle) |
| `src/components/Hero.jsx`, `src/index.css` | Hero UI: navigation, captions, progress, loader, toggles |
| `src/sections/*.jsx`, `src/sections.css` | Aircraft, Charter, Ownership, Contact, Footer |
| `src/site/content.js` | All section copy and media references |
| `src/site/SiteContext.jsx` | Global sound and reduced-motion settings |
| `src/experience/TopDownJet.js` | The top-down jet beside the charter benefits |
| `src/experience/environment.js` | Shared jet loading, finishes, lights and sky |

To change a camera stop, edit `STAGES` in `cameraPath.js`. To change the timing or shape of a move, edit `TRANSITIONS` (`duration`, `bulge` = pull-back, `lift` = arc height).

## The model

`public/models/jet.glb` is an optimised copy of `imges/uploads_files_2139909_private_jet_black.glb`, with the same geometry, nodes and material. Only the three 8192² textures were resized to 2048². At full size they needed about 1 GB of GPU memory and exceeded the texture limit on many devices. To regenerate it:

```bash
npx gltf-transform resize imges/uploads_files_2139909_private_jet_black.glb /tmp/r.glb --width 2048 --height 2048
npx gltf-transform dedup /tmp/r.glb public/models/jet.glb
```

The model is "Uploads_files_2139909_private_jet_black" by pmglobalmarketinginfo1 on Sketchfab, licensed CC BY 4.0. The credit shown in the page's bottom-right corner is required by that licence.
