import type { PieceSymbol } from "chess.js";
import type { Setting } from "./models";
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
  private masterVolume = 0.8;
  private effectsVolume = 0.75;
  private ambientVolume = 0.42;
  private noise?: AudioBuffer;
  private ambience?: AudioBufferSourceNode;
  private ambienceGain?: GainNode;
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
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.knee.value = 12;
      limiter.ratio.value = 5;
      this.effects.connect(this.master);
      this.ambient.connect(this.master);
      this.master.connect(limiter).connect(this.context.destination);
      this.music.attach(this.context, this.ambient);
      this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.volumes(this.effectsVolume, this.ambientVolume, this.masterVolume);
    }
    try {
      await this.context.resume();
      if (this.desiredMood !== "off") this.music.setMood(this.desiredMood);
    } catch {
      // A later user gesture can retry when the browser blocks audio activation.
    }
  }

  setMusicMood(mood: MusicMood) {
    this.desiredMood = mood;
    if (!this.context) return;
    this.music.setMood(mood);
  }

  async enable(setting: Setting, mood: MusicMood = "calm") {
    this.setting = setting;
    this.desiredMood = mood;
    const version = ++this.enableVersion;
    await this.unlock();
    if (!this.context || version !== this.enableVersion) return;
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
    const v = 0.96 + Math.random() * 0.08;
    // Soft felt-base brush lifting off wooden square + delicate boxwood tap
    this.burst(0.026, 920 * v, 0.032, 0, 1.1);
    this.burst(0.014, 2850 * v, 0.048, 0.004, 3.2);
    this.tone(540 * v, 790 * v, 0.068, 0.052, 0.003, "triangle");
  }

  lockMove() {
    const v = 0.97 + Math.random() * 0.06;
    // Tactile brass bolt latch + warm confirmation chime
    this.burst(0.016, 3100 * v, 0.08, 0, 4.5);
    this.tone(240 * v, 130 * v, 0.075, 0.08, 0, "triangle");
    this.mallet(523.25 * v, 0.078, 0.018);
    this.mallet(659.25 * v, 0.068, 0.072);
  }

  move(capture: boolean, pieceType: PieceSymbol = "p") {
    const mass = { p: 0.72, n: 0.96, b: 0.9, r: 1.28, q: 1.42, k: 1.54 }[pieceType];
    const v = 0.94 + Math.random() * 0.12;
    const woodFundamental = (420 / mass) * v;
    const cabinetThump = (148 / Math.sqrt(mass)) * v;
    const surfaceBright = this.setting === "park" ? 1.06 : 0.94;
    this.duck(capture ? 0.78 : 0.3);

    if (!capture) {
      // 1. Subtle felt-pad micro-slide just before seating
      this.burst(0.022, 820 * v, 0.035, 0, 0.9);
      // 2. Crisp hard-maple / walnut wood-on-wood contact transient
      this.burst(0.018, (2750 / mass) * surfaceBright, 0.15, 0.008, 2.4);
      // 3. Turned boxwood/rosewood piece body resonance
      this.burst(0.065, woodFundamental * 2.1, 0.095, 0.01, 7.5);
      this.tone(woodFundamental * 1.15, woodFundamental * 0.78, 0.085, 0.135, 0.008, "triangle");
      // 4. Hollow wooden chess-table cabinet resonance
      this.tone(cabinetThump, cabinetThump * 0.62, 0.145, 0.115, 0.011, "sine");
      this.escapementTick(0.055, 0.036);
      return;
    }

    // CAPTURE: Realistic 2-stage piece-clack + firm board slam + tumbling pieces!
    // Stage A (t=0): Attacker strikes enemy piece sharply (high hardwood clack)
    this.burst(0.016, 3350 * v * surfaceBright, 0.28, 0, 2.2);
    this.tone(woodFundamental * 1.65, woodFundamental * 1.05, 0.065, 0.19, 0, "triangle", 0.002, -0.18);
    // Stage B (t=24ms): Attacker slams decisively onto the wooden board + deep cabinet punch
    this.burst(0.028, (2150 / mass) * surfaceBright, 0.24, 0.024, 1.9);
    this.burst(0.11, woodFundamental * 1.9, 0.16, 0.028, 6.8);
    this.tone(cabinetThump * 1.1, 46, 0.26, 0.25, 0.024, "sine");
    this.tone(woodFundamental, woodFundamental * 0.62, 0.16, 0.18, 0.024, "triangle", 0.003, 0.15);
    // Stage C (t=95ms..310ms): Knocked piece bounces/tumbles across wood rim
    for (let i = 0; i < 4; i++) {
      const delay = 0.095 + i * (0.052 + i * 0.008);
      const decay = 1 / (i + 1.25);
      const pan = 0.25 + i * 0.16;
      this.burst(0.018, (1950 + i * 260) * v, 0.11 * decay, delay, 3.8);
      this.tone(woodFundamental * (1.35 + i * 0.14), woodFundamental * 0.92, 0.048, 0.065 * decay, delay, "triangle", 0.002, pan);
    }
    this.escapementTick(0.068, 0.052);
  }

  promote() {
    this.duck(0.7);
    this.burst(0.022, 2400, 0.12, 0, 2.5);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((note, i) => {
      this.mallet(note, 0.1, i * 0.055, (i - 2) * 0.22);
    });
  }

  escapementTick(delay = 0, volume = 0.045) {
    const v = 0.96 + Math.random() * 0.08;
    this.burst(0.009, 3600 * v, volume, delay, 7.5);
    this.tone(1840 * v, 1340 * v, 0.02, volume * 0.48, delay, "triangle", 0.0015);
  }

  shiftWarning() {
    this.duck(0.68);
    // Precision brass pawls engaging underneath the board (panning L -> C -> R)
    for (let i = 0; i < 3; i++) {
      const t = i * 0.058;
      this.burst(0.014, 2650 + i * 340, 0.085, t, 5.8);
      this.tone(1280 + i * 190, 880 + i * 110, 0.036, 0.05, t, "triangle", 0.002, (i - 1) * 0.45);
    }
    // Warm sub-wood tension hum + clear clockwork chime
    this.tone(110, 146.83, 0.42, 0.075, 0.08, "sine", 0.06);
    [440, 587.33, 659.25, 880].forEach((note, i) =>
      this.mallet(note, 0.098, 0.14 + i * 0.08, (i - 1.5) * 0.25),
    );
  }

  shiftExecute(scale = 1) {
    const timing = Math.max(0.2, Math.min(1, scale));
    this.duck(timing * 1.05);
    // 1. Accelerating brass gear-train windup
    let acc = 0;
    for (let i = 0; i < 6; i++) {
      this.burst(0.015, 1950 + i * 260, 0.075, acc * timing, 5.5);
      this.tone(920 + i * 145, 740 + i * 110, 0.028, 0.042, acc * timing, "triangle", 0.002, (i % 2 ? 1 : -1) * 0.35);
      acc += (0.056 - i * 0.006);
    }
    // 2. Sliding wooden mechanism & air whoosh across the board
    this.burst(0.52 * timing, 680, 0.15, 0.04 * timing, 0.85, true);
    this.tone(65.41, 110, 0.54 * timing, 0.14, 0.02 * timing, "sine", 0.08 * timing);
    // 3. Luminous stereo harmonic lift as pieces levitate & swap
    [293.66, 440, 587.33, 659.25, 880].forEach((note, i) => {
      const d = (0.08 + i * 0.045) * timing;
      const pan = (i - 2) * 0.28;
      this.tone(note * 0.75, note, 0.38 * timing, 0.062, d, "triangle", 0.08 * timing, pan);
      this.mallet(note * 2, 0.088, (0.26 + i * 0.042) * timing, -pan);
    });
  }

  shiftLand(pair: number) {
    const v = 0.97 + Math.random() * 0.06;
    // Heavy oak tile locking flush into the frame + brass latch snap + harmonic bloom
    this.tone(114 * v, 38 * v, 0.34, 0.26, 0, "sine");
    this.burst(0.022, 2450 * v, 0.18, 0, 2.2);
    this.burst(0.14, 880 * v, 0.14, 0.008, 3.4);
    const root = pair ? 659.25 : 587.33;
    this.mallet(root, 0.13, 0.015, pair ? 0.28 : -0.28);
    this.mallet(root * 1.5, 0.075, 0.055, pair ? -0.22 : 0.22);
  }

  clash() {
    this.duck(0.98);
    // Massive mid-board dual hardwood collision crack + sub-bass shockwave
    this.tone(132, 31, 0.48, 0.34, 0, "sine");
    this.burst(0.024, 3400, 0.32, 0, 1.8);
    this.burst(0.095, 1750, 0.28, 0.008, 1.5);
    this.burst(0.24, 720, 0.22, 0.028, 4.0);
    // Stereo wood splinters & dramatic tension chord
    [293.66, 349.23, 466.16, 587.33].forEach((note, i) => {
      const pan = (i % 2 ? 1 : -1) * 0.48;
      this.tone(note * 1.04, note * 0.66, 0.3, 0.085, i * 0.02, "triangle", 0.003, pan);
      this.mallet(note * 1.5, 0.08, 0.045 + i * 0.032, -pan);
    });
  }

  prologueChime() {
    this.duck(0.85);
    this.escapementTick(0, 0.05);
    this.mallet(392, 0.075, 0.1, -0.2);
    this.mallet(587.33, 0.068, 0.28, 0.2);
  }

  morph() {
    this.duck(0.62);
    // Carved wood snap + shimmering harmonic transmutation cascade
    this.burst(0.02, 2600, 0.11, 0, 3.2);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((note, i) =>
      this.mallet(note, 0.092, i * 0.048, (i - 2) * 0.24),
    );
  }

  check() {
    this.stopEffects();
    this.duck(0.88);
    this.burst(0.018, 2900, 0.11, 0, 3.5);
    [587.33, 622.25, 880].forEach((note, i) =>
      this.mallet(note, i === 2 ? 0.15 : 0.125, i * 0.08, (i - 1) * 0.2),
    );
  }

  matchStart() {
    this.duck(0.6);
    [392, 493.88, 587.33, 783.99].forEach((note, i) =>
      this.mallet(note, 0.085, i * 0.07, (i - 1.5) * 0.2),
    );
  }

  victory() {
    this.duck(1.4);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((note, i) =>
      this.mallet(note, 0.135, i * 0.11, (i - 2) * 0.22),
    );
    [523.25, 659.25, 783.99].forEach((note, i) =>
      this.tone(note, note, 0.88, 0.048, 0.44, "triangle", 0.08, (i - 1) * 0.3),
    );
  }

  defeat() {
    this.duck(1.1);
    [523.25, 440, 349.23, 293.66].forEach((note, i) => this.mallet(note, 0.09, i * 0.16));
  }

  draw() {
    this.duck(0.9);
    this.mallet(392, 0.075, 0, -0.2);
    this.mallet(523.25, 0.075, 0.15, 0.2);
    this.tone(659.25, 659.25, 0.45, 0.038, 0.24);
  }

  uiClick() {
    const v = 0.96 + Math.random() * 0.08;
    this.burst(0.013, 2100 * v, 0.036, 0, 2.4);
    this.tone(510 * v, 660 * v, 0.04, 0.034);
  }

  uiHover() {
    if (!this.context || this.context.currentTime - this.lastHover < 0.065) return;
    this.lastHover = this.context.currentTime;
    this.tone(840, 930, 0.03, 0.013);
  }

  filmCue(cue: "opening" | "shift" | "cut" | "mate") {
    if (cue === "opening") {
      [73.42, 110, 146.83].forEach((note, index) =>
        this.tone(note, note * 0.998, 7.2, 0.048 / (1 + index * 0.5), 0,
          "triangle", 1.2, (index - 1) * 0.4));
      for (let beat = 0; beat < 8; beat++) {
        const delay = beat * (0.85 - beat * 0.02);
        this.mallet(293.66 * (beat % 2 ? 1.5 : 1), 0.04, delay);
      }
    } else if (cue === "shift") {
      this.burst(0.62, 440, 0.16, 0, 0.8, true);
      this.tone(78, 34, 0.65, 0.22, 0.9, "sine");
      this.mallet(440, 0.09, 1.02, -0.25);
      this.mallet(659.25, 0.06, 1.1, 0.25);
    } else if (cue === "cut") {
      this.burst(0.26, 560, 0.08, 0, 0.72, true);
      this.tone(98, 64, 0.3, 0.065, 0.18, "sine", 0.035);
    } else {
      this.tone(88, 30, 1.2, 0.32, 0, "sine");
      this.burst(0.34, 630, 0.16, 0, 1.1);
      [146.83, 220, 293.66, 349.23].forEach((note, i) =>
        this.tone(note, note, 2.3, 0.052, i * 0.075, "triangle", 0.12, (i - 1.5) * 0.4));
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
    if (!this.context || !this.ambient) return;
    const now = this.context.currentTime;
    const target = perceptualGain(this.ambientVolume);
    this.ambient.gain.cancelScheduledValues(now);
    this.ambient.gain.setTargetAtTime(target * 0.36, now, 0.022);
    this.ambient.gain.setTargetAtTime(target, now + duration, 0.26);
  }

  private mallet(frequency: number, volume: number, delay = 0, pan = 0) {
    this.tone(frequency, frequency * 0.998, 0.36, volume, delay, "sine", 0.004, pan);
    this.tone(frequency * 2.76, frequency * 2.76, 0.065, volume * 0.24, delay, "sine", 0.003, pan);
    this.tone(frequency * 5.4, frequency * 5.4, 0.028, volume * 0.07, delay, "sine", 0.002, pan);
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
    type: OscillatorType = "sine", attack = 0.004, pan = 0) {
    if (!this.context || !this.effects || this.muted) return;
    const t = this.context.currentTime + delay;
    const note = this.context.createOscillator();
    const gain = this.context.createGain();
    note.type = type;
    note.frequency.setValueAtTime(from, t);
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
    resonance = 1, swell = false) {
    if (!this.context || !this.effects || !this.noise || this.muted) return;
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
    source.connect(filter).connect(gain).connect(this.effects);
    this.track(source, [filter, gain]);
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
