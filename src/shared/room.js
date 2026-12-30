/**
 * A room of friends. Each map somebody is on runs as its own Sim ("zone"), so people can walk through
 * a gate to another map without dragging everyone along. Used by the browser worker and by the server.
 */
import { Sim, MAX_PLAYERS } from './sim.js';
import { MAPS } from './maps/index.js';

const IDLE = 25; // seconds an empty map is kept warm
export class Room {
  /** send(playerId, event, data) */
  constructor(send, { code = null, bots = 0 } = {}) { this.send = send; this.code = code; this.bots = bots; this.zones = new Map(); this.people = new Map(); this.best = {}; this.clock = 0; }
  get size() { return this.people.size; }
  zone(id) {
    let z = this.zones.get(id); if (z) return z; const sim = new Sim((e, d, to) => { if (to) { if (this.people.has(to)) this.send(to, e, d); return; } for (const p of sim.humans()) this.send(p.id, e, d); }, { map: id, bots: this.bots }); sim.best = this.best; z = { sim, idle: 0 }; this.zones.set(id, z); return z;
  }
  static ok(map) { return MAPS.some((m) => m.id === map); }
  /** Returns a reason when the person cannot come in. */
  /** follow: come in where most people are instead of on your own map. */
  join(id, { name, look, map, follow } = {}) {
    if (this.size >= MAX_PLAYERS) return 'That room is full.'; if (follow && this.size) map = [...this.zones].sort((a, b) => b[1].sim.humans().length - a[1].sim.humans().length)[0][0]; const at = Room.ok(map) ? map : 'jungle', { sim } = this.zone(at), p = sim.add(id, name, look); if (!p) return 'That room is full.';
    this.people.set(id, { id, name: p.name, map: at, moved: -9 }); this.send(id, 'welcome', { id, room: this.code, ...sim.info() }); this.roster(); return null;
  }
  leave(id) { const p = this.people.get(id); if (!p) return; this.people.delete(id); this.zones.get(p.map).sim.remove(id); this.roster(); }
  input(id, m) {
    const p = this.people.get(id); if (!p || !m || typeof m !== 'object') return; if (m.t === 'travel') return this.travel(p, m.v);
    if (m.t === 'sig') { if (this.people.has(m.to)) this.send(m.to, 'sig', { from: id, d: m.d }); return; } this.zones.get(p.map).sim.input(id, m); if (m.t === 'bots') this.bots = this.zones.get(p.map).sim.wantBots;
  }
  travel(p, to) {
    if (!Room.ok(to) || to === p.map || this.clock - p.moved < 1) return; const from = p.map, a = this.zones.get(from).sim, look = a.players.get(p.id).look; a.remove(p.id); p.map = to; p.moved = this.clock; const { sim } = this.zone(to); sim.add(p.id, p.name, look); this.send(p.id, 'travel', { from, ...sim.info() }); this.roster();
  }
  roster() { const list = [...this.people.values()].map((p) => ({ id: p.id, name: p.name, map: p.map })); for (const p of this.people.values()) this.send(p.id, 'roster', { list }); }
  tick(dt) { this.clock += dt; for (const [id, z] of this.zones) { if (z.sim.humans().length) { z.idle = 0; z.sim.tick(dt); } else if ((z.idle += dt) > IDLE) this.zones.delete(id); } }
  /** One snapshot per occupied map, with who should get it. */
  snapshots() { const o = []; for (const { sim } of this.zones.values()) { const ids = sim.humans().map((p) => p.id); if (ids.length) o.push({ ids, s: sim.snapshot() }); } return o; }
}
