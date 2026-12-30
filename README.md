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

## Online

- **The website** is built by `.github/workflows/pages.yml` on every push to `main`: https://lele-claude.github.io/jungle-panic/. It needs no game server. One player's browser hosts the room in a worker and the others connect to it directly over WebRTC (`P2P` in `src/client/net/transport.js`). The free public [PeerJS](https://peerjs.com) broker introduces them. If the host leaves, another player takes the room over.
- **Your own server** is optional and gives the server the final say on the rules: `npm run build` and `npm start`, or [deploy to Render](https://render.com/deploy?repo=https://github.com/lele-claude/jungle-panic) with `render.yaml`.

Rooms are named by code: anyone entering the same 3 to 10 letters or numbers, on the menu or at the lobby computer, meets in the same room.

Each lobby has gates to the other maps. A room (`src/shared/room.js`) runs one simulation per occupied map, so friends can split up.

## Controls

| | Headset | Screen |
|---|---|---|
| Run | push the ground back with your hands | W A S D (drives the same arms) |
| Leap | shove down hard with both hands | Space |
| Hang, climb, swing | hold grip on bark, rock, leaves or vines | hold left mouse or E, keep moving |
| Turn | your body, or right stick | mouse |
| Faces | triggers | 1 to 6 |
| Boards and computer | aim the beam and pull a trigger, or press with a paw | look and click, or Q for a mouse pointer |

There is no walking, stick movement or teleporting. On a screen, keys move two virtual arms that push on the world through the same physics.

## Where things are

- `src/client/player/movement.js` the arm physics: push, launch, climb, vines, bounce, swim, glide. `TUNE` holds the feel.
- `src/shared/collide.js` triangle collision and the surface list (grip, slip, bounce)
- `src/shared/kit.js`, `src/shared/maps/` the world-building kit and the four maps
- `src/shared/room.js` rooms and travel between maps
- `src/shared/sim.js`, `routes.js` rules, modes, fruit, rings, bots. The server and solo play run the same code.
- `src/client/audio/` sounds made in a worker (`synth.js`) and played within a fixed budget (`sound.js`)
- `src/shared/items.js` cosmetics and prices
- `src/client/render/` painted textures, shaders, baked light, creatures
- `server/index.js` rooms, quick play and voice signalling

## Known limits

- Each player's own device simulates their movement; the host checks tags, fruit and rings against reported positions but does not stop a determined cheater from moving impossibly.
- Players connect directly, so some strict networks (schools, some mobile carriers) will block online play or voice, and people in a room can see each other's IP address.
- Seeds, cosmetics and discoveries are saved in each browser, not in an account.
