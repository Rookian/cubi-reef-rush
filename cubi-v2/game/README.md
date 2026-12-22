# V2 game

A friendly underwater runner starring Cubi, a young yellow boxfish. Ride the reef current, steer around threats, collect pearls and win companions. Preserve readable species silhouettes, distinct movement and a clear rear camera.

## Test stretch

The first playable piece, about two minutes long, made to judge look and speed before all animals go in. Double-click [game.cmd](../game.cmd) or run `npm.cmd run game` and open http://127.0.0.1:4181/. It is not published and is not an approved integration of any character.

Four parts: Sunny garden, The narrows, The lost ship, Edge of the blue. Cubi swims forward alone; steer with mouse, finger or arrow keys. Space releases the toxin, P pauses, M switches the sound, F uses the secret that shows a sign, frames per second are shown at the top right, I hides them. Bumping into the puffer, moray, lionfish, scorpionfish or whitetip costs three pearls. Two titan triggerfish and a blacktip shark warn first, then charge: a bite costs five pearls, the toxin drives them off and refills in 5.5 seconds. Eight currents push sideways, up, down or forward; bubbles rise where the water rises; streaks show them ahead. A clownfish joins when Cubi passes close to its anemone. Swimming behind the turtle is faster.

| File | Purpose |
|---|---|
| `src/water.js` | Water color, haze, moving light web, surface, sunbeams, drifting specks. Every material uses it. |
| `src/world.js` | Course, seabed, boulders, rock and sand surfaces |
| `src/reef.js` | Coral communities, own shape and color for every colony, four levels of detail, seagrass, pebbles |
| `src/wreck.js` | The wooden ship |
| `src/space.js` | Everything solid. Swimmers ask it to go around rocks, corals, the ship and large bodies |
| `src/shoals.js` | Reef fish in large numbers, drawn per species; fear, hiding, neighbours, partners (`../reference/bonds.js`), cleaning stops, hunting |
| `src/neon.js` | Neon colors of the fish and their halo. `NEON` sets the strength per species |
| `src/currents.js` | Where currents run, how strong, and their streaks |
| `../reference/life.js`, `looks.js` | Life data and appearance of every species. Reef, schools, sizes and shine are built from it |
| `src/animals.js` | Larger animals: residents, passers-by, dangers, hunters |
| `src/settlers.js` | Christmas tree worms and the giant clams near the path: close when Cubi or a large animal comes, open again |
| `src/secrets.js` | F: shells with golden pearls, giant clam pearls, cleaning stops, hiding places, the chest. Golden pearls are counted on their own. Also the curious clownfish itself (`friend`) |
| `src/friends.js` | Animals caught in nets, freeing them, and what each friend does; portraits. Places are `HELPS` in `src/world.js` |
| `src/hideouts.js` | Tall anemones and seagrass to hide in, places are `HIDES` in `src/world.js` |
| `src/nacre.js` | Mother-of-pearl, small stars of light, the scallop shell |
| `src/record.js` | Best score and golden pearls found, kept in the browser, shown on the title and at the finish |
| `src/sound.js` | All sound, made while the game runs: water, reef crackle, music for each part, hunters' heartbeat, effects placed left or right and near or far. M switches everything, N only the music |
| `src/pearls.js` | Pearl line |
| `src/main.js` | Controls, camera, rules, picture sharpness. `SPEED`, `PULL`, `CALM` and `SOFT` set how fast Cubi swims and how calmly it answers. |
| `src/bubbles.js` | The bubbles Cubi blows at the finish; `round` and `chase` in `src/main.js` move Cubi and the clownfish there, `glance` lets Cubi look back at a hunter |
| `build-models.cjs` | Makes light copies for distance and schools in `models/` from the installed `game.glb` files |
| `server.cjs` | Local server; reads `game.glb` files, never writes |

After installing a new optimized coral or reef fish run `node game/build-models.cjs <slug>`; a test reports outdated copies. Fire coral, toadstool, xenia and giant clam get painted copies from the animated model, including the near one.

Detail levels (`src/blend.js`): textured models reach far out, simpler copies follow toward the haze. Two levels share a stretch of distance and each pixel belongs to one of them, so nothing jumps. Distances are `LEVELS` in `src/reef.js` and `FAR` in `src/shoals.js`.

Nothing may appear in view: the haze is complete at 76 units, and animals enter beyond that. Other animals are read directly. Address options for checks: `?auto` swims by itself, `?fixed` keeps the sharpness, `?shot` stops the clock and exposes `window.reef`.
