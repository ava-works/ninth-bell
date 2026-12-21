// Synthesized sound: no audio files, everything is oscillators and noise
// shaped at play time. Clicks have weight, locks clunk, bells toll.

let ctx = null;
let enabled = true;

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = "sine", gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, delay = 0, lowpass = 1200 } = {}) {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { noise(0.05, { gain: 0.05, lowpass: 2400 }); tone(620, 0.06, { type: "triangle", gain: 0.05 }); },
  examine() { tone(440, 0.14, { type: "sine", gain: 0.06, slide: 90 }); },
  pickup() {
    tone(660, 0.12, { type: "triangle", gain: 0.09 });
    tone(990, 0.18, { type: "triangle", gain: 0.09, delay: 0.07 });
  },
  keyPress(n = 5) { tone(520 + n * 46, 0.09, { type: "square", gain: 0.035 }); noise(0.03, { gain: 0.04, lowpass: 3000 }); },
  dialTurn() { noise(0.07, { gain: 0.07, lowpass: 900 }); tone(190, 0.08, { type: "triangle", gain: 0.07, slide: -40 }); },
  wrong() {
    tone(160, 0.22, { type: "sawtooth", gain: 0.06, slide: -50 });
    noise(0.16, { gain: 0.06, lowpass: 500 });
  },
  lockOpen() {
    noise(0.12, { gain: 0.14, lowpass: 700 });
    tone(120, 0.3, { type: "sine", gain: 0.16, slide: -30 });
    tone(880, 0.35, { type: "triangle", gain: 0.08, delay: 0.1 });
    tone(1320, 0.45, { type: "triangle", gain: 0.06, delay: 0.18 });
  },
  doorOpen() {
    noise(0.7, { gain: 0.1, lowpass: 420 });
    tone(82, 0.9, { type: "sine", gain: 0.14, slide: 26 });
  },
  bell(times = 1) {
    for (let i = 0; i < times; i++) {
      const d = i * 0.85;
      tone(392, 2.4, { type: "sine", gain: 0.16, delay: d });
      tone(587, 1.8, { type: "sine", gain: 0.07, delay: d });
      tone(784, 1.2, { type: "sine", gain: 0.045, delay: d });
      tone(196, 2.8, { type: "sine", gain: 0.1, delay: d });
    }
  },
  hint() { tone(1046, 0.25, { type: "sine", gain: 0.07 }); tone(1568, 0.35, { type: "sine", gain: 0.05, delay: 0.09 }); },
  win() {
    sfx.bell(3);
    [523, 659, 784, 1046].forEach((f, i) =>
      tone(f, 0.6, { type: "triangle", gain: 0.09, delay: 0.4 + i * 0.16 }));
  },
};
