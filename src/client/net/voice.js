/** Proximity voice: peer-to-peer WebRTC audio, signalled through the game server and heard from the speaker's mouth. */
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];

export class Voice {
  constructor(audio, send) { this.audio = audio; this.send = send; this.peers = new Map(); this.stream = null; this.level = 0; this.muted = false; }
  async enable() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone needs a secure (https) page.');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const c = this.audio.ctx, a = (this.an = c.createAnalyser()); a.fftSize = 512; c.createMediaStreamSource(this.stream).connect(a); this.data = new Float32Array(a.fftSize);
    for (const p of this.peers.values()) this.attach(p); this.ready = true;
  }
  mute(m) { this.muted = m; for (const t of this.stream?.getAudioTracks() || []) t.enabled = !m; }
  attach(p) { if (this.stream && !p.sent) { p.sent = true; const tr = p.pc.getTransceivers()[0]; const t = this.stream.getAudioTracks()[0]; if (tr) { tr.direction = 'sendrecv'; tr.sender.replaceTrack(t); if (p.lead) this.offer(p); } } }
  /** The lower id always makes the offers, so both sides never collide. */
  join(id, me, mouth) {
    if (this.peers.has(id) || !window.RTCPeerConnection) return; const pc = new RTCPeerConnection({ iceServers: ICE }), p = { id, pc, lead: me < id, mouth, queue: [] }; this.peers.set(id, p);
    pc.onicecandidate = (e) => { if (e.candidate) this.send({ t: 'sig', to: id, d: { ice: e.candidate.toJSON() } }); };
    pc.ontrack = (e) => { const s = e.streams[0] || new MediaStream([e.track]); p.el = new Audio(); p.el.srcObject = s; p.el.muted = true; p.el.play().catch(() => {}); if (!this.audio.ctx) return; const v = this.audio.chain(mouth, 1.6, 1.2, 1.5, 0.8); v.follow = true; this.audio.ctx.createMediaStreamSource(s).connect(v.f); this.audio.voices.add(v); p.v = v; p.heard = true; };
    if (p.lead) { pc.addTransceiver('audio', { direction: 'sendrecv' }); if (this.stream) { p.sent = true; pc.getTransceivers()[0].sender.replaceTrack(this.stream.getAudioTracks()[0]); } this.offer(p); }
  }
  async offer(p) { try { await p.pc.setLocalDescription(await p.pc.createOffer()); this.send({ t: 'sig', to: p.id, d: { sdp: p.pc.localDescription.toJSON() } }); } catch (e) { console.warn('voice', e); } }
  async signal(from, d) {
    const p = this.peers.get(from); if (!p) return;
    try {
      if (d.sdp) { await p.pc.setRemoteDescription(d.sdp); for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c); if (d.sdp.type === 'offer') { const tr = p.pc.getTransceivers()[0]; if (tr) { tr.direction = 'sendrecv'; if (this.stream) { p.sent = true; await tr.sender.replaceTrack(this.stream.getAudioTracks()[0]); } } await p.pc.setLocalDescription(await p.pc.createAnswer()); this.send({ t: 'sig', to: from, d: { sdp: p.pc.localDescription.toJSON() } }); } }
      else if (d.ice) { p.pc.remoteDescription ? await p.pc.addIceCandidate(d.ice) : p.queue.push(d.ice); }
    } catch (e) { console.warn('voice', e); }
  }
  leave(id) { const p = this.peers.get(id); if (!p) return; p.pc.close(); if (p.v) { this.audio.voices.delete(p.v); p.v.p.disconnect(); } this.peers.delete(id); }
  /** How loudly you are talking, 0..1. Drives your mouth. */
  measure() { if (!this.an || this.muted) return 0; this.an.getFloatTimeDomainData(this.data); let s = 0; for (const v of this.data) s += v * v; this.level += (Math.min(1, Math.sqrt(s / this.data.length) * 7) - this.level) * 0.3; return this.level; }
}
