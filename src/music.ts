export type MusicMood = "off" | "lobby" | "calm" | "tension";

type ChordBar = {
  bass: number;
  fifth: number;
  pad: readonly number[];
  arp: readonly number[];
};

const CALM_BARS: readonly ChordBar[] = [
  { bass: 73.42, fifth: 110.0, pad: [293.66, 349.23, 440.0, 523.25], arp: [293.66, 349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23] },
  { bass: 58.27, fifth: 87.31, pad: [233.08, 293.66, 349.23, 440.0], arp: [233.08, 293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 293.66] },
  { bass: 87.31, fifth: 130.81, pad: [261.63, 349.23, 440.0, 523.25], arp: [261.63, 329.63, 392.0, 523.25, 587.33, 523.25, 392.0, 329.63] },
  { bass: 55.0, fifth: 82.41, pad: [220.0, 293.66, 329.63, 392.0], arp: [220.0, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 277.18] },
];

const TENSION_BARS: readonly ChordBar[] = [
  { bass: 73.42, fifth: 110.0, pad: [293.66, 329.63, 349.23, 440.0], arp: [293.66, 349.23, 440.0, 659.25, 587.33, 440.0, 349.23, 329.63] },
  { bass: 98.0, fifth: 146.83, pad: [293.66, 349.23, 392.0, 440.0], arp: [196.0, 293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66] },
  { bass: 58.27, fifth: 116.54, pad: [233.08, 293.66, 329.63, 440.0], arp: [233.08, 329.63, 349.23, 440.0, 523.25, 440.0, 329.63, 293.66] },
  { bass: 55.0, fifth: 110.0, pad: [220.0, 277.18, 329.63, 466.16], arp: [220.0, 277.18, 329.63, 392.0, 466.16, 392.0, 329.63, 277.18] },
];

const MELODY_STEPS: readonly (number | null)[] = [
  null, 4, null, 2, 3, null, 1, null,
  0, null, 2, null, null, 4, 3, null,
];

type ActiveMood = Exclude<MusicMood, "off">;

function addMarimba(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  startSec: number,
  freq: number,
  duration: number,
  amp: number,
  pan: number,
) {
  const start = Math.floor(startSec * rate);
  const total = left.length;
  const count = Math.floor(duration * rate);
  const lGain = amp * Math.cos(((pan + 1) * Math.PI) / 4);
  const rGain = amp * Math.sin(((pan + 1) * Math.PI) / 4);
  const w1 = (2 * Math.PI * freq) / rate;
  const w4 = w1 * 3.98;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const env = Math.min(1, i / (rate * 0.005)) * Math.exp(-7.2 * t);
    const chime = 0.24 * Math.exp(-32 * t) * Math.sin(w4 * i);
    const sample = (Math.sin(w1 * i) * env + chime * amp);
    const idx = (start + i) % total;
    left[idx] += sample * lGain;
    right[idx] += sample * rGain;
  }
}

function addPizzBass(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  startSec: number,
  freq: number,
  duration: number,
  amp: number,
) {
  const start = Math.floor(startSec * rate);
  const total = left.length;
  const count = Math.floor(duration * rate);
  const w1 = (2 * Math.PI * freq) / rate;
  const w2 = w1 * 2;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const attack = Math.min(1, i / (rate * 0.008));
    const body = Math.sin(w1 * i) * Math.exp(-4.6 * t);
    const pluck = 0.34 * Math.sin(w2 * i) * Math.exp(-14 * t);
    const sample = (body + pluck) * attack * amp;
    const idx = (start + i) % total;
    left[idx] += sample;
    right[idx] += sample;
  }
}

function addFeltChord(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  startSec: number,
  freqs: readonly number[],
  duration: number,
  amp: number,
) {
  const start = Math.floor(startSec * rate);
  const total = left.length;
  const count = Math.floor(duration * rate);
  const omegas = freqs.map((f) => (2 * Math.PI * f) / rate);
  for (let i = 0; i < count; i++) {
    const phase = i / count;
    const env = Math.sin(Math.PI * phase) ** 1.35 * amp;
    let l = 0;
    let r = 0;
    for (let n = 0; n < omegas.length; n++) {
      const s = Math.sin(omegas[n] * i) + 0.14 * Math.sin(omegas[n] * 2 * i);
      l += s * (n % 2 === 0 ? 1.05 : 0.78);
      r += s * (n % 2 === 0 ? 0.78 : 1.05);
    }
    const idx = (start + i) % total;
    left[idx] += l * env;
    right[idx] += r * env;
  }
}

function addWoodTick(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  startSec: number,
  freq: number,
  amp: number,
) {
  const start = Math.floor(startSec * rate);
  const total = left.length;
  const count = Math.floor(0.028 * rate);
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const env = Math.min(1, i / (rate * 0.0015)) * Math.exp(-115 * t);
    const s = Math.sin(2 * Math.PI * (freq - 900 * t) * t) * env * amp;
    const idx = (start + i) % total;
    left[idx] += s * 0.92;
    right[idx] += s * 1.08;
  }
}

