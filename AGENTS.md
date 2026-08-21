# AGENTS.md

## Cursor Cloud specific instructions

Fiefdom is a **pure client-side** browser game: TypeScript + [three.js](https://threejs.org/)
bundled by [Vite](https://vitejs.dev/). There is no backend, database, API, auth,
or secrets — the simulation, pathfinding, AI lords and rendering all run in the
browser. Setting up the environment is just installing npm dependencies.

Standard commands live in `package.json` (`scripts`) and the README `## Running`
section; use those. Key ones:

| Task | Command | Notes |
|---|---|---|
| Dev server | `npm run dev` | Vite serves on `http://localhost:5173` (default). The `.claude/launch.json` VS Code config uses port 5179, but plain `npm run dev` is 5173. |
| Typecheck / lint | `npx tsc --noEmit` | This is the only "lint" — there is no ESLint. `npm run build` runs the same typecheck before bundling. |
| Tests | `npm run verify` | Runs `src/game/*.verify.ts` headless rule checks via `tsx`. Expected output: `castle rules ok` / `crusader rules ok`. |
| Production build | `npm run build` | `tsc --noEmit && vite build` → outputs to `dist/`. |

Non-obvious things worth knowing:

- **The update script only runs `npm install`.** Dependencies are the sole setup step.
- **Rendered assets are committed** under `public/assets/` (~1600 sprite/tile PNGs
  plus JSON manifests), so the game runs immediately after `npm install`. **Do not
  try to regenerate assets** — the Blender pipeline in `tools/render/` needs Blender
  and the Mixamo `.fbx` source files, which are gitignored and not in the repo. The
  `npm run assets` / `blender ...` commands are not runnable here.
- **`*.verify.ts` files are excluded from `tsconfig.json`** (`exclude`), so `tsc`
  won't typecheck them; they are run directly through `tsx` by `npm run verify`.
- **First browser load takes a few seconds** while the ~1300-PNG sprite atlas is
  read; the title screen appears first, before sprites finish loading.
- **Saves live in the browser's `localStorage`**, not on any server. A settlement
  does not survive across a hard reset of browser storage.
- The dev server is a static/HMR Vite server; there are no migrations, workers, or
  companion services to start.
