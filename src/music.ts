export type MusicMood = "off" | "lobby" | "calm" | "tension";
type ActiveMood = Exclude<MusicMood, "off">;
type Instrument = "marimba" | "pizzicato" | "woodwind" | "brass" | "bass" | "kick" | "brush" | "tick";
type Note = readonly [step: number, pitch: number];

const TAU = Math.PI * 2;
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);
const beat = 60 / 108;
const harmony = [
  [43, 55, 59, 64], [40, 55, 59, 62], [48, 55, 59, 64], [50, 54, 57, 62],
  [47, 54, 57, 62], [40, 55, 59, 64], [45, 55, 60, 64], [50, 54, 60, 62],
] as const;

const lobbyHooks: Note[][] = [
  [[0, 67], [3, 69], [6, 71], [10, 76], [13, 74]],
  [[2, 71], [5, 67], [10, 64], [14, 67]],
  [[0, 72], [3, 74], [6, 76], [10, 79], [13, 76]],
  [[2, 74], [5, 69], [8, 66], [14, 69]],
  [[0, 71], [3, 74], [6, 78], [12, 76]],
  [[2, 76], [5, 74], [8, 71], [11, 67]],
  [[0, 69], [3, 72], [6, 76], [10, 79], [13, 76]],
  [[0, 74], [4, 72], [9, 69], [14, 66]],
];
const calmHooks: Note[][] = [
  [[2, 67], [6, 71], [11, 76]], [[4, 71], [10, 67]],
  [[2, 72], [6, 76], [11, 79]], [[4, 74], [11, 69]],
  [[2, 71], [8, 74]], [[6, 76], [10, 71], [14, 67]],
  [[2, 69], [6, 72], [12, 76]], [[3, 74], [9, 69], [13, 66]],
];

function synthesizeMoodBuffer(context: AudioContext, mood: ActiveMood) {
  const bars = 16;
  const rate = 22050;
  const length = Math.round(beat * bars * 4 * rate);
  const leftReflection = Math.round(rate * 0.057);
  const rightReflection = Math.round(rate * 0.074);
  const buffer = context.createBuffer(2, length, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let seed = 125251;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };

  function play(instrument: Instrument, time: number, pitch: number, duration: number, gain: number, pan = 0, room = false) {
    const f = frequency(pitch);
    const phase = TAU * f / rate;
    const start = Math.round(time * rate);
    const samples = Math.round(duration * rate);
    const attack = instrument === "woodwind" || instrument === "brass" ? 0.032 : 0.006;
    const stereoL = Math.sqrt((1 - pan) * 0.5), stereoR = Math.sqrt((1 + pan) * 0.5);
    let filter = 0;
    for (let i = 0; i < samples; i++) {
      const t = i / rate, p = i * phase;
      const release = Math.min(1, (duration - t) / Math.min(0.046, duration * 0.22));
      let wave = 0;
      switch (instrument) {
        case "marimba":
          wave = Math.sin(p) * Math.exp(-8.4 * t)
            + 0.24 * Math.sin(p * 3.97) * Math.exp(-41 * t) + 0.065 * Math.sin(p * 9.01) * Math.exp(-111 * t);
          break;
        case "pizzicato":
          wave = (Math.sin(p) + 0.41 * Math.sin(p * 2) + 0.143 * Math.sin(p * 5)) * Math.exp(-14 * t);
          break;
        case "woodwind": {
          const bend = p + 0.19 * Math.sin(TAU * 5.4 * t);
          wave = 0.79 * Math.sin(bend) + 0.19 * Math.sin(bend * 3) + 0.024 * noise();
          break;
        }
        case "brass": {
          const bend = p - 0.54 * Math.exp(-42 * t);
          wave = Math.sin(bend) + 0.58 * Math.sin(bend * 2) + 0.34 * Math.sin(bend * 3)
            + 0.13 * Math.sin(bend * 5) * Math.exp(-4 * t);
          wave *= 0.73 * (0.68 + 0.32 * Math.sin(Math.PI * t / duration));
          break;
        }
        case "bass":
          wave = (Math.sin(p) + 0.35 * Math.sin(p * 2) + 0.112 * Math.sin(p * 4)) * Math.exp(-8.8 * t);
          break;
        case "kick":
          wave = Math.sin(TAU * (52 * t + 1.8 * (1 - Math.exp(-t * 53)))) * Math.exp(-23 * t);
          break;
        case "brush":
          filter += (noise() - filter) * 0.29;
          wave = (filter * 1.6 + 0.23 * Math.sin(p)) * Math.exp(-30 * t);
          break;
        case "tick":
          wave = (Math.sin(p * 2.13) + 0.34 * Math.sin(p * 4.61)) * Math.exp(-112 * t);
          break;
      }
      const sample = wave * gain * Math.min(1, t / attack) * release;
      const index = (start + i) % length;
      left[index] += sample * stereoL;
      right[index] += sample * stereoR;
      if (room) {
        left[(index + leftReflection) % length] += sample * stereoR * 0.14;
        right[(index + rightReflection) % length] += sample * stereoL * 0.10;
      }
    }
  }

  for (let bar = 0; bar < bars; bar++) {
    const phrase = bar % harmony.length;
    const reprise = bar >= harmony.length;
    const [root, ...chord] = harmony[phrase];
    const at = (step: number) => (bar * 4 + (step + (step % 2 ? 0.14 : 0)) / 4) * beat;
    const drumSteps = mood === "calm" ? [0] : mood === "lobby" ? [0, 7, 10] : [0, 6, 8, 14];
    for (const step of drumSteps) play("kick", at(step), 31, 0.15, mood === "calm" ? 0.025 : 0.067);
    if (mood !== "calm" || bar % 2 === 1) {
      for (const step of [4, 12]) play("brush", at(step), 54, 0.106, mood === "calm" ? 0.027 : 0.058, 0.18);
    }
    const bassSteps = mood === "lobby" ? [0, 6, 8, 13] : mood === "calm" ? [0, 9] : [0, 3, 6, 8, 11, 14];
    bassSteps.forEach((step, index) => {
      const pitch = root + [0, 7, 12, 0, 12, 7][index];
      play(mood === "calm" ? "pizzicato" : "bass", at(step), pitch, beat * (step % 4 ? 0.42 : 0.82), 0.15);
    });
    if (mood === "lobby") {
      for (const [step, pitch] of lobbyHooks[phrase]) {
        const reed = reprise && step === lobbyHooks[phrase].at(-1)?.[0];
        play(reed ? "woodwind" : "marimba", at(step), pitch, 0.31, 0.147, reed ? 0.31 : -0.26, true);
      }
      for (const step of bar % 2 ? [5, 12] : [7, 14]) {
        chord.forEach((pitch, voice) => play(reprise ? "brass" : "pizzicato", at(step),
          pitch, 0.18, 0.051, (voice - 1) * 0.34, true));
      }
    } else if (mood === "calm") {
      for (const [step, pitch] of calmHooks[phrase]) {
        play(reprise ? "woodwind" : "marimba", at(step), pitch, beat * 0.66, 0.099, -0.23, true);
      }
      for (const step of bar % 2 ? [1, 7, 14] : [4, 9, 14]) {
        play("pizzicato", at(step), chord[(step + bar) % 3], 0.29, 0.066, 0.31, true);
      }
    } else {
      for (let step = 0; step < 16; step += 2) {
        const pitch = chord[(step / 2 + phrase) % chord.length];
        play("pizzicato", at(step), pitch, 0.18, 0.100, step % 4 ? 0.31 : -0.27);
        play("tick", at(step + 1), step % 4 ? 70 : 77, 0.049, 0.036, step % 4 ? -0.43 : 0.43);
      }
      for (const [step, pitch] of calmHooks[phrase]) {
        play(reprise ? "brass" : "marimba", at(step), pitch, 0.20, 0.12, -0.19, true);
      }
    }
  }
  return buffer;
}

