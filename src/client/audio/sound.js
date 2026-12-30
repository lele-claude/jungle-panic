/**
 * Playing sound without ever starving the audio thread, which is what makes sound crackle and cut out
 * on headsets and phones:
 *   - sounds are made in a worker, not on the game's thread
 *   - one reverb runs at a time, short enough for a headset
 *   - at most a couple of dozen sounds at once; the quietest is faded out, never chopped
 *   - full 3D (HRTF) panning is kept for the few sounds that need it, the rest use cheap panning
 *   - music is booked ahead on the audio clock, so a slow frame or a loading map cannot make it stumble
 */
import SynthWorker from './synthworker.js?worker&inline';
import { SR, SYNTH, LOOPS } from './synth.js';

const SPACES = { jungle: [0.8, 4200, 0.12], swamp: [0.9, 3200, 0.14], cave: [2.2, 3000, 0.62], temple: [1.3, 3400, 0.24] };
const FIRST = Object.keys(SYNTH).filter((k) => !LOOPS.has(k)).at(-1); // when this one arrives, every short sound is here
const MAX = 22, MAX_HRTF = 5, AHEAD = 0.35;

export class Sound {
  constructor() { this.buf = {}; this.voices = new Set(); this.l = { x: 0, y: 0, z: 0 }; this.volume = 0.9; this.music = true; this.ready = false; this.map = null; this.lite = false; this.beds = []; this.recent = new Map(); }

