import { Game } from './game.js';
import { XRInput } from './player/xr.js';
const $ = (i) => document.getElementById(i), PREVIEW = import.meta.env.MODE === 'single', SOLO = PREVIEW, game = new Game($('view')); if (import.meta.env.DEV) window.game = game; if (new URLSearchParams(location.search).has("debug") || import.meta.env.DEV) window.__g = game; let vr = false, playing = false;
async function boot() {
  game.resize(); addEventListener('resize', () => { if (!game.r.xr.isPresenting) game.resize(); }); if (game.save.fresh && (/OculusBrowser|Quest|Pico/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches)) game.set.quality = 'low';
  try { await document.fonts?.load('700 40px Fredoka').catch(() => {}); await game.load((t, f) => { $('stage').textContent = t; $('fill').style.width = `${f * 100}%`; }); } catch (e) { console.error(e); $('stage').textContent = 'This browser could not start the 3D view. It needs WebGL 2.'; return; }
  $('name').value = game.save.d.name; vr = !PREVIEW && (await XRInput.supported()); $('devvr').disabled = !vr; if (vr) $('devvr').checked = true; if (PREVIEW) $('where').hidden = true; if (SOLO) { $('multi').hidden = $('quick').hidden = true; $('solo').className = 'go'; $('solo').textContent = 'Play'; $('note').style.color = '#5b3418'; $('note').textContent = 'Solo with bots here. Online rooms and headset play are on the website.'; }
  $('loading').hidden = true; $('play').hidden = false; game.r.setAnimationLoop((t, f) => game.frame(f));
}
async function go(mode) {
  if (playing) return; const code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (mode === 'join' && code.length < 3) { $('note').textContent = 'Make up a code with 3 to 10 letters or numbers.'; $('code').focus(); return; } playing = true; const B = $('play').querySelectorAll('button'); for (const b of B) b.disabled = true; $('note').textContent = mode === 'solo' ? '' : 'Finding the room';
  try { await game.begin({ name: $('name').value.trim() || 'Pip', mode, code: mode === 'join' ? code : '', vr: vr && $('devvr').checked }); $('menu').hidden = true; screen(!game.vr); } catch (e) { console.warn(e); $('note').textContent = e.message || 'Could not start.'; playing = false; for (const b of B) b.disabled = false; }
}
const screen = (on) => { $('dot').hidden = !on; if (game.arms.touch) $('touch').classList.toggle('on', on); }; game.onExit = () => screen(true);
$('play').onsubmit = (e) => { e.preventDefault(); go(SOLO ? 'solo' : 'quick'); }; $('join').onclick = () => go('join'); $('solo').onclick = () => go('solo'); $('code').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go('join'); } };
document.addEventListener('pointerlockchange', () => { if (playing && !game.vr && !game.arms.touch && !game.arms.free && !game.arms.cursor) $('pause').hidden = document.pointerLockElement === $('view'); }); $('resume').onclick = () => { $('pause').hidden = true; game.arms.lock(); }; $('quit').onclick = () => game.leave(); addEventListener('pagehide', () => game.net?.close()); // lets the others take the room over at once
 boot();