function synthesizeMoodBuffer(context: AudioContext, mood: ActiveMood): AudioBuffer {
  const bpm = mood === "tension" ? 112 : mood === "lobby" ? 96 : 100;
  const stepSec = 60 / bpm / 2; // 8th note
  const totalSteps = 32; // 4 full bars, seamless wrap-around
  const duration = totalSteps * stepSec;
  const rate = context.sampleRate;
  const length = Math.floor(duration * rate);
  const buffer = context.createBuffer(2, length, rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const bars = mood === "tension" ? TENSION_BARS : CALM_BARS;

  for (let step = 0; step < totalSteps; step++) {
    const time = step * stepSec;
    const bar = bars[Math.floor(step / 8) % 4];
    const stepInBar = step % 8;

    if (stepInBar === 0) {
      addFeltChord(left, right, rate, time, bar.pad, stepSec * 8.1, mood === "lobby" ? 0.026 : 0.03);
    }

    if (mood !== "lobby") {
      if (stepInBar === 0) addPizzBass(left, right, rate, time, bar.bass, 0.52, 0.095);
      else if (stepInBar === 4) addPizzBass(left, right, rate, time, bar.fifth, 0.42, 0.075);
      else if (mood === "tension" && (stepInBar === 3 || stepInBar === 6)) {
        addPizzBass(left, right, rate, time, bar.bass * 2, 0.24, 0.052);
      }
    } else if (stepInBar === 0) {
      addPizzBass(left, right, rate, time, bar.bass * 2, 0.55, 0.058);
    }

    const playArp =
      mood === "tension"
        ? true
        : mood === "calm"
          ? stepInBar !== 3 && stepInBar !== 7
          : stepInBar % 2 === 0 || stepInBar === 5;
    if (playArp) {
      const accent = stepInBar === 0 || stepInBar === 4 ? 1.15 : 0.85;
      const pan = ((stepInBar % 4) - 1.5) * 0.25;
      addMarimba(left, right, rate, time, bar.arp[stepInBar], 0.38, 0.05 * accent, pan);
    }

    const deg = MELODY_STEPS[step % 16];
    if (deg !== null && (step >= 16 || mood === "lobby")) {
      const upper = bar.arp[deg % bar.arp.length] * 2;
      if (upper <= 1568) {
        addMarimba(left, right, rate, time + 0.005, upper, 0.44, mood === "tension" ? 0.03 : 0.025, (step % 2 ? 1 : -1) * 0.32);
      }
    }

    if (mood === "tension") {
      const strong = stepInBar % 2 === 0;
      addWoodTick(left, right, rate, time, strong ? 2150 : 2950, strong ? 0.028 : 0.015);
    }
  }

  return buffer;
}

/**
 * Zero-overhead Web Audio adaptive music director using pre-rendered stereo stem loops
 * and smooth GainNode crossfades (zero main-thread timers or runtime GC churn).
 */
export class MusicDirector {
  private mood: MusicMood = "off";
  private context?: AudioContext;
  private bus?: GainNode;
  private buffers = new Map<ActiveMood, AudioBuffer>();
  private stems = new Map<ActiveMood, { source: AudioBufferSourceNode; gain: GainNode }>();

  attach(context: AudioContext, destination: GainNode) {
    if (this.context === context && this.bus) return;
    this.context = context;
    this.bus = context.createGain();
    this.bus.gain.value = 0.85;
    this.bus.connect(destination);
  }

  setMood(next: MusicMood) {
    this.mood = next;
    if (!this.context || !this.bus) return;
    if (next === "off") {
      this.fadeOutAll();
      return;
    }
    if (this.context.state !== "running") return;
    this.ensureStem(next);
    const now = this.context.currentTime;
    for (const [key, stem] of this.stems) {
      const target = key === next ? (next === "lobby" ? 0.72 : next === "tension" ? 0.95 : 0.84) : 0;
      stem.gain.gain.cancelScheduledValues(now);
      stem.gain.gain.setTargetAtTime(target, now, 0.28);
    }
  }

  stop() {
    this.mood = "off";
    const now = this.context?.currentTime ?? 0;
    for (const stem of this.stems.values()) {
      try {
        stem.gain.gain.cancelScheduledValues(now);
        stem.source.stop();
        stem.source.disconnect();
        stem.gain.disconnect();
      } catch {}
    }
    this.stems.clear();
  }

  private fadeOutAll() {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const stem of this.stems.values()) {
      stem.gain.gain.cancelScheduledValues(now);
      stem.gain.gain.setTargetAtTime(0, now, 0.2);
    }
  }

  private ensureStem(mood: ActiveMood) {
    if (!this.context || !this.bus || this.stems.has(mood)) return;
    let buffer = this.buffers.get(mood);
    if (!buffer) {
      buffer = synthesizeMoodBuffer(this.context, mood);
      this.buffers.set(mood, buffer);
    }
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.setValueAtTime(0, this.context.currentTime);
    source.connect(gain).connect(this.bus);
    source.start(0, (this.context.currentTime % buffer.duration));
    this.stems.set(mood, { source, gain });
  }
}
