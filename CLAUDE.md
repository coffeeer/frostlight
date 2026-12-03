# CLAUDE.md

Frostlight: an interactive 3D Christmas scene built with Vite and three.js (plain JavaScript, ES modules, no framework).

## Commands

Use **pnpm only**. Never run `npm` or `yarn`, and never commit a `package-lock.json` or `yarn.lock`.

| Command        | Purpose                                      |
| -------------- | -------------------------------------------- |
| `pnpm install` | Install dependencies                         |
| `pnpm dev`     | Dev server at http://localhost:5173          |
| `pnpm build`   | Production build into `dist/`                |
| `pnpm lint`    | ESLint (`pnpm lint:fix` to auto-fix)         |
| `pnpm format`  | Prettier write (`pnpm format:check` to test) |
| `pnpm check`   | Lint + format check + build                  |

`pnpm check` must pass before any task is considered done.

## Project map

| File               | Responsibility                                                             |
| ------------------ | -------------------------------------------------------------------------- |
| `src/main.js`      | Renderer, bloom, camera/layout, UI wiring, input, main loop                |
| `src/tree.js`      | Particle tree with star-spiral intro, light ribbon, ornaments, star        |
| `src/snow.js`      | Falling flakes and the snow-ground heightfield (`dig`, `deposit`, `relax`) |
| `src/sky.js`       | Night sky dome: aurora curtains, stars, distant mountain ridge             |
| `src/props.js`     | Randomized snowmen and gift boxes                                          |
| `src/truck.js`     | Snow truck: reverse-in / drive-out cycle, lights, load, gnome timers       |
| `src/gnome.js`     | Gnome driver; behaviours are generator scripts (`*fixLightScript`, …)      |
| `src/lines.js`     | Gnome speech lines (Vietnamese) and the non-repeating `LineBag`            |
| `src/audio.js`     | Web Audio synth: carols, sound effects, autoplay unlock                    |
| `src/settings.js`  | User preferences persisted in `localStorage`                               |
| `src/cursor.js`    | Custom tool cursor and 2D sparkle overlay                                  |
| `src/particles.js` | 3D particle bursts                                                         |
| `src/icons.js`     | Inline SVG icons and cursor artwork                                        |
| `src/style.css`    | All styling, including responsive breakpoints                              |

## Rules

### Language

- Everything in code is **English**: identifiers, comments, log messages, commit messages, file names.
- Documentation (`README.md`, `CLAUDE.md`) is English too.
- **Vietnamese is allowed only in text shown to users**: UI strings in `index.html`, toasts, hints, tooltips, `aria-label`s, and gnome lines in `src/lines.js`. Add new gnome lines to `LINES`, never inline in scripts.
- ESLint rejects non-ASCII identifiers.

### Comments

- Keep comments rare. Write one only to explain a non-obvious _why_ (a workaround, a coordinate convention, an algorithm's intent).
- No section banners, no commented-out code, no comments that restate the code.

### Style

- Formatting is owned by Prettier (`.prettierrc`); do not hand-format. ESLint rules live in `eslint.config.js`.
- Prefer `const`; no `var`; use `===` (except `== null`).
- Do not add dependencies unless clearly necessary; ask first.

### three.js conventions

- Import from `three` and `three/addons/...`.
- In per-frame code (`update`, the main loop) reuse module-level temp objects (`_v`, `_m4`, …) instead of allocating.
- Emissive or glowing materials that should bloom use colors above 1 with `toneMapped: false`. Keep HDR values moderate: very bright points turn into square bloom artifacts.
- In GLSL, write a falling edge as `1.0 - smoothstep(lo, hi, x)`. Never pass reversed edges to `smoothstep` (undefined behaviour).
- Truck-local space: front is `+x`, the camera side is `-z`. The gnome lives inside `truck.body`.

### Audio

- All sound is synthesized; do not add audio files.
- Browsers block audio until a user gesture. Start music through `audio.whenUnlocked(...)`, never assume the context is running.

### Settings

- New persisted preferences go into `DEFAULTS` in `src/settings.js` and are written with `saveSetting(key, value)`.
- If the stored shape changes incompatibly, bump the storage key version.

### Responsive layout

UI changes must work at these sizes, with no horizontal scroll and nothing overlapping: 1440×900 (desktop), 390×844 (phone portrait), 844×390 (phone landscape, where the dock moves to the bottom).

### Debugging

In dev builds `window.__xmas` exposes `sky`, `snow`, `truck`, `tree`, `snowmen`, `gifts`, `audio`, `bloom`, `sparkles`, `puffs`.

### Git

- Commit only when asked. Keep commits small and focused, one feature or concern each, with an imperative English subject line.
- Never commit `dist/`, `node_modules/`, `.claude/` or tool output folders.
