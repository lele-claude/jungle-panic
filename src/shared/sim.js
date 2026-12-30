/**
 * Rules of a room: who is where, who is It, fruit, doors, races, bots. The same code runs in the
 * browser for solo play and on the server for multiplayer. Movement itself is simulated by each
 * player's own headset; the room checks tags, fruit and checkpoints against reported positions.
 */
import { makeRng } from './rng.js';
import { getMap, MAPS } from './maps/index.js';
import { buildRoutes, nextHop, arc, arcUp } from './routes.js';
import { CATALOG, cleanLook } from './items.js';

export const MAX_PLAYERS = 10;
export const MODES = [
  { id: 'free', name: 'Free roam', blurb: 'No rules. Explore, race, make noise.' },
  { id: 'panic', name: 'Panic', blurb: 'Infection. One of you has the itch, and it spreads.' },
  { id: 'tag', name: 'Hot Seed', blurb: 'Tag. Do not be the one holding it.' },
  { id: 'hide', name: 'Hush', blurb: 'Hide and seek. Seekers count to twenty-five.' },
  { id: 'race', name: 'Leap Race', blurb: 'Parkour. Every ring, in order, fastest wins.' },
];
export const FRUITS = { spring: { name: 'Springfruit', does: 'Bigger jumps', secs: 25, hex: 0x7dff4a }, zip: { name: 'Zipfruit', does: 'Faster everything', secs: 20, hex: 0xffc42e }, swing: { name: 'Swingfruit', does: 'Longer swings', secs: 30, hex: 0xff5ab8 }, glide: { name: 'Glidefruit', does: 'Spread your arms to glide', secs: 25, hex: 0x5ad8ff } };
const LEN = { panic: 210, tag: 150, hide: 175, race: 150 }, HIDE = 25, TAG_REACH = 1.25, NAMES = ['Biscuit', 'Tamsin', 'Pip', 'Mango', 'Orla', 'Fennel', 'Juno', 'Wick', 'Kipper'];
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), ok = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 400);

export class Sim {
  constructor(emit, { map = 'jungle', bots = 0, seed = (Math.random() * 1e9) | 0 } = {}) { this.emitFn = emit; this.players = new Map(); this.rng = makeRng(seed); this.time = 0; this.mode = 'free'; this.phase = 'free'; this.timer = 0; this.wantBots = bots; this.nextBot = 1; this.best = {}; this.load(map); }
  emit(t, d = {}, to) { this.emitFn(t, d, to); }
  load(id) { this.mapId = id; this.map = getMap(id); this.routes = null; this.fruit = this.map.fruits.map(() => 0); this.plates = (this.map.plates || []).map(() => 0); this.doorOpen = false; }

