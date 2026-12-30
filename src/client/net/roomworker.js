/** Runs a Room off the main thread: no hitches for the host, and no slow timers when the tab is hidden. */
import { Room } from '../../shared/room.js';
import { getMap } from '../../shared/maps/index.js';
getMap.keep = 4; let room = null, last = 0;
onmessage = ({ data: m }) => {
  if (m.open) { room = new Room((to, e, d) => postMessage({ to, e, d }), m.open); last = performance.now(); setInterval(() => { const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now; room.tick(dt); for (const q of room.snapshots()) postMessage(q); }, 1000 / m.open.hz); }
  else if (m.join) { const why = room.join(m.id, m.join); if (why) postMessage({ to: m.id, e: 'refused', d: { why } }); } else if (m.leave) room.leave(m.id); else if (m.msg) room.input(m.id, m.msg);
};
