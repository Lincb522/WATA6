# Development guide

[Home](../README.en.md) · [简体中文](DEVELOPMENT.md)

## First launch

Install Git, Node.js 22.2+ and npm. Node.js 24 is recommended. Enable hardware acceleration in your browser. Run the following commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:48694/). The preview server listens on loopback and supports media range requests. To use a different port after building, run `PORT=5173 npm start` on macOS or Linux. In PowerShell, set `$env:PORT = "5173"` before `npm start`.

The dev command builds once, then serves the result. After editing, run `npm run build` in another terminal and refresh the page. Normal play needs no Python, FFmpeg or API keys.

## Source map

| Path | Responsibility |
| --- | --- |
| [src/page.html](../src/page.html), [src/launcher.js](../src/launcher.js) | UI shell, loading gallery and changelog |
| [src/main.js](../src/main.js) | Input, cameras, renderer selection, adaptive resolution and frame loop |
| [src/world/](../src/world/) | Terrain, cities, residents, airlines, disasters and interactive systems |
| [src/routes.js](../src/routes.js) | Base fleet and standalone driving modes. Airliners and military expansion vehicles have additional catalogs. |
| [src/frog.js](../src/frog.js), [src/rig.js](../src/rig.js) | Character construction, clothing, skinning and joint controls |
| [models/](../models/), [textures/](../textures/) | Original STL, figurine and desktop/mobile textures |
| [artwork/](../artwork/), [previews/upgrade/](../previews/upgrade/) | Launch art and menu previews |
| [sound/](../sound/) | Runtime music, film score and audio for mixing |
| [plateau-data/](../plateau-data/) | Terrain manifest, elevation tiles, lakes, streets and building footprints |
| [tools/](../tools/), [test/](../test/) | Data generators, logic checks and browser tests |

[build.mjs](../build.mjs) turns level-two headings in the Chinese [CHANGELOG.md](../CHANGELOG.md) into in-game tabs. It bundles modules, indexes art and audio, and names assets by their content hash. WebGPU modules load on demand. If you set `WATA6_WEB_DIR`, use the same output path for building and serving.

## Verification

```sh
npm run check
node tools/plateau-dem.mjs --verify
```

The first command verifies the source model, builds the site, checks the module graph, gzip copies and music catalog, then runs the Node.js suites. The second checks local terrain tiles. To focus on one feature, run its test directly, for example `node test/swimStroke.mjs`.

Browser checks require Google Chrome. For WebKit, install the matching engine using the project's locked CLI. Run `npm start` first, then use a second terminal.

```sh
npx playwright-core install webkit
node test/launcherPlay.mjs
npm run test:mobile
```

Use `ENGINE=chrome npm run test:mobile` for Chrome alone. To change the target, use `npm run test:mobile -- http://127.0.0.1:5173/`. The scripts check canvas bounds, projection, rotation, joystick input and camera switching. Emulation does not measure real-device memory limits, safe areas, audio routing or embedded browsers.

## Optional asset tools

- **Character** — `npm run model` extracts the animated surface in `src/frogSculptData.js` and the compressed collectible in `textures/wata-figure.bin` from the [STL](../models/烟小科.stl). `node extractSculpt.mjs --check` verifies both without writing. The extractor validates the source digest. A different model needs new cross-sections, orientation, rigging and clothing fits.
- **Coastal charts** — `npm run bake` prepares a texture module and uses Chrome to refresh `textures/bay.bin` and `textures/horizon.json`.
- **Audio and film** — `npm run mix` overwrites the film mix. `npm run render` exports the film. Both require Chrome and FFmpeg. `PREVIEW=1 npm run render` exports a four-second preview. The game includes encoded M4A files. The optional `prepare-bgm.mjs` tool takes separately supplied WAV masters that you have permission to use.
- **Maps** — Data snapshots ship with the repository. The [generation tools](guides/OPEN-DATA.md) can contact external services and overwrite local data. Review licenses and provenance before submitting updates.

## Static deployment

Serve the entire contents of `web/` at the root of an HTTPS site. Asset paths start at `/assets/`. Subdirectory hosting requires changes to the build and asset paths.

| Path | Recommended handling |
| --- | --- |
| `/` and `/index.html` | Use `Cache-Control: no-cache` for version checks |
| `/assets/` | Use long-lived caching for hashed files. Keep older assets available to open sessions. |
| `/plateau-data/` | Preserve filenames and directory structure, allow cache revalidation and return 404 for missing files |
| `*.gz` | Serve a compressed variant with the correct encoding header only when the browser accepts gzip |

`npm run build:offline` embeds core assets in `WATA6.html`. City and terrain directories still require hosting. The game may request additional elevation tiles from AWS Terrain Tiles. Use a local web server for the full map.

## Troubleshooting

- **Blank canvas** — Check WebGL 2 support and hardware acceleration. Inspect the first failed module request and run `npm run test:build` to verify the build.
- **Missing map details** — The [local terrain manifest](http://127.0.0.1:48694/plateau-data/manifest.json) should return JSON. An HTML response usually means a rewrite sent a data request to the home page.
- **Silent audio** — Tap the game or speaker button to enable sound. Try [media playback mode](http://127.0.0.1:48694/?audio=media) if Web Audio is restricted.
- **Memory pressure** — Start with automatic quality and adjust resolution and effects. Clearing site data removes saved progress.
