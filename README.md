# Jungle Panic

A multiplayer VR game (WebXR, Three.js) where your arms are the only way to get anywhere. Runs in a headset browser such as Quest, on a computer, or on a phone.

## Run it

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Open http://localhost:8080. Other computers and headsets need **https** for VR and voice: put the server behind any https host or tunnel, or set `TLS_CERT` and `TLS_KEY` to PEM files. `npm run dev` gives live reload on port 5173 and forwards multiplayer to a server on 8080. `npm test` runs the tests.

## Put it online

- **Solo and headset play, free:** GitHub Pages publishes the `index.html` at the top of this repository: https://lele-claude.github.io/jungle-panic/. That file is generated. Edit `web/index.html` and `src/`, then run `npm run build:pages` and commit the result to update the site.
- **Online rooms and voice too:** [deploy to Render](https://render.com/deploy?repo=https://github.com/lele-claude/jungle-panic). `render.yaml` holds the settings. Any other host that runs Node.js with WebSockets works as well.

## Controls

| | Headset | Screen |
|---|---|---|
| Run | push the ground back with your hands | W A S D (drives the same arms) |
| Leap | shove down hard with both hands | Space |
| Hang, climb, swing | hold grip on bark, rock, leaves or vines | hold left mouse or E, keep moving |
| Turn | your body, or right stick | mouse |
| Faces | triggers | 1 to 6 |
| Boards | press with a paw | look and click |

There is no walking, stick movement or teleporting. On a screen, keys move two virtual arms that push on the world through the same physics.

## Where things are

- `src/client/player/movement.js` the arm physics: push, launch, climb, vines, bounce, swim, glide. `TUNE` holds the feel.
- `src/shared/collide.js` triangle collision and the surface list (grip, slip, bounce)
- `src/shared/kit.js`, `src/shared/maps/` the world-building kit and the four maps
- `src/shared/sim.js`, `routes.js` rules, modes, fruit, rings, bots. The server and solo play run the same code.
- `src/shared/items.js` cosmetics and prices
- `src/client/render/` painted textures, shaders, baked light, creatures
- `server/index.js` rooms, quick play and voice signalling

## Known limits

- Each player's own device simulates their movement; the server checks tags, fruit and rings against reported positions but does not stop a determined cheater from moving impossibly.
- Voice connects players directly and has no TURN relay, so some strict networks will block it.
- Seeds, cosmetics and discoveries are saved in each browser, not in an account.
