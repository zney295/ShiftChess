import type { Setting } from "./models";

const TAU = Math.PI * 2;
const birdCalls = [
  [2.28, 0.17, 1310, -0.66],
  [7.81, 0.19, 1560, 0.54],
  [15.31, 0.21, 1180, -0.31],
  [21.08, 0.15, 1710, 0.52],
  [27.12, 0.19, 1460, -0.51],
] as const;

export function createSoundscape(context: AudioContext, setting: Setting) {
  const park = setting === "park";
  const seconds = 32;
  const rate = 22050;
  const buffer = context.createBuffer(2, seconds * rate, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let low = 0, high = 0, drift = 0;

  for (let i = 0; i < left.length; i++) {
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * (park ? 0.019 : 0.012);
    high += (noise - high) * (park ? 0.060 : 0.032);
    drift += ((Math.random() * 2 - 1) - drift) * 0.025;
    const t = i / rate;
    const envelope = Math.min(1, t / 0.13, (seconds - t) / 0.13);
    const gust = 0.67 + 0.19 * Math.sin(TAU * t * 7 / seconds) + 0.12 * Math.sin(TAU * t * 3 / seconds);
    const air = (low * 0.076 + (high - low) * 0.066) * gust * envelope;
    left[i] = air + drift * envelope * (park ? 0.018 : 0.005);
    right[i] = air - drift * envelope * (park ? 0.017 : 0.005);
  }

  function add(start: number, duration: number, pan: number, sample: (t: number, u: number) => number) {
    const first = Math.round(start * rate);
    const count = Math.round(duration * rate);
    const l = Math.sqrt((1 - pan) / 2), r = Math.sqrt((1 + pan) / 2);
    for (let i = 0; i < count; i++) {
      const value = sample(i / rate, i / count);
      left[(first + i) % left.length] += value * l;
      right[(first + i) % right.length] += value * r;
    }
  }

  if (park) {
    birdCalls.forEach(([start, duration, pitch, pan], i) => {
      const notes = i % 2 ? [1, 1.23] : [1, 1.17, 0.96];
      notes.forEach((interval, note) => {
        add(start + note * (duration + 0.033), duration - note * 0.017, pan, (t, u) => {
          const chirp = TAU * pitch * interval * t + 10.5 * Math.sin(u * Math.PI);
          const flutter = 0.81 + 0.19 * Math.sin(TAU * 25 * t);
          const whistle = Math.sin(chirp) + 0.11 * Math.sin(chirp * 2.02) + 0.06 * Math.sin(chirp * 0.5);
          return whistle * flutter * Math.sin(Math.PI * u) ** 1.7 * 0.052;
        });
      });
    });
  } else {
    for (let i = 0; i < seconds; i++) {
      const pitch = i % 2 ? 373 : 532, pan = i % 2 ? -0.23 : -0.39;
      add(i + 0.29, 0.115, pan, (t) => {
        const click = Math.sin(TAU * pitch * t) + 0.37 * Math.sin(TAU * pitch * 2.24 * t);
        return click * Math.min(1, t * 360) * Math.exp(-67 * t) * 0.053;
      });
    }
    for (const start of [4.41, 14.67, 26.52]) for (let i = 0; i < 6; i++) {
      const pitch = 530 + i * 91;
      add(start + i * (0.066 - i * 0.003), 0.076, 0.49, (t) => {
        const ratchet = Math.sin(TAU * pitch * t) + 0.53 * Math.sin(TAU * pitch * 2.32 * t);
        return (ratchet + (Math.random() * 2 - 1) * 0.21) * Math.min(1, t * 450) * Math.exp(-91 * t) * 0.049;
      });
    }
  }
  return buffer;
}
