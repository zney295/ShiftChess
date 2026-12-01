import type { PieceSymbol } from "chess.js";
import type { Setting } from "./models";
import type { Effect } from "./rules";
import { MusicDirector, type MusicMood } from "./music";
import { createSoundscape } from "./soundscape";

const clampVolume = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const perceptualGain = (slider: number) => {
  const clamped = clampVolume(slider);
  return clamped <= 0.001 ? 0 : Math.pow(clamped, 1.55);
};

export class GameAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private effects?: GainNode;
  private ambient?: GainNode;
  private ducking?: GainNode;
  private duckUntil = 0;
  private duckLevel = 1;
  private brass?: PeriodicWave;
  private masterVolume = 0.8;
  private effectsVolume = 0.75;
  private ambientVolume = 0.42;
  private noise?: AudioBuffer;
  private ambience?: AudioBufferSourceNode;
  private ambienceGain?: GainNode;
  private ambientSetting?: Setting;
  private ambientBuffers = new Map<Setting, AudioBuffer>();
  private activeEffects = new Set<AudioScheduledSourceNode>();
  private readonly music = new MusicDirector();
  private desiredMood: MusicMood = "off";
  private setting: Setting = "park";
  private enableVersion = 0;
  private lastHover = -Infinity;
  muted = false;

  async unlock() {
    if (!this.context) {
      if (typeof AudioContext === "undefined") return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.effects = this.context.createGain();
      this.ambient = this.context.createGain();
      this.ducking = this.context.createGain();
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -4;
      limiter.knee.value = 4;
      limiter.ratio.value = 18;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.14;
      this.effects.connect(this.master);
      this.ambient.connect(this.ducking).connect(this.master);
      this.master.connect(limiter).connect(this.context.destination);
      this.music.attach(this.context, this.ambient);
      this.brass = this.context.createPeriodicWave(
        new Float32Array(7), new Float32Array([0, 1, 0.55, 0.3, 0.16, 0.10, 0.04]),
      );
      this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.master.gain.value = this.muted ? 0 : perceptualGain(this.masterVolume);
      this.effects.gain.value = perceptualGain(this.effectsVolume);
      this.ambient.gain.value = perceptualGain(this.ambientVolume);
    }
    try {
      if (this.context.state !== "running") await this.context.resume();
      this.music.setMood(this.desiredMood);
    } catch {
      // A later user gesture can retry when the browser blocks audio activation.
    }
  }

  setMusicMood(mood: MusicMood) {
    this.desiredMood = mood;
    if (!this.context) return;
    this.music.setMood(mood);
  }

  async enable(setting: Setting, mood?: MusicMood) {
    this.setting = setting;
    this.desiredMood = mood ?? (this.desiredMood === "off" ? "calm" : this.desiredMood);
    const version = ++this.enableVersion;
    await this.unlock();
    if (!this.context || version !== this.enableVersion) return;
    if (this.ambientSetting === setting && this.ambience) return;
    this.stopAmbientSource();
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = this.ambientBuffer(setting);
    source.loop = true;
    gain.gain.setValueAtTime(0, this.context.currentTime);
    gain.gain.linearRampToValueAtTime(0.55, this.context.currentTime + 1.2);
    source.connect(gain).connect(this.ambient!);
    source.start(0, Math.random() * source.buffer.duration);
    this.ambience = source;
    this.ambienceGain = gain;
    this.ambientSetting = setting;
    this.music.setMood(this.desiredMood);
  }

  stopAmbience() {
    ++this.enableVersion;
    this.stopAmbientSource();
    this.desiredMood = "off";
    this.music.stop();
  }

  private stopAmbientSource() {
    this.ambience?.stop();
    this.ambience?.disconnect();
    this.ambienceGain?.disconnect();
    this.ambience = undefined;
    this.ambienceGain = undefined;
    this.ambientSetting = undefined;
  }

  toggle() {
    this.muted = !this.muted;
    this.volumes(this.effectsVolume, this.ambientVolume, this.masterVolume);
  }

  volumes(effects: number, ambient: number, master = this.masterVolume) {
    this.effectsVolume = clampVolume(effects);
    this.ambientVolume = clampVolume(ambient);
    this.masterVolume = clampVolume(master);
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const [node, volume] of [
      [this.master, this.muted ? 0 : perceptualGain(this.masterVolume)],
      [this.effects, perceptualGain(this.effectsVolume)],
      [this.ambient, perceptualGain(this.ambientVolume)],
    ] as const) {
      node?.gain.cancelScheduledValues(now);
      node?.gain.setTargetAtTime(volume, now, 0.025);
    }
  }

  select() {
    const pitch = 388 + Math.random() * 24;
    this.burst(0.022, 1620, 0.046, 0, 2.1);
    this.tone(pitch * 0.82, pitch, 0.080, 0.115, 0, "sine", 0.005, 0, pitch * 1.18);
    this.tone(pitch * 1.96, pitch * 2, 0.066, 0.036, 0.026, "sine", 0.005);
  }

  lockMove() {
    const v = 0.97 + Math.random() * 0.06;
    this.burst(0.04, 2110 * v, 0.12, 0, 3.6);
    this.tone(334 * v, 147 * v, 0.078, 0.12, 0, "triangle", 0.003, -0.12);
    this.tone(199 * v, 104 * v, 0.065, 0.084, 0.036, "sine");
    this.mallet(830.61 * v, 0.10, 0.055, 0.22);
  }

  move(capture: boolean, pieceType: PieceSymbol = "p") {
    const mass = { p: 0.72, n: 0.96, b: 0.9, r: 1.28, q: 1.42, k: 1.54 }[pieceType];
    const v = 0.94 + Math.random() * 0.12;
    const body = (515 / mass) * v;
    const thump = (190 / mass) * v;
    const park = this.setting === "park";
    const edge = park ? 1.10 : 0.81;
    this.duck(capture ? 0.57 : 0.12);

    if (!capture) {
      this.burst(0.033, 2250 * edge / Math.sqrt(mass), 0.105, 0, park ? 3.6 : 1.7);
      this.tone(thump, thump * 0.71, 0.11, 0.151 * Math.min(mass, 1.32), 0, "sine");
      this.tone(body, body * 0.88, 0.086, 0.094, 0.004, "triangle");
      this.tone(body * (park ? 2.43 : 1.57), body * (park ? 2.33 : 1.49), 0.052,
        park ? 0.04 : 0.026, 0.009, "sine");
      return;
    }

    this.burst(0.066, 1830 * edge, 0.28, 0, 1.3);
    this.tone(thump * 1.10, 56, 0.19, 0.25, 0, "sine", 0.002);
    this.tone(body * 1.16, body * 0.62, 0.15, 0.14, 0, "triangle", 0.002);
    this.tone(267 * v, 172 * v, 0.22, 0.11, 0.041, "triangle", 0.014, 0.32, 523 * v);
    for (const [index, note] of [783.99, 1046.5].entries()) {
      const delay = 0.14 + index * 0.053;
      this.burst(0.024, 1460 - index * 180, 0.098 / (1 + index), delay, 2.3, false, 0.21 + index * 0.20);
      this.mallet(note, 0.045 / (1 + index * 0.4), delay + 0.009, index ? 0.43 : -0.17);
    }
  }

  promote() {
    this.duck(0.66);
    this.tone(176, 370, 0.15, 0.12, 0, "brass", 0.023, -0.17, 442);
    this.fanfare([587.33, 739.99, 880, 1174.66], 0.074, 0.031, 0.085);
  }

  escapementTick(delay = 0, volume = 0.045) {
    const v = 0.96 + Math.random() * 0.08;
    this.burst(0.009, 3600 * v, volume, delay, 7.5);
    this.tone(1840 * v, 1340 * v, 0.02, volume * 0.48, delay, "triangle", 0.0015);
  }

  shiftWarning() {
    this.duck(0.68);
    for (let i = 0; i < 5; i++) {
      const t = i * (0.053 - i * 0.0031);
      this.burst(0.023, 1880 + i * 230, 0.087, t, 5.1, false, (i - 2) * 0.21);
      this.tone(370 + i * 110, 286 + i * 133, 0.052, 0.079, t, "triangle", 0.002, (i - 2) * 0.23);
    }
    [493.88, 659.25, 783.99, 1108.73].forEach((note, i) =>
      this.mallet(note, 0.107, 0.13 + i * (i === 3 ? 0.090 : 0.064), (i - 1.5) * 0.28));
  }

  shiftExecute(scale = 1, effect: Effect = "swap") {
    const timing = Math.max(0.2, Math.min(1, scale));
    this.duck(timing * 1.05);
    let acc = 0;
    for (let i = 0; i < 6; i++) {
      this.burst(0.018, 1760 + i * 240, 0.085, acc * timing, 5, false, (i - 2.5) * 0.2);
      this.tone(361 + i * 108, 290 + i * 120, 0.043, 0.049, acc * timing, "triangle", 0.002, (i % 2 ? 1 : -1) * 0.35);
      acc += (0.056 - i * 0.006);
    }
    const slide = effect === "slide";
    this.burst(0.62 * timing, slide ? 480 : 630, 0.18, 0.09 * timing, 0.9, true, -0.32);
    if (!slide) this.burst(0.33 * timing, 1250, 0.10, 0.37 * timing, 1.2, true, 0.36);
    this.tone(160, slide ? 294 : 392, 0.59 * timing, 0.12, 0.15 * timing, "triangle", 0.08 * timing,
      0.12, slide ? 440 : 697);
    const notes = slide ? [293.66, 392, 587.33] : effect === "double"
      ? [392, 523.25, 659.25, 783.99] : [392, 493.88, 587.33, 783.99];
    notes.forEach((note, i) => {
      const d = (0.08 + i * 0.045) * timing;
      const pan = (i - 2) * 0.28;
      this.tone(note * 0.75, note, 0.34 * timing, 0.044, d, "brass", 0.065 * timing, pan);
      this.mallet(note * 2, 0.08, (0.27 + i * 0.052) * timing, -pan);
    });
  }

  shiftLand(pair: number, delay = 0) {
    const v = 0.97 + Math.random() * 0.06;
    const pan = pair ? 0.34 : -0.34;
    const root = pair ? 659.25 : 523.25;
    this.tone(170 * v, 51, 0.23, 0.22, delay, "sine");
    this.burst(0.054, 2050 * v, 0.139, delay, 1.85, false, pan);
    this.tone(232, 168, 0.26, 0.107, delay + 0.028, "triangle", 0.015, pan, 461);
    [1, 1.25, 1.5, 2].forEach((multiplier, i) =>
      this.mallet(root * multiplier, 0.10 - i * 0.014, delay + 0.031 + i * 0.019, (i % 2 ? -1 : 1) * pan, i > 1));
  }

  clash() {
    this.duck(0.98);
    this.tone(155, 37, 0.41, 0.32, 0, "sine", 0.002);
    this.tone(315, 89, 0.26, 0.165, 0, "brass", 0.004);
    this.burst(0.12, 1630, 0.28, 0, 0.9);
    this.burst(0.29, 2170, 0.185, 0.027, 2.2, false, -0.27);
    for (const pan of [-0.72, 0.72]) {
      const detune = 1 + pan * 0.094;
      this.tone(290 * detune, 150 * detune, 0.39, 0.14, 0.043, "triangle", 0.017, pan, 823 * detune);
      this.tone(469 * detune, 300 * detune, 0.24, 0.054, 0.196, "sine", 0.011, -pan, 685 * detune);
      this.mallet(1025 * detune, 0.068, 0.131, -pan, true);
    }
  }

  prologueChime() {
    this.duck(0.39);
    this.escapementTick(0, 0.042);
    this.mallet(587.33, 0.074, 0.065, -0.22);
    this.mallet(880, 0.063, 0.174, 0.24, true);
  }

  morph() {
    this.duck(0.50);
    this.burst(0.139, 1370, 0.15, 0, 1.8);
    this.tone(165, 127, 0.185, 0.13, 0, "sine", 0.01, 0, 375);
    this.tone(290, 820, 0.28, 0.084, 0.029, "triangle", 0.038, -0.28, 1135);
    [622.25, 830.61, 1046.5, 1244.51, 1661.22].forEach((note, i) =>
      this.mallet(note, 0.086, 0.052 + i * 0.047, (i - 2) * 0.25, true),
    );
  }

  check() {
    this.duck(0.46);
    this.tone(493.88, 493.88, 0.11, 0.128, 0, "triangle", 0.008, -0.14);
    this.tone(369.99, 342, 0.19, 0.132, 0.105, "triangle", 0.008, 0.14);
    this.mallet(987.77, 0.065, 0, -0.14);
    this.mallet(739.99, 0.053, 0.105, 0.14);
  }

  matchStart() {
    this.duck(0.64);
    this.fanfare([392, 493.88, 587.33, 783.99], 0.083, 0.015, 0.087);
  }

  victory() {
    this.duck(1.05);
    this.fanfare([392, 493.88, 587.33, 659.25, 783.99], 0.105, 0.012, 0.108);
    this.burst(0.20, 1340, 0.079, 0.29, 1.2, true);
    [196, 293.66, 493.88].forEach((note, i) =>
      this.tone(note, note, 0.57, 0.065, 0.432, "brass", 0.043, (i - 1) * 0.29));
  }

  defeat() {
    this.duck(0.92);
    [349.23, 293.66, 233.08].forEach((note, i) => {
      const length = i === 2 ? 0.42 : 0.18;
      this.tone(note * 1.02, note * 0.60, length, 0.109, i * 0.17, "brass", 0.041, (i - 1) * 0.24, note * 1.15);
      this.tone(note * 0.5, note * 0.43, length * 0.81, 0.044, i * 0.17 + 0.018, "triangle", 0.03);
    });
  }

  draw() {
    this.duck(0.56);
    this.mallet(493.88, 0.088, 0, -0.26);
    this.mallet(739.99, 0.078, 0.18, 0.26);
    this.tone(277, 316, 0.31, 0.043, 0.187, "triangle", 0.04, 0, 383);
  }

  uiClick(kind: "button" | "confirm" | "switch" = "button") {
    const pitch = kind === "confirm" ? 392 : kind === "switch" ? 294 : 330;
    this.tone(pitch, pitch * 0.65, 0.058, 0.098, 0, "sine", 0.002);
    this.burst(0.023, kind === "switch" ? 1430 : 1850, 0.050, 0, 2.1);
    if (kind === "confirm") {
      this.tone(587.33, 587.33, 0.093, 0.055, 0.037, "sine", 0.006);
      this.tone(1174.66, 1174.66, 0.042, 0.012, 0.041);
    }
  }

  uiHover() {
    if (this.context?.state !== "running" || this.muted || this.context.currentTime - this.lastHover < 0.12) return;
    this.lastHover = this.context.currentTime;
    this.tone(570, 630, 0.047, 0.041, 0, "sine", 0.005);
  }

  filmCue(cue: "opening" | "shift" | "cut" | "mate") {
    if (cue === "opening") {
      this.fanfare([392, 587.33, 659.25, 783.99], 0.16, 0.013, 0.064);
    } else if (cue === "shift") {
      this.shiftWarning();
      this.burst(0.54, 630, 0.13, 0.02, 0.9, true, -0.28);
    } else if (cue === "cut") {
      this.burst(0.215, 690, 0.097, 0, 0.72, true, 0.29);
      this.tone(328, 147, 0.143, 0.064, 0.084, "triangle", 0.020, -0.24);
    } else {
      this.duck(0.74);
      this.tone(124, 40, 0.48, 0.18, 0, "sine");
      this.fanfare([440, 587.33, 739.99, 880], 0.091, 0.051, 0.091);
    }
  }

  result() { this.victory(); }
  cue(shifted = false) {
    if (shifted) this.shiftExecute();
    else this.shiftWarning();
  }

  stopEffects() {
    for (const source of this.activeEffects) source.stop();
    this.activeEffects.clear();
  }

  private duck(duration: number) {
    if (!this.context || !this.ducking || this.muted || this.effectsVolume === 0) return;
    const now = this.context.currentTime;
    const gain = this.ducking.gain;
    const level = duration > 0.4 ? 0.48 : 0.74;
    this.duckLevel = now < this.duckUntil ? Math.min(this.duckLevel, level) : level;
    this.duckUntil = Math.max(this.duckUntil, now + duration);
    if (typeof gain.cancelAndHoldAtTime === "function") gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    gain.setTargetAtTime(this.duckLevel, now, 0.025);
    gain.setTargetAtTime(1, this.duckUntil, 0.22);
  }

  private fanfare(notes: number[], spacing: number, delay: number, volume: number) {
    for (const [i, note] of notes.entries()) {
      const t = delay + i * spacing, pan = (i - (notes.length - 1) / 2) * 0.21;
      this.tone(note * 0.975, note, i === notes.length - 1 ? 0.33 : 0.17, volume, t, "brass", 0.018, pan);
      this.mallet(note * 2, volume * 0.74, t + 0.02, -pan, true);
    }
  }

  private mallet(frequency: number, volume: number, delay = 0, pan = 0, bright = false) {
    const overtone = frequency * (bright ? 2.76 : 3.95);
    this.tone(frequency, frequency * 0.998, bright ? 0.32 : 0.22, volume, delay, "sine", 0.0035, pan);
    this.tone(overtone, overtone * 0.997, bright ? 0.09 : 0.052, volume * (bright ? 0.19 : 0.28), delay, "sine", 0.002, pan);
    this.tone(frequency * 5.37, frequency * 5.37, 0.024, volume * 0.055, delay, "sine", 0.002, pan);
  }

  private track(source: AudioScheduledSourceNode, nodes: AudioNode[]) {
    this.activeEffects.add(source);
    source.onended = () => {
      this.activeEffects.delete(source);
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    };
  }

  private tone(from: number, to: number, length: number, volume: number, delay = 0,
    type: OscillatorType | "brass" = "sine", attack = 0.004, pan = 0, peak?: number) {
    if (this.context?.state !== "running" || !this.effects || this.muted || this.effectsVolume === 0) return;
    const t = this.context.currentTime + delay;
    const note = this.context.createOscillator();
    const gain = this.context.createGain();
    if (type === "brass") note.setPeriodicWave(this.brass!);
    else note.type = type;
    note.frequency.setValueAtTime(from, t);
    if (peak) note.frequency.exponentialRampToValueAtTime(peak, t + length * 0.29);
    note.frequency.exponentialRampToValueAtTime(Math.max(16, to), t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    note.connect(gain);
    if (pan) {
      const stereo = this.context.createStereoPanner();
      stereo.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(stereo).connect(this.effects);
      this.track(note, [gain, stereo]);
    } else {
      gain.connect(this.effects);
      this.track(note, [gain]);
    }
    note.start(t);
    note.stop(t + length);
  }

  private burst(length: number, frequency: number, volume: number, delay = 0,
    resonance = 1, swell = false, pan = 0) {
    if (this.context?.state !== "running" || !this.effects || !this.noise || this.muted || this.effectsVolume === 0) return;
    const t = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.Q.value = resonance;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(frequency * (swell ? 3 : 0.65), t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + (swell ? length * 0.55 : 0.002));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(filter).connect(gain);
    if (pan) {
      const stereo = this.context.createStereoPanner();
      stereo.pan.value = pan;
      gain.connect(stereo).connect(this.effects);
      this.track(source, [filter, gain, stereo]);
    } else {
      gain.connect(this.effects);
      this.track(source, [filter, gain]);
    }
    source.start(t, Math.random() * Math.max(0, 1 - length), length);
  }

  private ambientBuffer(setting: Setting) {
    const cached = this.ambientBuffers.get(setting);
    if (cached) return cached;
    const buffer = createSoundscape(this.context!, setting);
    this.ambientBuffers.set(setting, buffer);
    return buffer;
  }
}