/** The stems loop on the audio clock. Gain ramps crossfade when the state changes. */
export class MusicDirector {
  private mood: MusicMood = "off";
  private context?: AudioContext;
  private bus?: GainNode;
  private startedAt?: number;
  private readonly buffers = new Map<ActiveMood, AudioBuffer>();
  private readonly stems = new Map<ActiveMood, { source: AudioBufferSourceNode; gain: GainNode }>();

  attach(context: AudioContext, destination: GainNode) {
    if (this.context === context && this.bus) return;
    this.stop();
    this.buffers.clear();
    this.bus?.disconnect();
    this.context = context;
    this.bus = context.createGain();
    this.bus.gain.value = 0.94;
    this.bus.connect(destination);
  }

  setMood(next: MusicMood) {
    if (!this.context || !this.bus || this.context.state !== "running" || this.mood === next) return;
    this.mood = next;
    if (next !== "off") this.ensureStem(next);
    const now = this.context.currentTime;
    for (const [key, stem] of this.stems) {
      const target = key === next ? { lobby: 0.95, calm: 1.15, tension: 0.91 }[key] : 0;
      const gain = stem.gain.gain;
      if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(now);
      else gain.cancelScheduledValues(now);
      gain.setTargetAtTime(target, now, 0.16);
    }
  }

  stop() {
    this.mood = "off";
    this.startedAt = undefined;
    for (const stem of this.stems.values()) {
      stem.source.stop();
      stem.source.disconnect();
      stem.gain.disconnect();
    }
    this.stems.clear();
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
    gain.gain.value = 0;
    source.connect(gain).connect(this.bus);
    // All arrangements use the same bar length and harmony, including late-created stems.
    const now = this.context.currentTime;
    this.startedAt ??= now;
    source.start(now, (now - this.startedAt) % buffer.duration);
    this.stems.set(mood, { source, gain });
  }
}
