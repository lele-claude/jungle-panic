/** Reads a WebXR frame into plain numbers: head, two hands, buttons. */
import * as THREE from 'three';
const Y = new THREE.Vector3(0, 1, 0);

export class XRInput {
  constructor(renderer) { this.r = renderer; this.yaw = 0; this.head = { p: new THREE.Vector3(0, 1.6, 0), q: new THREE.Quaternion() }; this.hands = [0, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), grip: 0, trigger: 0, on: false, src: null })); this.edge = {}; this.was = {}; this.turned = false; }
  static async supported() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }
  async enter(lowSpec) {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['high-refresh-rate', 'bounded-floor'] });
    this.r.xr.setFramebufferScaleFactor(lowSpec ? 0.9 : 1.1); await this.r.xr.setSession(s); this.session = s;
    try { if (s.supportedFrameRates && s.updateTargetFrameRate) await s.updateTargetFrameRate(lowSpec ? 72 : Math.max(...s.supportedFrameRates.filter((f) => f <= 90))); } catch { /* fixed-rate headset */ }
    return s;
  }
  /** Offsets come back already rotated by the snap-turn yaw. */
  read(frame, { snap = true, dt }) {
    const ref = this.r.xr.getReferenceSpace(), vp = ref && frame.getViewerPose(ref); if (!vp) return null; const raw = vp.transform.position, headRaw = new THREE.Vector3(raw.x, raw.y, raw.z);
    let sx = 0; this.edge = {}; const press = (k, v) => { if (v && !this.was[k]) this.edge[k] = true; this.was[k] = v; };
    for (const h of this.hands) h.on = false;
    for (const src of this.r.xr.getSession().inputSources) {
      if (!src.gripSpace || (src.handedness !== 'left' && src.handedness !== 'right')) continue; const i = src.handedness === 'left' ? 0 : 1, h = this.hands[i], g = frame.getPose(src.gripSpace, ref), t = frame.getPose(src.targetRaySpace, ref); if (!g) continue;
      const o = (t || g).transform.orientation, q = g.transform.position; h.on = true; h.p.set(q.x, q.y, q.z); h.q.set(o.x, o.y, o.z, o.w); h.src = src;
      const b = src.gamepad?.buttons || [], ax = src.gamepad?.axes || []; h.trigger = b[0]?.value || 0; h.grip = b[1]?.value || 0; press('grip' + i, h.grip > 0.55); press('trig' + i, h.trigger > 0.6); press('a' + i, b[4]?.pressed); press('b' + i, b[5]?.pressed); if (i === 1) sx = ax[2] || 0;
    }
    if (snap) { if (Math.abs(sx) > 0.65 && !this.turned) { this.turn(-Math.sign(sx) * Math.PI / 6, headRaw); this.turned = true; } if (Math.abs(sx) < 0.35) this.turned = false; } else if (Math.abs(sx) > 0.15) this.turn(-sx * 2.2 * dt, headRaw);
    this.head.q.set(vp.transform.orientation.x, vp.transform.orientation.y, vp.transform.orientation.z, vp.transform.orientation.w); this.head.p.copy(headRaw).applyAxisAngle(Y, this.yaw);
    return { head: this.head, hands: this.hands };
  }
  /** Turn about the head, not the play-space origin. onShift moves the rig to compensate. */
  turn(a, headRaw) { const before = headRaw.clone().applyAxisAngle(Y, this.yaw); this.yaw += a; const after = headRaw.clone().applyAxisAngle(Y, this.yaw); this.onShift?.(before.sub(after)); }
  buzz(i, power, ms) { const a = this.hands[i].src?.gamepad?.hapticActuators?.[0]; try { a?.pulse?.(Math.min(1, power), ms); } catch { /* no haptics */ } }
}
