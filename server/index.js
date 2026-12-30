/**
 * JUNGLE PANIC server: serves the built game and hosts rooms of up to ten.
 * Rules, bots, fruit and tags are decided here; each player's movement comes from their own headset.
 *
 *   PORT       default 8080
 *   TLS_CERT / TLS_KEY   PEM paths, to serve https directly (headsets need https for VR and voice)
 */
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MAX_PLAYERS } from '../src/shared/sim.js';
import { Room } from '../src/shared/room.js';
import { getMap } from '../src/shared/maps/index.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const HZ = 20, MAX_ROOMS = +process.env.MAX_ROOMS || 40;
const CODE = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, no accidental words

function serve(req, res) {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/health') { res.writeHead(200).end(JSON.stringify({ rooms: rooms.size })); return; }
  const file = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }).end(fs.existsSync(ROOT) ? 'Not found' : 'Run "npm run build" first.'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': p.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'permissions-policy': 'xr-spatial-tracking=(self), microphone=(self)' }).end(data);
  });
}

const rooms = new Map();
getMap.keep = 4; // every room shares the four built maps
class Table {
  constructor(code, open) {
    this.code = code; this.open = open; this.clients = new Map();
    this.room = new Room((to, e, d) => { const ws = this.clients.get(to); if (ws) send(ws, JSON.stringify({ e, d })); }, { code, bots: open ? 2 : 0 });
    this.last = performance.now(); this.timer = setInterval(() => this.tick(), 1000 / HZ);
  }
  tick() {
    const now = performance.now(), dt = Math.min(0.2, (now - this.last) / 1000); this.last = now;
    try { this.room.tick(dt); } catch (e) { console.error(`room ${this.code}`, e); }
    for (const { ids, s } of this.room.snapshots()) { const t = JSON.stringify({ s }); for (const id of ids) { const ws = this.clients.get(id); if (ws && ws.bufferedAmount < 65536) send(ws, t); } }
  }
  close() { clearInterval(this.timer); rooms.delete(this.code); }
}
const send = (ws, s) => { if (ws.readyState === 1) ws.send(s); };
const newCode = () => { for (;;) { const c = Array.from({ length: 4 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''); if (!rooms.has(c)) return c; } };

const { TLS_CERT, TLS_KEY } = process.env, tls = TLS_CERT && TLS_KEY;
const server = tls ? https.createServer({ cert: fs.readFileSync(TLS_CERT), key: fs.readFileSync(TLS_KEY) }, serve) : http.createServer(serve);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32768 });
let nextId = 1;
wss.on('connection', (ws) => {
  let room = null; const id = 'p' + (nextId++).toString(36); ws.alive = true; let budget = 400;
  const refill = setInterval(() => { budget = 400; }, 1000);
  ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', (raw) => {
    if (--budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (!room) {
      if (m.t !== 'hello') return; const no = (why) => { send(ws, JSON.stringify({ e: 'refused', d: { why } })); };
      const code = String(m.room || '').toUpperCase(); if (code && !/^[A-Z0-9]{3,10}$/.test(code)) return no('Codes are 3 to 10 letters or numbers.');
      if (code) { room = rooms.get(code); if (!room && m.make) { if (rooms.size >= MAX_ROOMS) return no('The server is full.'); room = new Table(code, false); rooms.set(code, room); } if (!room) return no(`There is no room called ${code}.`); if (room.room.size >= MAX_PLAYERS) { room = null; return no('That room is full.'); } }
      else { if (m.quick) room = [...rooms.values()].filter((r) => r.open && r.room.size < MAX_PLAYERS).sort((a, b) => b.room.size - a.room.size)[0] || null; // quick play fills the busiest open room
        if (!room) { if (rooms.size >= MAX_ROOMS) return no('The server is full.'); room = new Table(newCode(), !!m.quick); rooms.set(room.code, room); } }
      room.clients.set(id, ws); room.room.join(id, m); return;
    }
    try { room.room.input(id, m); } catch (e) { console.error('input', m.t, e); }
  });
  ws.on('close', () => { clearInterval(refill); if (!room) return; room.clients.delete(id); room.room.leave(id); if (!room.clients.size) room.close(); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
const PORT = +process.env.PORT || 8080;
server.listen(PORT, () => console.log(`JUNGLE PANIC  ${tls ? 'https' : 'http'}://localhost:${PORT}`));
