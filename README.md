# Haunted Content

A first-person, low-poly survival horror game for desktop browsers. You play an aspiring Indonesian horror content creator: explore a haunted location, film paranormal evidence for a simulated livestream, survive, and get out.

Map 01 (TPU Jeruk Purut) and the menus around it are written but have not been playtested. Maps 02 and 03 and the final ending are not built. See [PLAN.md](PLAN.md).

## Technology

- three.js for 3D, with all models built in code
- Web Audio for sound, all synthesised at runtime (no audio files)
- TanStack Start, React 19, TypeScript, Tailwind CSS 4
- Browser local storage for saves; clearing browser data deletes progress
- Netlify for hosting and image resizing

The three location images in `public/img` were generated with a Gemini image model.

## Run locally

Needs Node 22.13+ or 24, and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck  # run dev or build once first, to generate the route tree
pnpm lint
pnpm test
```

Location images are served through Netlify's image service. If they do not load with `pnpm dev`, use `netlify dev`.

Add `?fps` to the address to show the frame rate.

## Controls

| Input | Action |
| --- | --- |
| W A S D, mouse | Move, look |
| Left Shift | Sprint |
| E / I | Interact / inventory |
| Left click / right click | Record / raise or lower camera |
| Scroll / N | Zoom / night vision (camera raised) |
| F / Esc | Flashlight / pause |

## Roadmap

1. Playtest and fix Map 01
2. Desa Trunyan and its four ghosts
3. Lawang Sewu and its four ghosts
4. Final ending
5. Chrome and Edge testing and performance tuning