  // ---------- people ----------
  add(id, name, look, bot = false) {
    if (this.players.size >= MAX_PLAYERS && !bot) { const b = [...this.players.values()].find((p) => p.bot); if (!b) return null; this.remove(b.id); }
    const used = new Set([...this.players.values()].map((p) => p.slot)); let slot = 0; while (used.has(slot)) slot++; const s = this.map.nest.spawns[slot % 10];
    const p = { id, slot, bot, name: String(name || 'Pip').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 14) || 'Pip', look: cleanLook(look), pos: { x: s[0], y: s[1], z: s[2] }, L: null, R: null, role: 'free', it: 0, immune: 0, power: null, course: null, score: 0, done: 0 }; this.players.set(id, p); this.emit('join', this.pub(p)); if (!bot) { if (this.phase === 'play' && this.mode !== 'race') this.setRole(p, this.mode === 'panic' ? 'infected' : this.mode === 'hide' ? 'seeker' : 'runner'); this.fillBots(); } return p;
  }
  remove(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); this.emit('leave', { id }); if (p.role === 'it' && this.phase === 'play') { const q = this.rng.pick([...this.players.values()]); if (q) this.setRole(q, 'it'); } if (!p.bot) this.fillBots(); this.judge(); }
  pub(p) { return { id: p.id, name: p.name, slot: p.slot, bot: p.bot, look: p.look, role: p.role }; }
  humans() { return [...this.players.values()].filter((p) => !p.bot); }
  setRole(p, r) { if (p.role === r) return; p.role = r; this.emit('role', { id: p.id, r }); }
  fillBots() { const want = Math.max(0, Math.min(this.wantBots, MAX_PLAYERS - this.humans().length)), have = [...this.players.values()].filter((p) => p.bot); if (!this.humans().length) return; for (let i = have.length; i > want; i--) { this.players.delete(have[i - 1].id); this.emit('leave', { id: have[i - 1].id }); } for (let i = have.length; i < want; i++) { const L = {}; for (const k in CATALOG) L[k] = this.rng.pick(CATALOG[k]).id; const b = this.add('b' + this.nextBot++, this.rng.pick(NAMES.filter((n) => ![...this.players.values()].some((p) => p.name === n))), L, true); this.placeBot(b); } }
  info() { return { map: this.mapId, mode: this.mode, phase: this.phase, timer: this.timer, bots: this.wantBots, fruit: this.fruit.map((t) => (t > 0 ? 1 : 0)), door: this.doorOpen, best: this.best, players: [...this.players.values()].map((p) => this.pub(p)) }; }

  // ---------- messages ----------
  input(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m !== 'object') return;
    switch (m.t) {
      case 'pose': if (!Array.isArray(m.h) || m.h.length < 3 || !ok(...m.h.slice(0, 3))) return; p.pos.x = m.h[0]; p.pos.y = m.h[1]; p.pos.z = m.h[2]; p.L = Array.isArray(m.L) && ok(...m.L) ? m.L : p.L; p.R = Array.isArray(m.R) && ok(...m.R) ? m.R : p.R; p.pose = { h: m.h.slice(0, 3), q: m.q, L: p.L, R: p.R, g: m.g, e: m.e, v: m.v }; return;
      case 'look': p.look = cleanLook(m.look); this.emit('look', { id, look: p.look }); return;
      case 'mode': if (this.phase === 'play' || this.phase === 'ready' || !MODES.some((o) => o.id === m.v)) return; this.mode = m.v; this.emit('mode', { v: m.v, by: p.name }); return;
      case 'map': if (this.phase === 'play' || this.phase === 'ready' || !MAPS.some((o) => o.id === m.v) || m.v === this.mapId) return; this.load(m.v); this.phase = 'free'; for (const q of this.players.values()) { this.setRole(q, 'free'); q.course = q.power = null; const s = this.map.nest.spawns[q.slot % 10]; q.pos = { x: s[0], y: s[1], z: s[2] }; if (q.bot) this.placeBot(q); } this.emit('map', { ...this.info(), by: p.name }); return;
      case 'bots': if (Number.isInteger(m.v) && m.v >= 0 && m.v <= 6) { this.wantBots = m.v; this.fillBots(); this.emit('bots', { v: m.v }); } return;
      case 'start': if (this.mode === 'free' || this.phase === 'play' || this.phase === 'ready') return; if (this.mode !== 'race' && this.players.size < 2) { this.wantBots = Math.max(3, this.wantBots); this.fillBots(); this.emit('bots', { v: this.wantBots }); } this.phase = 'ready'; this.timer = 4; this.emit('ready', { mode: this.mode, t: 4 }); return;
      case 'stop': if (this.phase === 'play') this.finish('Called off'); return;
      case 'tag': this.tryTag(p, this.players.get(m.id)); return;
      case 'drum': if (Number.isInteger(m.i) && this.map.drums[m.i] && d3(p.pos, this.map.drums[m.i]) < 4) this.emit('drum', { i: m.i, v: Math.max(0.1, Math.min(1, +m.v || 0.5)), by: id }); return;
      case 'emote': if (/^[a-z]{1,8}$/.test(m.k || '')) this.emit('emote', { id, k: m.k }); return;
    }
  }

  /** A tag counts if either reported hand is within reach of the other's body. */
  tryTag(p, q) {
    if (this.phase !== 'play' || !q || p === q || this.time < q.immune || this.time < p.immune) return; const chaser = { panic: 'infected', tag: 'it', hide: 'seeker' }[this.mode]; if (!chaser || p.role !== chaser || q.role === chaser || (this.mode === 'hide' && this.hiding > 0)) return;
    const c = { x: q.pos.x, y: q.pos.y - 0.2, z: q.pos.z }, near = [p.L, p.R].some((h) => h && Math.hypot(h[0] - c.x, h[1] - c.y, h[2] - c.z) < TAG_REACH) || (p.bot && d3(p.pos, q.pos) < 1.5); if (!near || d3(p.pos, q.pos) > 3) return;
    this.emit('tag', { by: p.id, id: q.id }); if (!p.bot) this.pay(p, 8, 'Tag'); p.score++;
    if (this.mode === 'tag') { this.setRole(p, 'runner'); this.setRole(q, 'it'); p.immune = this.time + 2.5; q.immune = this.time + 1.2; } else { this.setRole(q, chaser); q.outAt = this.time - this.t0; q.immune = this.time + 1; if (q.bot) q.hop = null; } this.judge();
  }
  pay(p, n, why) { this.emit('seeds', { n, why }, p.id); }

  // ---------- rounds ----------
  begin() {
    this.phase = 'play'; this.t0 = this.time; this.timer = LEN[this.mode]; this.hiding = this.mode === 'hide' ? HIDE : 0; const all = this.rng.shuffle([...this.players.values()]), n = all.length; for (const p of all) { p.score = p.it = 0; p.outAt = null; p.done = 0; p.course = null; p.immune = this.time + 4; }
    const k = this.mode === 'panic' ? (n > 6 ? 2 : 1) : this.mode === 'tag' ? (n > 7 ? 2 : 1) : this.mode === 'hide' ? Math.max(1, Math.floor(n / 4)) : 0, hunt = { panic: 'infected', tag: 'it', hide: 'seeker' }[this.mode]; all.forEach((p, i) => { this.setRole(p, i < k ? hunt : this.mode === 'race' ? 'racer' : this.mode === 'hide' ? 'hider' : 'runner'); if (p.bot) p.hop = null; }); this.emit('begin', { mode: this.mode, t: this.timer, hiding: this.hiding }); if (this.mode === 'race') for (const p of all) { const s = this.map.nest.spawns[p.slot % 10]; this.emit('spawn', { x: s[0], y: s[1], z: s[2] }, p.id); }
  }
  judge() { if (this.phase !== 'play') return; const all = [...this.players.values()]; if (all.length < 1) return; if (this.mode === 'panic' && !all.some((p) => p.role === 'runner')) this.finish('Everybody has the itch'); else if (this.mode === 'hide' && !all.some((p) => p.role === 'hider')) this.finish('Everyone was found'); else if (this.mode === 'race' && all.filter((p) => !p.bot).every((p) => p.done)) this.finish('Race over'); }
  finish(why) {
    this.phase = 'free'; const all = [...this.players.values()], rank = this.mode === 'tag' ? all.sort((a, b) => a.it - b.it) : this.mode === 'race' ? all.sort((a, b) => (a.done || 1e9) - (b.done || 1e9)) : all.sort((a, b) => (b.outAt ?? 1e6) - (a.outAt ?? 1e6) || b.score - a.score); const row = (p) => (this.mode === 'tag' ? `${Math.round(p.it)} s holding it` : this.mode === 'race' ? (p.done ? `${p.done.toFixed(1)} s` : 'did not finish') : p.outAt == null ? 'never caught' : p.outAt === 0 || p.outAt < 0.5 ? `${p.score} caught` : `lasted ${Math.round(p.outAt)} s`);
    this.emit('results', { why, mode: this.mode, rank: rank.slice(0, 6).map((p) => ({ name: p.name, id: p.id, text: row(p) })) }); rank.forEach((p, i) => { if (!p.bot) this.pay(p, i === 0 ? 40 : 15, i === 0 ? 'Round won' : 'Round played'); }); for (const p of all) this.setRole(p, 'free');
  }

  tick(dt) {
    this.time += dt; const M = this.map;
    if (this.phase === 'ready') { this.timer -= dt; if (this.timer <= 0) this.begin(); }
    else if (this.phase === 'play') { this.timer -= dt; if (this.hiding > 0) { this.hiding -= dt; if (this.hiding <= 0) this.emit('seek', {}); } for (const p of this.players.values()) if (p.role === 'it') p.it += dt; if (this.timer <= 0) this.finish(this.mode === 'panic' ? 'Some of you stayed clean' : this.mode === 'hide' ? 'Time! Come out' : 'Time'); }
    for (const p of this.players.values()) if (p.bot) this.bot(p, dt);
    // Fruit
    this.fruit.forEach((t, i) => { if (t > 0) { this.fruit[i] = Math.max(0, t - dt); if (this.fruit[i] === 0) this.emit('ripe', { i }); return; } const f = M.fruits[i]; for (const p of this.players.values()) { if (d3(p.pos, f) > 1.15 && ![p.L, p.R].some((h) => h && Math.hypot(h[0] - f.x, h[1] - f.y, h[2] - f.z) < 0.42)) continue; this.fruit[i] = 25; this.emit('eat', { i, id: p.id, k: f.k }); p.power = f.k; break; } });
    // Pressure stones: both must have been stood on within ten seconds of each other
    if (M.plates && !this.doorOpen) { M.plates.forEach((q, i) => { const was = this.plates[i] > 0, on = [...this.players.values()].some((p) => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 1.5 && Math.abs(p.pos.y - q.y) < 1.6); this.plates[i] = on ? 75 : Math.max(0, this.plates[i] - dt); if (was !== this.plates[i] > 0) this.emit('plate', { i, on: this.plates[i] > 0 }); }); if (this.plates.every((t) => t > 0)) { this.doorOpen = true; this.emit('door', { id: 1 }); } }
    this.race();
  }

  /** Ring courses run in any mode; in Leap Race they decide the round. */
  race() {
    const C = this.map.courses[0]; if (!C) return; for (const p of this.players.values()) { const i = p.course ? p.course.i : 0, c = C.pts[i]; if (p.done && this.phase === 'play') continue; if (d3(p.pos, c) > 1.75) { if (p.course && i && !p.bot && d3(p.pos, C.pts[0]) < 1.7 && i > 1) p.course = null; continue; }
      if (i === 0) { p.course = { i: 1, t: this.time }; this.emit('ring', { i: 0, n: C.pts.length }, p.id); continue; } p.course.i++; this.emit('ring', { i, n: C.pts.length, t: this.time - p.course.t }, p.id);
      if (p.course.i >= C.pts.length) { const t = this.time - p.course.t, key = this.mapId, first = !this.best[key] || t < this.best[key].t; if (first) this.best[key] = { t: Math.round(t * 10) / 10, name: p.name }; this.emit('finish', { id: p.id, name: p.name, t, best: this.best, record: first }); if (!p.bot) this.pay(p, 30, C.name); p.course = null; if (this.phase === 'play' && this.mode === 'race') { p.done = Math.max(0.1, t); this.judge(); } } }
  }

  // ---------- bots ----------
  placeBot(b) { this.routes ||= buildRoutes(this.map); const g = this.routes; b.at = g.start; b.hop = null; b.wait = this.rng.range(0.3, 2); const o = g.L[g.start]; if (o.length) b.at = this.rng.pick(o); Object.assign(b.pos, g.P[b.at]); b.yaw = this.rng.range(0, 6); }
  pickHop(b) {
    const g = this.routes, r = this.rng, here = g.P[b.at], opts = g.L[b.at]; if (!opts.length) { this.placeBot(b); return null; } const others = [...this.players.values()].filter((p) => p !== b), role = b.role, near = (l) => l.reduce((a, p) => (!a || d3(p.pos, here) < d3(a.pos, here) ? p : a), null), node = (p) => { let k = b.at, bd = 1e9; for (const i of g.good) { const d = d3(g.P[i], p); if (d < bd) { bd = d; k = i; } } return k; };
    if (this.phase === 'play') {
      if (role === 'infected' || role === 'it' || role === 'seeker') { if (role === 'seeker' && this.hiding > 0) return null; let prey = others.filter((p) => p.role !== role && this.time > p.immune); if (role === 'seeker') prey = prey.filter((p) => d3(p.pos, here) < 13 && this.map.tri.clear(here, p.pos)); const q = near(prey); if (q) return nextHop(g, b.at, node(q.pos), r.int(0, 5)); }
      else if (role === 'runner' || role === 'hider') { const bad = { panic: 'infected', tag: 'it', hide: 'seeker' }[this.mode], q = near(others.filter((p) => p.role === bad)); if (role === 'hider' && this.hiding <= 0 && (!q || d3(q.pos, here) > 6.5)) return null; if (q && d3(q.pos, here) < 26) return opts.reduce((a, i) => { const s = d3(g.P[i], q.pos) + r.range(0, 4); return s > a[1] ? [i, s] : a; }, [opts[0], -1])[0]; }
      else if (role === 'racer') { const c = this.map.courses[0].pts[b.course ? b.course.i : 0]; const t = node(c); if (t !== b.at && !r.chance(0.12)) return nextHop(g, b.at, t); }
    }
    if (b.goal === undefined || b.goal === b.at || r.chance(0.04)) b.goal = r.pick(g.good); return r.chance(0.2) ? r.pick(opts) : nextHop(g, b.at, b.goal, r.int(0, 5));
  }
  bot(b, dt) {
    if (!this.routes) this.placeBot(b); const g = this.routes; b.clock = (b.clock || 0) + dt; b.wait -= dt;
    if (!b.hop && b.wait <= 0) { const to = this.pickHop(b); if (to === null || to === b.at) b.wait = 0.4; else { const a = g.P[b.at], c = g.P[to], L = Math.hypot(c.x - a.x, c.z - a.z) + Math.abs(c.y - a.y) * 0.8; b.hop = { a, c, to, t: 0, T: 0.32 + L / (this.phase === 'play' ? 5.4 : 4.2), up: arcUp(a, c) }; b.dir = Math.atan2(-(c.x - a.x), -(c.z - a.z)); } }
    if (b.dir !== undefined) b.yaw += Math.atan2(Math.sin(b.dir - b.yaw), Math.cos(b.dir - b.yaw)) * Math.min(1, dt * 9);
    let crouch = 0, k = 0; if (b.hop) { b.hop.t += dt; k = Math.min(1, b.hop.t / b.hop.T); const e = k < 0.12 ? 0 : (k - 0.12) / 0.88; crouch = k < 0.12 ? Math.sin((k / 0.12) * Math.PI) * 0.12 : 0; Object.assign(b.pos, arc(b.hop.a, b.hop.c, e, b.hop.up)); if (k >= 1) { b.at = b.hop.to; b.hop = null; b.wait = this.phase === 'play' ? this.rng.range(0.03, 0.4) : this.rng.range(0.1, 2.2); } }
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), sw = Math.sin(b.clock * 2.1) * 0.05, fly = b.hop && k > 0.12, reach = fly ? Math.sin(((k - 0.12) / 0.88) * Math.PI) : 0, H = (e) => { const lx = e * (0.26 + reach * 0.2), ly = -0.38 + reach * 0.5 - (fly && k > 0.8 ? 0.25 : 0) + sw * e, lz = -0.14 - (fly ? 0.42 * k : 0); return [b.pos.x + lx * c + lz * s, b.pos.y + ly, b.pos.z - lx * s + lz * c, 0, Math.sin(b.yaw / 2), 0, Math.cos(b.yaw / 2)]; };
    b.L = H(-1); b.R = H(1); b.pose = { h: [b.pos.x, b.pos.y - crouch + sw * 0.4, b.pos.z], q: [0, Math.sin(b.yaw / 2), 0, Math.cos(b.yaw / 2)], L: b.L, R: b.R, e: fly ? 'joy' : this.phase === 'play' && b.role === 'runner' ? 'worry' : '' };
    if (this.phase === 'play' && ['infected', 'it', 'seeker'].includes(b.role)) for (const q of this.players.values()) if (q !== b && q.role !== b.role && d3(q.pos, b.pos) < 1.4) { this.tryTag(b, q); if (b.role === 'runner') break; }
  }

  snapshot() { const r = (a) => a?.map((v) => Math.round(v * 1000) / 1000); return { T: Math.round(this.time * 1000), ph: this.phase, tm: Math.round(this.timer), hd: this.hiding > 0 ? Math.ceil(this.hiding) : 0, p: [...this.players.values()].map((p) => ({ id: p.id, o: p.pose ? { h: r(p.pose.h), q: r(p.pose.q), L: r(p.pose.L), R: r(p.pose.R), e: p.pose.e, g: p.pose.g, v: p.pose.v } : null })) }; }
}
