# Rubble City

[Play Rubble City on Cloudflare Pages](https://rubble-city.pages.dev/)

A desktop first-person sandbox with 42 destructible buildings, empty streets and no objectives. Choose **Enter city** to capture the mouse. Start with the RPG and aim at a corner near street level. Take out each corner of the same building to watch the upper storeys fall.

## Install, play and verify

Use a recent Node.js release with npm (tested on Node 25.8), WebGL 2 and a desktop mouse. In this directory run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Use `?seed=7319` to replay the default layout. **New city** chooses a new unsigned 32-bit seed and puts it in the URL for sharing. **Reset destruction** rebuilds the same map and resets the player and inventory. A refresh starts a fresh session. Controls and settings are available before entering and from pause.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The production files are in `dist/`. Serve over HTTP. All assets and Rapier WASM are bundled. Once loaded, play continues without a connection. A cold offline reload requires a local server or cached files. There is no service worker or save system.

### Browser checks

With desktop Chrome installed, run `npm run smoke` after building. It starts a local production preview, enters the game, disables networking, moves, fires, cycles the other tools and checks city generation and reset. Run `npm run benchmark` for an instrumented development session that also removes the ground supports from a 12-storey building and fires 20 rockets. Both commands use Playwright and fail on page or console errors. Set BROWSER_CHANNEL to another installed Playwright Chromium channel if needed. Screenshots go in `output/playwright/`. The benchmark uses a test-only Vite transform. No simulation controls are exposed by the production build.

Vitest covers seed replay, structural connectivity, sprinting against a wall, fast debris collision, crouching, curb traversal, crater traversal, collapse, simultaneous charges, material damage, cars, and the debris budget and settling after 20 shots. The physics tests check every simulated step for debris centres below the crater floor.

## Controls

| Input | Action |
| --- | --- |
| Mouse / WASD | Look / move |
| Left Shift / Space / C or left Ctrl | Sprint / jump / hold to crouch |
| 1 / 2 / 3 / 4 | Rifle / shotgun / RPG / demolition charge |
| Hold right mouse | Aim through the rifle (2x), shotgun (1.35x) or RPG (2.6x) optic |
| J | Toggle unlimited jetpack flight |
| Space / C or left Ctrl in flight | Ascend / descend. Release to hover |
| WASD / left Shift in flight | Steer relative to yaw / boost |
| Wheel | Cycle equipment |
| Left mouse | Fire or attach a charge within six metres |
| F | Detonate all placed charges, even after switching tools |
| R | Reload from unlimited reserves |
| Esc | Pause and release the mouse |

Flight keeps collision enabled and caps altitude at about 60 m. Switching off the jetpack restores gravity. The flight display measures height above street level. Aiming reduces mouse sensitivity in proportion to screen zoom. Reloads lower the sight automatically.

Empty magazines reload automatically. Unlimited ammo skips reloads. Up to 16 charges can be attached at once. Slow motion runs at 35% speed. Low graphics uses 75% resolution without shadows. Medium uses native CSS resolution and a 1024 shadow map. High raises the pixel ratio up to 1.6 and uses a 2048 shadow map. If the browser blocks immediate mouse recapture after Esc, wait a moment and click again.

## Implementation choices and limits

- **Map.** A seeded linear congruential generator in `src/gen` builds seven by six blocks, with a 24 m pitch and 2–12 storeys per building. Runtime particle spray, sound and shotgun spread vary. The same seed reproduces geometry and colours. The mountain skyline is decorative, and invisible perimeter walls keep the player on the map.
- **Structure.** The pure TypeScript graph in `src/destruction/support.ts` connects contacting faces within each building. Grounded pieces start a flood fill. Glass can be supported but carries no weight. A single connected pillar can hold a large overhang. There is no stress or bending simulation. Upper slabs, pillars and walls detach in batches of 12 per physics tick. Direct hits break chunks into smaller pieces. Glass becomes visual shards. Buildings have empty interiors without staircases.
- **Physics.** Rapier runs at 60 Hz with up to six catch-up steps. A kinematic capsule steps up 42 cm. Roads and sidewalks are 2 m cells above a permanent floor 1.15 m below street level. Foundations stay intact. Falling bodies use continuous collision detection and slightly inset boxes, with bounded masses for stack stability. Trim, foliage and light arms are decorative. Dense piles may briefly overlap or shift as debris expires.
- **Effects and budget.** Static scenery and moving rubble use instancing. There are at most 256 loose bodies at the start of each simulation step, including sleeping props. Rapier sleeps settled bodies, with a group sleep check after 36 quiet ticks. Small fragments fade first over lifetimes of 6–28 seconds. At the hard cap, the smallest pieces are culled immediately. Dust, sparks, short-lived flames and smoke share 700 particle slots. Scorch marks sit on exposed crater floors. Blasts use distance falloff without wall occlusion. The player takes no damage.
- **Build notes.** Rapier compat 0.19.3 is pinned after collapse tests. Its WASM initializer logs a deprecation warning. Vite also warns about the large JS chunk containing Three.js and the embedded physics engine. Neither warning prevents offline play.