  /** Call from a tap, click or VR session start. Resolves once the short sounds exist. */
  start() {
    if (this.starting) { this.wake(); return this.starting; } const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })); c.resume?.();
    this.out = c.createGain(); this.out.gain.value = this.volume * 0.8; const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.14; this.out.connect(lim).connect(c.destination); // catches peaks only: it must not duck the jungle every time something lands
    this.send = c.createGain(); this.songs = c.createGain(); this.songs.gain.value = 1; this.songs.connect(this.out);
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => this.wake(), { passive: true }); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    return (this.starting = new Promise((res) => { const w = new SynthWorker(), t = setTimeout(res, 6000); w.onmessage = ({ data: m }) => { if (m.done) { w.terminate(); return; } const b = c.createBuffer(1, m.d.length, SR); b.copyToChannel(m.d, 0); this.buf[m.k] = b; if (!this.ready && m.k === FIRST) { this.ready = true; if (this.map) this.enter(this.map); clearTimeout(t); res(); } if (m.k === 'wind') this.wind = this.flat('wind', 0, true); this.wanted?.get(m.k)?.(); }; w.onerror = () => { clearTimeout(t); res(); }; }));
  }
  /** Phones and headsets suspend audio when they feel like it. */
  wake() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {}); }
  setVolume(v) { this.volume = v; this.out?.gain.setTargetAtTime(v * 0.8, this.ctx.currentTime, 0.03); }

  /** Cross-fade to a new map's ambience and reverb. Beds still being made join in when they arrive. */
  enter(map) {
    this.map = map; if (!this.ready) return; for (const v of this.beds) this.fade(v, 0.8); this.beds = []; this.wanted = new Map(); const bed = (k, f) => { if (this.buf[k]) f(); else this.wanted.set(k, () => { if (this.map === map) f(); }); };
    bed(map.amb, () => { const v = this.flat(map.amb, 0, true); v.g.gain.linearRampToValueAtTime(0.34, this.ctx.currentTime + 1.5); this.beds.push(v); }); const L = {}; for (const e of map.kit.sounds) (L[e.k] ||= []).push(e); for (const k in L) bed(k, () => { for (const e of L[k]) { const v = this.play(k, e, { falls: 1.2, stream: 0.5, bubble: 0.5, fire: 0.6, frogs: 0.5, drips: 0.6 }[k] || 0.5, { loop: true, ref: k === 'falls' ? 5 : 3, roll: 1.4, bed: true }); if (v) this.beds.push(v); } }); this.space(map.amb);
  }
  space(k) {
    if (this.kind === k) return; this.kind = k; const c = this.ctx, T = c.currentTime, old = this.verb; if (old) { old.G.gain.setTargetAtTime(0, T, 0.15); setTimeout(() => { try { this.send.disconnect(old.v); } catch { /* gone */ } old.v.disconnect(); old.G.disconnect(); }, 1200); }
    const [len, damp, g] = SPACES[k], sec = this.lite ? Math.min(len, 1.1) : len, n = Math.floor(sec * c.sampleRate), b = c.createBuffer(this.lite ? 1 : 2, n, c.sampleRate); for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch), a = 1 - Math.exp((-6.283 * damp) / c.sampleRate); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * a; d[i] = y * Math.exp((-6.5 * i) / n); } } const v = c.createConvolver(), G = c.createGain(); v.buffer = b; G.gain.value = 0; G.gain.setTargetAtTime(g, T, 0.3); this.send.connect(v).connect(G).connect(this.out); this.verb = { v, G };
  }

  /** Not positioned: menus, music, your own rewards. */
  flat(k, gain = 1, loop = false, rate = 1, delay = 0, out = this.out) { if (!this.ctx || !this.buf[k]) return null; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf[k]; s.loop = loop; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(out); s.start(this.ctx.currentTime + delay); s.onended = () => g.disconnect(); return { s, g }; }
  play(k, at, gain = 1, { loop = false, rate = 1, ref = 1.3, roll = 1.2, wet = 1, follow = false, delay = 0, bed = false } = {}) {
    if (!this.ready || !this.buf[k]) return null; const l = this.l, d = Math.hypot(at.x - l.x, at.y - l.y, at.z - l.z), loud = (gain * ref) / (ref + roll * Math.max(0, d - ref)), now = this.ctx.currentTime;
    if (!loop) { if (d > 45 || loud < 0.012) return null; const q = this.recent.get(k); if (q !== undefined && now + delay - q < 0.035) return null; this.recent.set(k, now + delay); if (this.voices.size >= MAX) { let low = null; for (const v of this.voices) if (!v.bed && !v.dying && (!low || v.loud < low.loud)) low = v; if (!low || low.loud >= loud) return null; this.fade(low, 0.05); } }
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[k]; s.loop = loop; s.playbackRate.value = rate; const v = this.chain(at, gain, ref, roll, wet, !loop && d > 0.8 && d < 14 && loud > 0.12); Object.assign(v, { s, follow, loud, bed }); s.connect(v.f); s.start(now + delay); this.voices.add(v); s.onended = () => { this.voices.delete(v); if (v.hrtf) this.hr--; v.p.disconnect(); v.w.disconnect(); }; return v;
  }
  /** Let something go quietly. */
  fade(v, sec) { if (!v || v.dying) return; v.dying = true; const T = this.ctx.currentTime; v.g.gain.cancelScheduledValues(T); v.g.gain.setValueAtTime(v.g.gain.value, T); v.g.gain.linearRampToValueAtTime(0, T + sec); try { v.s?.stop(T + sec + 0.02); } catch { /* already ended */ } }
  /** Filter, gain, panner and reverb send. People's voices come through here too, always in full 3D. */
  chain(at, gain, ref, roll, wet, rich = true) { const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = c.createPanner(), w = c.createGain(), hrtf = rich && !this.lite && (this.hr || 0) < MAX_HRTF; if (hrtf) this.hr = (this.hr || 0) + 1; f.type = 'lowpass'; g.gain.value = gain; p.panningModel = hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; w.gain.value = wet * 0.7; f.connect(g).connect(p).connect(this.out); p.connect(w).connect(this.send); const v = { f, g, p, w, at, hrtf }; this.place(v); f.frequency.value = this.muffle(at); return v; }
  place(v) { const p = v.p, a = v.at; if (p.positionX) { p.positionX.value = a.x; p.positionY.value = a.y; p.positionZ.value = a.z; } else p.setPosition(a.x, a.y, a.z); }
  /** Behind something: softer, never silent, and only what is close enough to be worth asking about. */
  muffle(a) { const l = this.l, d = Math.hypot(a.x - l.x, a.y - l.y, a.z - l.z); if (d < 1.6 || !this.map) return 16000; if (d > 25) return 5200; const e = Math.max(0, 1 - 0.9 / d); return this.map.tri.ray(l.x, l.y, l.z, l.x + (a.x - l.x) * e, l.y + (a.y - l.y) * e, l.z + (a.z - l.z) * e) === Infinity ? 16000 : 3200; }

  /** Generative kalimba. Notes are booked `AHEAD` seconds early; hold(s) books further, before a map loads. */
  tune(heat, ahead = AHEAD) {
    if (!this.music || !this.ready) return; const T = this.ctx.currentTime; if (!this.next || this.next < T - 0.5) this.next = T + 0.1;
    while (this.next < T + ahead) { const at = Math.max(0, this.next - T), hot = heat > 0.5, n = (this.n = (this.n || 0) + 1), bar = Math.floor(n / 16) % 4, root = { jungle: 0, swamp: -4, cave: -7, temple: 3 }[this.map?.amb] ?? 0, R = (s) => 2 ** ((root + s) / 12), sc = hot ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14], v = 0.05 + heat * 0.04, go = (k, g, r = 1) => this.flat(k, g, false, r, at, this.songs);
      if (n % 8 === 0) go('kalimba', v * 1.7, R([0, -3, 5, -5][bar]) * 0.5); if (Math.random() < (n % 2 ? 0.28 : 0.6)) { this.note = Math.max(0, Math.min(6, (this.note ?? 3) + Math.round((Math.random() - 0.5) * 3.4))); go('kalimba', v * (0.7 + Math.random() * 0.6), R(sc[this.note])); } if (hot) { if (n % 4 === 0) go('drum', 0.09, n % 16 === 0 ? 0.8 : 1.1); go('shaker', n % 2 ? 0.012 : 0.024); } this.next += hot ? 0.155 : 0.27; }
  }
  hold(sec) { this.tune(0, sec); }

  update(dt, pos, fwd, up, speed) {
    if (!this.ready) return; this.l = { x: pos.x, y: pos.y, z: pos.z }; const L = this.ctx.listener, T = this.ctx.currentTime; if (L.positionX) { const E = T + 0.02, S = (p, v) => { p.linearRampToValueAtTime ? p.linearRampToValueAtTime(v, E) : (p.value = v); }; S(L.positionX, pos.x); S(L.positionY, pos.y); S(L.positionZ, pos.z); S(L.forwardX, fwd.x); S(L.forwardY, fwd.y); S(L.forwardZ, fwd.z); S(L.upX, up.x); S(L.upY, up.y); S(L.upZ, up.z); } else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
    this.tick = (this.tick || 0) + dt; if (this.tick < 0.12) { for (const v of this.voices) if (v.follow) this.place(v); return; } this.tick = 0; if (this.ctx.state !== 'running') this.wake(); this.wind?.g.gain.setTargetAtTime(Math.min(0.5, Math.max(0, speed - 3) * 0.055), T, 0.1);
    let n = 0; for (const v of this.voices) { if (v.follow) this.place(v); if (v.bed || v.follow || n++ < 6) v.f.frequency.setTargetAtTime(this.muffle(v.at), T, 0.12); }
  }
}
