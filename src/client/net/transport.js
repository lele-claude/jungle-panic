/**
 * Three ways to reach a Room, all with the same face: send(msg), onEvent(type, data), onSnap(snapshot).
 *   Local   solo: the room runs in a worker on this device
 *   P2P     online with no server: one player's browser hosts, the rest connect to it directly
 *   Remote  online through server/index.js
 */
import { Peer } from 'peerjs';
import RoomWorker from './roomworker.js?worker&inline';

const CODE = 'BCDFGHJKLMNPQRSTVWXZ', newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (v) => CODE[v % 20]).join(''), wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Local {
  constructor(name, look, { map } = {}) { this.map = map; this.id = 'me'; this.name = name; this.look = look; }
  connect() { return new Promise((res) => { const w = (this.w = new RoomWorker()); w.onmessage = ({ data: m }) => { if (m.s) this.onSnap(m.s); else { this.onEvent(m.e, m.d); if (m.e === 'welcome') res(); } }; w.postMessage({ open: { bots: 4, hz: 20 } }); w.postMessage({ id: this.id, join: { name: this.name, look: this.look, map: this.map } }); }); }
  send(m) { this.w.postMessage({ id: this.id, msg: m }); }
  close() { this.w?.terminate(); }
}

/** Ids on the public PeerJS broker, which only introduces browsers to each other. */
const PRE = 'junglepanic-v3-', OPEN = 12, ID = (code, open) => PRE + (open ? 'open-' : 'room-') + code;
export class P2P {
  constructor(name, look, { room, quick, make, map } = {}) { this.name = name; this.look = look; this.want = room; this.quick = quick; this.make = make; this.online = true; this.map = map || 'jungle'; this.follow = !!room; this.ended = false; }
  get hello() { return { name: this.name, look: this.look, map: this.map, follow: this.follow }; }
  async connect() {
    if (this.want && this.make) { for (let i = 0; i < 3; i++) { const r = await this.join(this.want); if (r === 'in') return; if (r === 'full') throw new Error('That room is full.'); if (r === 'none' && (await this.host(this.want))) return; } throw new Error('Could not reach that room. One of your networks may be blocking direct connections.'); }
    if (this.want) { const r = await this.join(this.want); if (r !== 'in') throw new Error({ none: `There is no room called ${this.want}.`, full: 'That room is full.' }[r] || 'Could not reach that room. One of your networks may be blocking direct connections.'); return; }
    if (!this.quick) { for (let i = 0; i < 5; i++) if (await this.host(newCode())) return; throw new Error('Could not open a room. Try again in a moment.'); }
    for (let n = 1; n <= OPEN; n++) { const c = 'PUBLIC ' + n; for (let t = 0; t < 2; t++) { const r = await this.join(c); if (r === 'in') return; if (r !== 'none') break; if (await this.host(c)) return; } } // first empty table wins; a race to claim it sends the loser in as a guest
    throw new Error('Every open room is busy. Try a private room.');
  }
  peer(id) { return new Promise((res, rej) => { const p = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 }), t = setTimeout(() => { p.destroy(); rej(new Error('Could not reach the matchmaking service. Check your connection.')); }, 12000); p.once('open', () => { clearTimeout(t); res(p); }); p.once('error', (e) => { clearTimeout(t); p.destroy(); e.type === 'unavailable-id' ? res(null) : rej(new Error('Could not reach the matchmaking service. Check your connection.')); }); }); }

  // ---- hosting
  async host(code) {
    const p = await this.peer(ID(code, this.quick)); if (!p) return false; this.p?.destroy(); this.p = p; this.room = code; this.follow = false; this.id = 'p0'; this.hosting = true; const conns = (this.conns = new Map()); let next = 1; const w = (this.w = new RoomWorker());
    const ready = new Promise((res) => { w.onmessage = ({ data: m }) => { if (m.s) { for (const id of m.ids) { if (id === 'p0') this.onSnap(m.s); else { const c = conns.get(id); if (c?.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send({ s: m.s }); } } return; } if (m.to === 'p0') { if (m.e === 'travel' || m.e === 'welcome') this.map = m.d.map; this.onEvent(m.e, m.d); if (m.e === 'welcome') res(); } else { const c = conns.get(m.to); if (c?.open) c.send({ e: m.e, d: m.d }); if (m.e === 'refused') setTimeout(() => c?.close(), 600); } }; });
    w.postMessage({ open: { code, bots: this.quick ? 2 : 0, hz: 15 } }); w.postMessage({ id: 'p0', join: this.hello });
    p.on('connection', (c) => { const id = 'p' + next++; let in_ = false, budget = 90; c.seen = performance.now(); const gone = () => { if (conns.delete(id) && in_) w.postMessage({ id, leave: 1 }); };
      c.on('data', (m) => { c.seen = performance.now(); if (--budget < 0 || !m || typeof m !== 'object') return; if (!in_) { if (m.t !== 'hello') return; in_ = true; conns.set(id, c); w.postMessage({ id, join: { name: m.name, look: m.look, map: m.map, follow: m.follow } }); } else if (m.t === 'bye') { gone(); c.close(); } else w.postMessage({ id, msg: m }); }); c.on('close', gone); c.on('error', gone); c.refill = () => { budget = 90; }; c.drop = gone; });
    p.on('disconnected', () => { if (!this.ended && !p.destroyed) setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 2000); }); p.on('error', () => {});
    clearInterval(this.beat); this.beat = setInterval(() => { for (const c of conns.values()) { c.refill(); if (performance.now() - c.seen > 40000) { c.drop(); c.close(); } } }, 1000); await ready; return true;
  }

  // ---- joining: 'in', 'none', 'full' or 'dead'
  async join(code) {
    if (!this.p || this.hosting) { this.p = await this.peer(); this.hosting = false; } const p = this.p; return new Promise((res) => {
      let done = false; const end = (r) => { if (done) return; done = true; clearTimeout(t); p.off('error', err); if (r !== 'in') c.close(); res(r); }, err = (e) => end(e.type === 'peer-unavailable' ? 'none' : 'dead'), t = setTimeout(() => end('dead'), 13000); p.on('error', err); const c = p.connect(ID(code, this.quick), { reliable: true, serialization: 'json' }); if (!c) { end('dead'); return; }
      c.on('open', () => c.send({ t: 'hello', ...this.hello })); c.on('data', (m) => { this.heard = performance.now(); if (m.s) { if (done) this.onSnap(m.s); return; } if (m.e === 'refused') { end('full'); return; } if (m.e === 'welcome') { this.id = m.d.id; this.room = code; this.c = c; this.follow = false; end('in'); clearInterval(this.beat); this.beat = setInterval(() => { if (performance.now() - this.heard > 12000) this.lost(c); }, 2000); } if (m.e === 'travel' || m.e === 'welcome') this.map = m.d.map; this.onEvent(m.e, m.d); }); c.on('close', () => { if (done && this.c === c) this.lost(c); });
    });
  }
  /** The host left. Everyone races for the room's name: the winner hosts, the rest join them. */
  async lost(c) {
    if (this.ended || this.c !== c) return; this.c = null; clearInterval(this.beat); c.close(); this.onEvent('hostlost', {}); await wait(300 + Math.random() * 1800); const code = this.room;
    for (let i = 0; i < 9 && !this.ended; i++) { try { const r = await this.join(code); if (r === 'in') return; if (r === 'none' && (await this.host(code))) return; } catch { /* offline for a moment */ } await wait(1200 + Math.random() * 1200); } if (!this.ended) this.onEvent('disconnected', {});
  }
  send(m) { if (this.hosting) this.w?.postMessage({ id: 'p0', msg: m }); else if (this.c?.open) this.c.send(m); }
  close() { this.ended = true; clearInterval(this.beat); if (this.c?.open) this.c.send({ t: 'bye' }); this.w?.terminate(); this.p?.destroy(); }
}

export class Remote {
  constructor(name, look, { room, quick, make, map } = {}) { this.name = name; this.look = look; this.room = room; this.quick = quick; this.make = make; this.map = map; this.id = null; this.online = true; }
  connect() {
    return new Promise((res, rej) => {
      let done = false; try { this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); } catch { rej(new Error('No game server at this address.')); return; } const t = setTimeout(() => { if (!done) { this.ws.close(); rej(new Error('The game server did not answer.')); } }, 9000);
      this.ws.onopen = () => this.ws.send(JSON.stringify({ t: 'hello', name: this.name, look: this.look, room: this.room, quick: this.quick, make: this.make, map: this.map, follow: !!this.room })); this.ws.onerror = () => { if (!done) { clearTimeout(t); rej(new Error('No game server at this address.')); } }; this.ws.onclose = () => { if (done) this.onEvent('disconnected', {}); };
      this.ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.s) { this.onSnap(m.s); return; } if (m.e === 'refused') { clearTimeout(t); rej(new Error(m.d.why)); this.ws.close(); return; } if (m.e === 'welcome') { this.id = m.d.id; this.room = m.d.room; done = true; clearTimeout(t); res(); } this.onEvent(m.e, m.d); };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.ws?.close(); }
}
