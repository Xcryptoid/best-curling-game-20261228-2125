// Synthesised WebAudio sounds — no audio files. A low ice rumble while a
// stone slides, granite clacks on contact, a brush swish while sweeping,
// and small chimes for scoring. Everything is created lazily on the first
// user gesture, so the title screen is silent until the player clicks.

let ctx = null;
let master = null;
let rumble = null;   // {src, gain, filter}
let swish = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return true;
}

function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Pinkish noise: white noise through a one-pole lowpass sounds like ice.
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  return buf;
}

function startLoop(filterType, freq, q) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return { src, gain, filter };
}

export const audio = {
  unlock() { ensure(); },

  // Called every frame during a slide with the stone's speed (0 = silent).
  setSlide(speed, sweeping) {
    if (!ctx) return;
    if (!rumble) rumble = startLoop('lowpass', 320, 0.6);
    if (!swish) swish = startLoop('bandpass', 2400, 0.8);
    const t = ctx.currentTime;
    const rumbleGain = Math.min(0.34, speed / 900);
    rumble.gain.gain.setTargetAtTime(rumbleGain, t, 0.08);
    rumble.filter.frequency.setTargetAtTime(220 + speed * 1.1, t, 0.1);
    swish.gain.gain.setTargetAtTime(sweeping ? 0.16 : 0, t, 0.05);
  },

  clack(impact) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const vol = Math.min(0.5, 0.08 + impact / 320);
    // Granite knock: short filtered noise burst + a woody sine thock.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(bp).connect(g).connect(master);
    src.start(t); src.stop(t + 0.13);
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * 0.7, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(og).connect(master);
    osc.start(t); osc.stop(t + 0.11);
  },

  release() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + 0.17);
  },

  chime(good) {
    if (!ensure()) return;
    const notes = good ? [659, 880, 1318] : [392, 330, 262];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(master);
      osc.start(t); osc.stop(t + 0.6);
    });
  },

  ui() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = 740;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + 0.1);
  },
};
