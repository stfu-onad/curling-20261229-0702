// Synthesised rink sounds with WebAudio: stone rumble, granite clack,
// brush swish and a soft chime for a scored end. No audio files.
let ctx = null, master = null, rumble = null, brush = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function noiseBuffer() {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
  return buf;
}
function loopNoise(freq, type) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(master); src.start();
  return { src, f, g };
}
// Call every frame with the delivered stone's speed and sweeping state.
export function updateSlide(speed, sweeping) {
  if (!ctx) return;
  if (!rumble) { rumble = loopNoise(220, 'lowpass'); brush = loopNoise(2600, 'bandpass'); }
  const t = ctx.currentTime;
  rumble.g.gain.setTargetAtTime(Math.min(0.34, speed * 0.055), t, 0.08);
  rumble.f.frequency.setTargetAtTime(140 + speed * 45, t, 0.1);
  brush.g.gain.setTargetAtTime(sweeping && speed > 0.4 ? 0.11 : 0, t, 0.05);
}
export function clack(force) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(1150 + Math.min(900, force * 260), t);
  o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.5, 0.12 + force * 0.16), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.16);
}
export function chime(good) {
  if (!ctx) return;
  const notes = good ? [659, 880, 1318] : [392, 330, 262];
  notes.forEach((fq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.6);
  });
}
export function click() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 840;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
}
