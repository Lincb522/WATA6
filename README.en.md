<p align="center">
  <a href="https://wata6.zijiu522.cn/"><img src="docs/images/wata6.svg" width="100%" alt="WATA6"></a>
</p>
<h2 align="center">From the waterfront to orbit</h2>
<p align="center">Ride the coast, fly a C919 into Shanghai, or bring a space capsule home.</p>
<p align="center">
  <strong><a href="https://wata6.zijiu522.cn/">▶ Play in the browser</a></strong> ·
  <a href="https://wata6.zijiu522.cn/?hub=1">Activity hub</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="CHANGELOG.en.md">Changelog</a> ·
  <a href="README.md">简体中文</a>
</p>
<p align="center">
  <a href="https://threejs.org/"><img src="docs/badges/three.svg" alt="Three.js r180"></a>
  <a href="src/main.js"><img src="docs/badges/api.svg" alt="WebGPU and WebGL 2"></a>
  <a href="src/world/"><img src="docs/badges/physics.svg" alt="Rapier and Cannon-es"></a>
  <a href="build.mjs"><img src="docs/badges/tools.svg" alt="esbuild 0.28"></a>
  <a href="package.json"><img src="docs/badges/node.svg" alt="Node.js 22.2+"></a>
  <a href="LICENSE"><img src="docs/badges/license.svg" alt="PolyForm Noncommercial"></a>
</p>

