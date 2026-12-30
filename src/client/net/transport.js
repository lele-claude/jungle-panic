/**
 * Two ways to run a round behind one interface:
 *   Local  - the simulation runs right here (solo).
 *   Remote - the simulation runs on the server (up to ten players).
 * Both call onEvent(type, data) and onSnap(snapshot).
 */
import { Sim } from '../../shared/sim.js';

const HZ = 20;
export class Local {
  constructor(name, look) { this.id = 'me'; this.name = name; this.look = look; }
  async connect() { this.sim = new Sim((t, d, to) => { if (!to || to === this.id) this.onEvent(t, structuredClone(d)); }, { bots: 4 }); this.sim.add(this.id, this.name, this.look); this.acc = 0; this.onEvent('welcome', { id: this.id, room: null, ...this.sim.info() }); }
  send(m) { this.sim.input(this.id, m); }
  update(dt) { this.acc = Math.min(0.25, this.acc + dt); while (this.acc >= 1 / HZ) { this.acc -= 1 / HZ; this.sim.tick(1 / HZ); this.onSnap(this.sim.snapshot()); } }
  close() {}
}

export class Remote {
  constructor(name, look, { room, quick } = {}) { this.name = name; this.look = look; this.room = room; this.quick = quick; this.id = null; }
  connect() {
    return new Promise((res, rej) => {
      const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; let done = false;
      try { this.ws = new WebSocket(url); } catch (e) { rej(new Error('No game server at this address.')); return; }
      const t = setTimeout(() => { if (!done) { this.ws.close(); rej(new Error('The game server did not answer.')); } }, 7000);
      this.ws.onopen = () => this.ws.send(JSON.stringify({ t: 'hello', name: this.name, look: this.look, room: this.room, quick: this.quick }));
      this.ws.onerror = () => { if (!done) { clearTimeout(t); rej(new Error('No game server at this address. Run "npm start" and open the page it serves.')); } };
      this.ws.onclose = () => { if (done) this.onEvent('disconnected', {}); };
      this.ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.e === 'refused') { done = false; clearTimeout(t); rej(new Error(m.d.why)); this.ws.close(); return; }
        if (m.e === 'welcome') { this.id = m.d.id; this.room = m.d.room; done = true; clearTimeout(t); this.onEvent('welcome', m.d); res(); return; }
        m.s ? this.onSnap(m.s) : this.onEvent(m.e, m.d);
      };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  update() {}
  close() { this.ws?.close(); }
}
