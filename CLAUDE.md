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

`src/main.js` is the composition root: it builds every module, wires them together and runs the main loop. Everything else lives in a feature folder.

| Path                       | Responsibility                                                                   |
| -------------------------- | -------------------------------------------------------------------------------- |
| `src/core/stage.js`        | Renderer, scene, fog, lights, camera, bloom post-processing                      |
| `src/core/layout.js`       | Viewport fitting: camera offset for the dock, render size, truck parking spot    |
| `src/core/quality.js`      | Adaptive render quality driven by frame rate                                     |
| `src/core/settings.js`     | User preferences persisted in `localStorage`                                     |
| `src/core/math.js`         | Shared helpers: `rand`, `pick`, `clamp01`, easing curves                         |
| `src/world/tree/`          | Particle tree, split by concern (see below)                                      |
| `src/world/sky.js`         | Night sky dome: aurora curtains, stars, distant mountain ridge                   |
| `src/world/snow.js`        | Falling flakes and the snow-ground heightfield (`dig`, `deposit`, `relax`)       |
| `src/world/props.js`       | Randomized snowmen and gift boxes                                                |
| `src/world/chunks.js`      | Snow chunks tossed from the shovel into the truck                                |
| `src/world/truck/`         | Snow truck (`truck.js`), gnome driver (`gnome.js`), speech lines (`lines.js`)    |
| `src/input/interaction.js` | Tools, pointer and keyboard input, shovelling, wand effects                      |
| `src/ui/`                  | DOM UI: `dom.js` (`$`, `toast`), hints, sliders, controls, player, bubble, icons |
| `src/fx/`                  | 3D particles, custom cursor, shared particle color palettes                      |
| `src/audio/audio.js`       | Web Audio synth: carols, sound effects, autoplay unlock                          |
| `src/style.css`            | All styling, including responsive breakpoints                                    |

Tree modules in `src/world/tree/`:

| File           | Responsibility                                                             |
| -------------- | -------------------------------------------------------------------------- |
| `tree.js`      | `ChristmasTree`: public API used by `main.js`; composes the parts below    |
| `timeline.js`  | Intro timing constants and the star's hop choreography                     |
| `intro.js`     | Opening sequence: fall, bounces, spiral ribbon, floor rings, star trail    |
| `lights.js`    | GPU point-sprite light tree (ice → evergreen colors, rise, hover, ripples) |
| `ornaments.js` | Crystal and gold ornaments with spring swing                               |
| `star.js`      | Treetop star mesh, glow sprites and lights                                 |
| `shape.js`     | Tree silhouette (`TIERS`, `TREE_TOP`, `surfaceRadius`, `rimPoint`)         |
| `textures.js`  | Canvas-drawn glow, ray and flare textures                                  |

## Rules

### Language

- Everything in code is **English**: identifiers, comments, log messages, commit messages, file names.
- Documentation (`README.md`, `CLAUDE.md`) is English too.
- **Vietnamese is allowed only in text shown to users**: UI strings in `index.html`, toasts, hints, tooltips, `aria-label`s, and gnome lines in `src/world/truck/lines.js`. Add new gnome lines to `LINES`, never inline in scripts.
- ESLint rejects non-ASCII identifiers.

### Comments

- Keep comments rare. Write one only to explain a non-obvious _why_ (a workaround, a coordinate convention, an algorithm's intent).
- No section banners, no commented-out code, no comments that restate the code.

### Style

- Formatting is owned by Prettier (`.prettierrc`); do not hand-format. ESLint rules live in `eslint.config.js`.
- Prefer `const`; no `var`; use `===` (except `== null`).
- Use the helpers in `src/core/math.js` instead of redefining `rand`, `clamp01` or easing curves, and the color arrays in `src/fx/palette.js` for repeated particle palettes.
- Keep `main.js` as wiring only: new behaviour goes in a module under the matching folder.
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

- New persisted preferences go into `DEFAULTS` in `src/core/settings.js` and are written with `saveSetting(key, value)`.
- If the stored shape changes incompatibly, bump the storage key version.

### Responsive layout

UI changes must work at these sizes, with no horizontal scroll and nothing overlapping: 1440×900 (desktop), 390×844 (phone portrait), 844×390 (phone landscape, where the dock moves to the bottom).

### Debugging

In dev builds `window.__xmas` exposes `sky`, `snow`, `truck`, `tree`, `snowmen`, `gifts`, `audio`, `bloom`, `sparkles`, `puffs`.

### Git

- Commit only when asked. Keep commits small and focused, one feature or concern each.
- Subject lines follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, with a lowercase imperative English summary and no trailing period, e.g. `feat(tree): add bouncing star intro`.
  - Types: `feat` (new behaviour), `fix` (bug fix), `perf` (performance), `refactor` (no behaviour change), `style` (formatting only), `docs`, `test`, `build`, `ci`, `chore` (tooling, config, housekeeping).
  - Scope is optional and names the area touched: `tree`, `sky`, `snow`, `truck`, `props`, `audio`, `ui`, `player`, `input`, `settings`, `cursor`, `deploy`. Omit it when a change spans the whole project.
  - Mark breaking changes with `!` after the type or scope (e.g. `feat(settings)!: …`) and explain them in the body.
- Never commit `dist/`, `node_modules/`, `.claude/` or tool output folders.