[![A sunset ride down the coastal boulevard, HUD hidden](docs/images/coast.jpg)](https://wata6.zijiu522.cn/)

**WATA6** is a single-player 3D open world by ZIJIU522. Choose one of two frog characters, change outfits, pick up a fare or walk down to the marina and dive in. On a longer trip you can follow the road network from Shanghai through Wuhan, Chongqing and Chengdu to Lhasa.

The game runs in a browser and saves progress locally. The interface and the in-depth guides are in Simplified Chinese. This repository contains the 1.0.0 game code, original model, runtime assets, regional map data, tools and tests. It is [available for noncommercial use](#license).

## Take a trip

Select a heading to jump into that activity. Some direct links start a separate preview session. Use the [main entrance](https://wata6.zijiu522.cn/) for regular play. The screenshots below were captured in the running game.

| [Meet the residents](https://wata6.zijiu522.cn/?visit=harbor&sky=sunset) | [Dive below the harbor](https://wata6.zijiu522.cn/?visit=swim&entry=water&sky=clear) |
| :--- | :--- |
| [![A street portrait of the playable character](docs/images/portrait.jpg)](docs/images/portrait.jpg) | [![Swimming through schools of fish](docs/images/swim.jpg)](docs/images/swim.jpg) |
| Walk into shops, change clothes, call a vehicle and watch pedestrians respond to traffic, collisions and trouble on the street. | Switch swimming strokes, dive, hold depth and return to your boat. Keep an eye on air and stamina. |
| **[Fly over Shanghai](https://wata6.zijiu522.cn/?visit=shanghai&mode=air&mark=1&sky=sunset)** | **[Explore Everest base camp](https://wata6.zijiu522.cn/?visit=camp)** |
| [![A jet over the Huangpu River](docs/images/shanghai.jpg)](docs/images/shanghai.jpg) | [![Everest North Base Camp](docs/images/everest.jpg)](docs/images/everest.jpg) |
| Selected districts of 14 real cities use local street and building data. Outside these areas, the world combines elevation data with authored scenery. | Follow the highland roads or [fly toward Everest](https://wata6.zijiu522.cn/?visit=corridor&to=everest&sky=clear). Park at camp and explore the tents on foot. |
| **[A320 flight deck](https://wata6.zijiu522.cn/?visit=flightdeck&aircraft=A320&sky=clear)** | **[C919 final approach](https://wata6.zijiu522.cn/?visit=landing&to=shanghai&aircraft=C919&sky=sunset)** |
| [![Airbus flight deck](docs/images/cockpit.jpg)](docs/images/cockpit.jpg) | [![Approaching Shanghai Pudong at dusk](docs/images/arrival.jpg)](docs/images/arrival.jpg) |
| Be the captain or travel as a passenger. The civil fleet covers 96 aircraft variants across 45 flight deck layouts. | Skip to the approach at Pudong. Follow touchdown, rollout, taxi and arrival at the gate. |
| **[Cruise the boulevard](https://wata6.zijiu522.cn/?visit=harbor&sky=sunset)** | **[Return from orbit](https://wata6.zijiu522.cn/?recovery=rocket)** |
| [![Motorcycle controls at the harbor](docs/images/harbor.jpg)](docs/images/harbor.jpg) | [![Crew and recovery vehicle after a capsule landing](docs/images/recovery.jpg)](docs/images/recovery.jpg) |
| Browse ground, sea and air vehicles. Switch between exterior and cockpit cameras and listen for the soundtrack to change. | Practice reentry and landing. Nine different spacecraft have individual recovery sequences. |

Try the [volcanic island](https://wata6.zijiu522.cn/?visit=caldera&sky=clear), [emergency scenarios](https://wata6.zijiu522.cn/?hub=disasters) or [training range](https://wata6.zijiu522.cn/?hub=training). Timetables, handling and emergency responses are designed for gameplay. The simulation is unsuitable for real navigation or flight training.

## Controls

| Action | Keys |
| --- | --- |
| Activity hub, world map | `F1`, `4` |
| Move or drive, enter or leave a vehicle | `W A S D`, `Q` |
| Camera, toggle HUD while riding | `1`, `H` |
| Swim faster, dive, rise, surface | `Shift`, `O`, `I`, `Space` |
| Disaster center, training range | `F2`, `F6` |

Mobile controls adapt to the current activity. Landscape orientation is recommended. Tap the speaker if the browser blocks autoplay. Clearing site data also clears local progress.

## Run locally

Use Node.js 22.2+ with npm and Git. Node.js 24 is recommended. Allow about 510 MiB for the initial download. The repository includes runtime audio and terrain data. No API keys, database or Git LFS setup are required.

```sh
git clone --depth 1 https://github.com/Lincb522/WATA6.git
cd WATA6
npm ci
npm run dev
```

Open [http://127.0.0.1:48694/](http://127.0.0.1:48694/). Rebuild after edits and refresh the browser.

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the static site in `web/` |
| `npm start` | Serve the existing build on loopback, with an optional `PORT` setting |
| `npm run check` | Verify the model, build the site, check the asset graph and run the logic tests |
| `npm run test:mobile` | Run touch and viewport checks against the local server with Chrome and Playwright WebKit installed |
| `npm run model` | Regenerate the bind mesh and figurine from the [original STL](models/烟小科.stl) |
| `npm run build:offline` | Build `WATA6.html`. Detailed terrain and city data still require separate files. |

Deploy the contents of `web/` at the root of an HTTPS site. Serve both `/assets/` and `/plateau-data/`. The terrain loader may request remote DEM tiles outside the local data set. See the [development guide](docs/DEVELOPMENT.en.md) for testing, cache policy and optional tools.

## Inside the game

- [Rendering](src/main.js) uses Three.js with [WebGPU](src/gpuStage.js) or [WebGL 2](src/stage.js), plus [postprocessing and three.quarks](src/world/effects.js). Desktop tries WebGPU first. Mobile uses WebGL 2.
- [Characters](src/frog.js) combine [skeletal animation](src/rig.js), inverse kinematics and swimming strokes. [Rapier](src/world/vehicleImpact.js) and [cannon-es](src/dynamics.js) handle different parts of the physics simulation.
- [Terrain tiles](src/world/dem.js), [city data](src/world/continent.js) and [GeographicLib flight paths](src/world/airlinePlan.js) support long journeys. [Orbital flight](src/orbitalFlight.js) and [recovery sequences](src/recoveryScript.js) have their own controllers.
- Web Audio, Tone.js and an on-demand [69-cue score](src/scorebook.js) drive the soundscape. [esbuild](build.mjs) creates hashed assets. The [tests](test/) include Node.js and Playwright suites.

## License

Original WATA6 software is distributed under [PolyForm Noncommercial 1.0.0](LICENSE). Commercial use requires separate permission. Keep the required [notice](NOTICE) and provide the terms or their URL with copies. This is source-available software. Its commercial restriction falls outside the [Open Source Definition](https://opensource.org/osd).

Third-party libraries, imagery and datasets retain their own terms. City vector data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. See [attributions](THIRD_PARTY_NOTICES.md), [dependency licenses](THIRD_PARTY_LICENSES.txt) and [data sources](docs/guides/OPEN-DATA.md).

[Report a bug](https://github.com/Lincb522/WATA6/issues) · [Contributing](CONTRIBUTING.en.md)
