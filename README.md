# Frostlight

![Frostlight: a glowing particle Christmas tree with a light spiral, snowmen, gifts and a snow truck under the northern lights](docs/screenshot.webp)

An interactive 3D Christmas scene in the browser. It has:

- an opening where a crystal star falls, bounces and spirals up to build the tree;
- a tree made of thousands of glowing particles, wrapped in a ribbon of light;
- a night sky with northern lights over an icy, snowy plain;
- snow that slowly covers the ground;
- a shovel for loading snow into a truck driven by a little gnome;
- snowmen to build and gifts to drop;
- carols played on a record turntable.

The on-screen text is in Vietnamese.

## Features

- **Opening sequence**: a crystal star falls from the sky, bounces once and hops back and forth. Each landing sends icy ripples across the floor. Then it spirals up the tree, leaving a ribbon of light, and glittering dust rises into an ice-blue tree. The tree turns emerald from the top down, and crystal drops and ringed gold ornaments appear.
- **Particle tree**: it rotates slowly. Particles brighten and push aside under the cursor, clicking sends a ripple through them, and you can drag to spin the tree. There are four light modes and an adjustable particle count.
- **Northern-lights sky**: moving aurora curtains, twinkling stars and a distant mountain ridge over glittering blue ice.
- **Snowfall**: the amount is adjustable. Snow piles up on the ground and keeps the marks where you dig.
- **Shovel**: scoop snow, or even snowmen, and click the truck to dump it. A full truck drives off, unloads and reverses back in.
- **Gnome driver**:
  - waves, hops and laughs when you poke him;
  - climbs out to fix a broken headlight;
  - honks when kept waiting, and stomps around if you wait too long.
- **Snowmen**: every one is different. Size, body, hat, scarf, face and arms are randomized.
- **Gifts**: they fall from the sky and bounce on the snow.
- **Music**: synthesized live with Web Audio. Click the record to play or stop; the tonearm swings onto or off the disc.
- **Saved settings**: snow amount, light count, light mode, hints, music and current song survive a reload.
- **Responsive layout**: works from phones to desktop.

## Keyboard shortcuts

| Key     | Action                              |
| ------- | ----------------------------------- |
| `1`–`4` | Wand / Shovel / Snowman / Gift tool |
| `M`     | Play / stop music                   |
| `H`     | Show / hide hints                   |

## Tech stack

- [three.js](https://threejs.org/): custom GLSL shaders for the particle tree, light ribbon, floor ripples and aurora sky, plus bloom post-processing and a snow heightfield.
- [Vite](https://vitejs.dev/): dev server and build.
- Web Audio API: all music and sound effects, with no audio files.
- ESLint and Prettier: linting and formatting.

## Requirements

- Node.js 20 or newer
- pnpm 10 or newer (the project uses pnpm only)

## Getting started

```bash
pnpm install
```

```bash
pnpm dev
```

Then open http://localhost:5173.

To build for production into `dist/` and preview the build:

```bash
pnpm build
```

```bash
pnpm preview
```

## Scripts

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `pnpm dev`          | Start the dev server               |
| `pnpm build`        | Production build                   |
| `pnpm preview`      | Serve the production build locally |
| `pnpm lint`         | Lint with ESLint                   |
| `pnpm lint:fix`     | Auto-fix lint issues               |
| `pnpm format`       | Format with Prettier               |
| `pnpm format:check` | Check formatting                   |
| `pnpm check`        | Lint, format check and build       |

## Project structure

```
├── index.html              # Page shell, tool dock, turntable player
├── public/                 # Favicon
└── src/
    ├── main.js             # Composition root and main loop
    ├── core/               # Renderer/stage, layout, quality, settings, math helpers
    ├── world/
    │   ├── tree/           # Particle tree: intro, lights, ornaments, star, shape
    │   ├── truck/          # Snow truck, gnome driver, speech lines
    │   ├── sky.js          # Aurora sky dome
    │   ├── snow.js         # Falling snow and the snow ground
    │   ├── props.js        # Snowmen and gift boxes
    │   └── chunks.js       # Shovelled snow chunks
    ├── input/              # Tools, pointer and keyboard interaction
    ├── ui/                 # Hints, sliders, controls, player, speech bubble, icons
    ├── fx/                 # Particles, cursor, particle palettes
    ├── audio/              # Music and sound effects
    └── style.css           # Styles and responsive layout
```

## Notes

- Browsers block audio until the user interacts with the page. Music is enabled by default and starts on the first click, tap or key press.
- Settings are stored in `localStorage` under the key `xmas3d.settings.v1`.
- The carols (Jingle Bells, We Wish You a Merry Christmas, Silent Night) are in the public domain.
- Coding conventions for contributors and for Claude are in [CLAUDE.md](CLAUDE.md).
