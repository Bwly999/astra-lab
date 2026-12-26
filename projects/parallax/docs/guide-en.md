# PARALLAX · The tide stations

[简体中文](../README.md) · [Single-file game](../index.html)

![The clockwork bird and its floating tide station](harbour.jpg)

Eight tide stations have drifted out to sea. The clocks still tick but the boats stand still. Lead a small clockwork bird across the broken stairways, collect the lighthouse keeper's letter and bring back the light.

## Set sail

Save **index.html** to your device and open it in a browser with JavaScript enabled. Choose **EN** at the top. All eight stations, models, artwork and music are included. If a document viewer only shows a still image or source code, open the saved file in a browser. You can also extract the source archive and open its copy of the game.

- **Turn the view** by dragging the sea or the compass horizontally. Gold edges glow turquoise when a crossing opens.
- **Tap a landing** to walk there. The bird follows every connected step. The gold ring is the exit. A change of view can reveal a hidden destination.
- **Use the devices** by collecting a seal, tapping a brass dial again while standing on it, or catching the tip of a shadow in the centre of a sundial. Some dials turn in opposite directions.
- **Switch elevation** with a vertical swipe or the elevation control from station six onwards.
- **Get a hint** from the star in the lower right. Undo and restart are in the lower left. The question mark opens motion and quality settings.

| Keyboard | Action |
| --- | --- |
| Left and right | Turn the view |
| Up and down | Change elevation |
| Tab, then Enter | Select and activate a landing or control |
| Space | Pivot on a dial or activate the focused control |
| H / U / R | Hint / undo / restart |
| M / Escape | Sound / atlas |

The atlas lets you revisit lit stations and reread the keeper's letters. Progress is saved locally when the browser allows it. Record your **passage code** under the atlas before moving the file or switching devices. Restoring it keeps the greater number of unlocked stations and replaces that station's position, view, devices and collected objects. Undo history lasts for the current visit.

## How the crossings work

Each candidate bridge has two docking faces at separate 3D coordinates. The game compares both pairs of projected corners against a 0.036-tile tolerance and checks that their outward normals oppose one another. Turning a dial moves a physical platform and its docking face. A bridge can enter the pathfinding graph only after its alignment and lock conditions hold.

Halfway across a seam the bird changes depth along the viewing ray. The image of its feet stays continuous. A separate depth buffer filters hidden destinations. The sundial and the building shadows use the same light direction.

## Build and test

Run these commands from the project root using Node.js 18 or newer. Building the game and testing the graph require only built-in Node modules.

```sh
node tools/build.mjs
npm test
```

The browser tests need Playwright and Chromium. They open the local file in a clean, offline context. Mobile checks use emulated touch in Chromium. Physical Android and iOS devices have not been tested.

```sh
npm install
npx playwright install chromium
npm run test:browser
```

To edit the six Blender assets, open `art/observatory.blend`. Keep the object names, work in local mesh coordinates and set material viewport display colours. Preview positions in the studio are independent of gameplay. The following export replaces the runtime mesh file, then rebuilds the game. Omit `-- art/models.json` to save a separate test export in `work/`.

```sh
blender -b art/observatory.blend -t 1 --python-exit-code 1 -P tools/export_models.py -- art/models.json
node tools/build.mjs
```

The [technical notes](verification.md) include the state counts, Blender generation script, Cycles render and capture commands. The walkthrough uses FFmpeg, a 24 fps browser clock, Web Audio effects and ten bilingual chapters. It includes all puzzle solutions.

“Letter from the Sea” was generated for this game with OpenAI Sound and edited into a 63-second loop. The game uses system fonts. See the [MIT license](../LICENSE).
