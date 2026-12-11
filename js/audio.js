// Effetti sonori sintetizzati con WebAudio (nessun file audio necessario)
const SFX = (() => {
  let ctx = null, master = null, crowdGain = null, crowdSrc = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }

  function noiseBuffer(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function whistle(long = false) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const dur = long ? 0.9 : 0.35;
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2750;
    lfo.frequency.value = 38; lfoG.gain.value = 140;
    lfo.connect(lfoG); lfoG.connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.setValueAtTime(0.18, t + dur - 0.05);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
  }

  function kick(power = 0.5) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180 + power * 80, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.12);
    g.gain.setValueAtTime(0.35 + power * 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.15);
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(0.05);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(f); f.connect(ng); ng.connect(master); n.start(t);
  }

  function cheer(dur = 2.5) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(dur);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.25);
    g.gain.linearRampToValueAtTime(0.25, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t);
  }

  function click() {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.05);
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.09);
  }

  function crowd(on) {
    if (!ensure()) return;
    if (on && !crowdSrc && !muted) {
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = noiseBuffer(3);
      crowdSrc.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.5;
      crowdGain = ctx.createGain(); crowdGain.gain.value = 0.035;
      crowdSrc.connect(f); f.connect(crowdGain); crowdGain.connect(master);
      crowdSrc.start();
    } else if (!on && crowdSrc) {
      try { crowdSrc.stop(); } catch (e) {}
      crowdSrc = null;
    }
  }

  function resume() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }

  function setMuted(m) { muted = m; if (m) crowd(false); }
  function isMuted() { return muted; }

  return { whistle, kick, cheer, click, crowd, resume, setMuted, isMuted };
})();
