// Fully synthesized WebAudio: no audio files, no network.
// A soft pentatonic pluck palette so the duel sounds like bamboo and rain.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur = 0.16, type = 'triangle', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur = 0.12, gain = 0.08, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

export const sfx = {
  draw() { tone(SCALE[3], 0.1, 'sine', 0.05, SCALE[4]); },
  play() { tone(SCALE[2], 0.14, 'triangle', 0.12); tone(SCALE[4], 0.18, 'triangle', 0.1, null, 0.06); noise(0.06, 0.03); },
  attack() { noise(0.14, 0.1); tone(180, 0.16, 'sawtooth', 0.05, 90); },
  hit() { tone(140, 0.14, 'square', 0.06, 80); noise(0.08, 0.06); },
  death() { tone(330, 0.3, 'triangle', 0.1, 110); },
  heal() { tone(SCALE[4], 0.2, 'sine', 0.08); tone(SCALE[6], 0.26, 'sine', 0.08, null, 0.09); },
  bolt() { tone(880, 0.18, 'sawtooth', 0.07, 220); noise(0.1, 0.05); },
  sweep() { noise(0.35, 0.1); tone(196, 0.35, 'triangle', 0.08, 98); },
  bless() { tone(SCALE[5], 0.16, 'sine', 0.08); tone(SCALE[7], 0.22, 'sine', 0.08, null, 0.07); },
  turn() { tone(SCALE[0], 0.14, 'triangle', 0.08); tone(SCALE[2], 0.16, 'triangle', 0.08, null, 0.08); },
  win() { SCALE.forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, null, i * 0.11)); },
  lose() { [392, 330, 294, 262].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.16)); },
  click() { tone(SCALE[5], 0.07, 'sine', 0.05); },
};
