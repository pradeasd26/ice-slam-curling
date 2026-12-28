// All sound is synthesised at run time with WebAudio: no audio files, works offline.
let actx = null;
let muted = false;

export function initAudio() {
  try { muted = localStorage.getItem('iceSlamMuted') === '1'; } catch (e) { muted = false; }
}
export function isMuted() { return muted; }
export function setMuted(value) {
  muted = !!value;
  try { localStorage.setItem('iceSlamMuted', muted ? '1' : '0'); } catch (e) {}
}

function audioCtx() {
  if (muted) return null;
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  }
  if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
  return actx;
}
export function unlockAudio() { audioCtx(); }

function beep(freq, dur, type, vol, when, slideTo) {
  const a = audioCtx(); if (!a) return;
  try {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    const t = a.currentTime + (when || 0);
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.03);
  } catch (e) {}
}

function noiseBurst(dur, vol, freq, q) {
  const a = audioCtx(); if (!a) return;
  try {
    const n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 0.8;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
  } catch (e) {}
}

export function sfxClick() { beep(660, 0.05, 'triangle', 0.05, 0); }
export function sfxThrow() { noiseBurst(0.28, 0.12, 620, 0.7); beep(230, 0.22, 'sine', 0.05, 0, 130); }
export function sfxSweep() { noiseBurst(0.06, 0.045, 1300, 0.6); }
export function sfxHit(strength) {
  const s = Math.min(1, strength / 3);
  noiseBurst(0.07 + 0.04 * s, 0.10 + 0.10 * s, 1500 + 700 * s, 1.1);
  beep(150 - 30 * s, 0.07, 'square', 0.030 + 0.040 * s, 0);
}
export function sfxScore() {
  beep(523.25, 0.16, 'sine', 0.08, 0);
  beep(659.25, 0.16, 'sine', 0.08, 0.13);
  beep(783.99, 0.28, 'sine', 0.09, 0.26);
}
export function sfxWin() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => beep(f, 0.22, 'sine', 0.09, i * 0.16));
}
