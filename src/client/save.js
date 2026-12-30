/** Seeds, wardrobe and discoveries, kept in this browser. */
import { DEFAULT_LOOK, cleanLook, find } from '../shared/items.js';
const KEY = 'jungle-panic.v1', base = () => ({ name: '', look: { ...DEFAULT_LOOK }, seeds: 30, owned: [], bugs: {}, secrets: [], set: { turn: 'snap', vignette: true, quality: 'medium', volume: 0.9, music: true, arms: 1.05 } });
export class Save {
  constructor() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ } const b = base(); this.d = { ...b, ...d, set: { ...b.set, ...d.set }, look: cleanLook(d.look || b.look) }; for (const k in this.d.look) if (!this.has(k, this.d.look[k])) this.d.look[k] = DEFAULT_LOOK[k]; this.fresh = !d.set; }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* private mode */ } }
  has(slot, id) { return !find(slot, id).price || this.d.owned.includes(`${slot}.${id}`); }
  /** Returns 'on', 'bought' or 'poor'. */
  wear(slot, id) { const it = find(slot, id); let r = 'on'; if (!this.has(slot, id)) { if (this.d.seeds < it.price) return 'poor'; this.d.seeds -= it.price; this.d.owned.push(`${slot}.${id}`); r = 'bought'; } this.d.look = { ...this.d.look, [slot]: id }; this.write(); return r; }
  earn(n) { this.d.seeds += n; this.write(); }
  bug(map, i) { const l = (this.d.bugs[map] ||= []); if (l.includes(i)) return false; l.push(i); this.earn(5); return true; }
  secret(n) { if (this.d.secrets.includes(n)) return false; this.d.secrets.push(n); this.earn(50); return true; }
}
