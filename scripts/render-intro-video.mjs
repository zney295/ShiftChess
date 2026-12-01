import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { TRAILER_SCENES, TRAILER_STARTS } from "../src/story-data.ts";

const root = path.resolve(import.meta.dirname, "..");
const output = path.join(root, "public", "media", "shiftchess-intro.webm");
const colors = ["#d24608", "#bf3e0b", "#6d28d9", "#0f766e", "#e11d48", "#d24608"];
const scenes = TRAILER_SCENES.map((scene, index) => ({
  file: path.basename(scene.image),
  start: TRAILER_STARTS[index],
  duration: scene.durationSec,
  tag: scene.tag.en,
  headline: index === 0 ? "ShiftChess" : scene.headline.en,
  subtitle: scene.subtitle.en,
  accent: colors[index],
}));

function renderPage(SCENES) {
  const canvas = document.getElementById("trailer");
  const ctx = canvas.getContext("2d", { alpha: false });
  const W = canvas.width, H = canvas.height;
  const ink = "#14213d", cream = "#fff9ee";
  const TAU = Math.PI * 2;
  const hold = (t) => Math.max(0, Math.min(1, t));
  const smooth = (t) => hold(t) ** 2 * (3 - 2 * hold(t));
  const bounce = (t) => 1 + 2.42 * (hold(t) - 1) ** 3 + 1.42 * (hold(t) - 1) ** 2;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function buildSoundtrack(context, destination, start, length) {
    const master = context.createGain();
    master.gain.setValueAtTime(0.3, start);
    master.gain.linearRampToValueAtTime(0.78, start + 0.16);
    master.gain.setValueAtTime(0.78, start + length - 0.54);
    master.gain.linearRampToValueAtTime(0, start + length);
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -5;
    limit.ratio.value = 14;
    limit.attack.value = 0.003;
    master.connect(limit).connect(destination);
    const brass = context.createPeriodicWave(new Float32Array(7),
      new Float32Array([0, 1, 0.71, 0.40, 0.22, 0.085, 0.027]));
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const values = noise.getChannelData(0);
    let seed = 412987;
    for (let i = 0; i < values.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      values[i] = seed / 2147483648 - 1;
    }

    function voice(from, to, at, time, amp, wave = "sine", pan = 0, attack = 0.005, peak) {
      const t = start + at;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const stereo = context.createStereoPanner();
      if (wave === "brass") oscillator.setPeriodicWave(brass);
      else oscillator.type = wave;
      oscillator.frequency.setValueAtTime(from, t);
      if (peak) oscillator.frequency.exponentialRampToValueAtTime(peak, t + time * 0.35);
      oscillator.frequency.exponentialRampToValueAtTime(to, t + time);
      gain.gain.setValueAtTime(0.0002, t);
      gain.gain.exponentialRampToValueAtTime(amp, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0002, t + time);
      stereo.pan.value = pan;
      oscillator.connect(gain).connect(stereo).connect(master);
      oscillator.start(t);
      oscillator.stop(t + time + 0.008);
    }

    function swish(at, time, from, to, amp, pan = 0, attack = 0.46) {
      const t = start + at;
      const sample = context.createBufferSource();
      sample.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.05;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + time);
      const level = context.createGain();
      level.gain.setValueAtTime(0.0002, t);
      level.gain.exponentialRampToValueAtTime(amp, t + time * attack);
      level.gain.exponentialRampToValueAtTime(0.0002, t + time);
      const stereo = context.createStereoPanner();
      stereo.pan.setValueAtTime(-pan * 0.4, t);
      stereo.pan.linearRampToValueAtTime(pan, t + time);
      sample.connect(filter).connect(level).connect(stereo).connect(master);
      sample.start(t, (at * 0.197 % 1) * (1 - time), time);
    }

    function mallet(note, t, volume, pan = 0) {
      const freq = hz(note);
      voice(freq, freq * 0.998, t, 0.24, volume, "sine", pan);
      voice(freq * 3.97, freq * 3.96, t, 0.065, volume * 0.31, "sine", pan);
    }

    const bpm = 144, beat = 60 / bpm, step = beat / 4;
    const chords = [
      [43, 55, 59, 62], [43, 55, 60, 64], [40, 55, 59, 64],
      [48, 55, 60, 64], [47, 54, 57, 63], [43, 55, 59, 67],
    ];
    const melodies = [
      [67, 71, 74, 76, 74, 71, 67], [67, 72, 76, 79, 76, 72, 67],
      [71, 76, 79, 83, 81, 79, 76], [72, 76, 79, 81, 79, 76, 74],
      [66, 69, 75, 78, 75, 69, 66], [67, 71, 74, 79, 83, 79, 74],
    ];
    SCENES.forEach((scene, chapter) => {
      const at = scene.start;
      const [root, ...chord] = chords[chapter];
      const playable = Math.floor((scene.duration - 0.12) / step);
      const bassSteps = [0, 3, 6, 8, 11, 13, 15];
      const melodySteps = [0, 2, 5, 7, 8, 11, 14];
      for (let k = 0; k < playable; k++) {
        const bar = k % 16;
        const time = at + (k + (k % 2 ? 0.17 : 0)) * step;
        const bass = bassSteps.indexOf(bar), melody = melodySteps.indexOf(bar);
        if (bass >= 0) {
          const note = hz(root + [0, 12, 7, 0, 7, 12, 10][bass]);
          voice(note * 1.04, note, time, bar % 4 === 0 ? 0.20 : 0.13, 0.14, "triangle");
        }
        if (melody >= 0) mallet(melodies[chapter][melody], time, 0.088, bar % 2 ? 0.24 : -0.25);
        if ([0, 6, 8, 11].includes(bar)) voice(142, 45, time, 0.15, 0.16);
        if (bar === 4 || bar === 12) swish(time, 0.085, 3250, 1500, 0.16, 0.26, 0.09);
        if (bar === 5 || bar === 13 || (chapter === 4 && bar === 9)) {
          chord.forEach((pitch, i) => voice(hz(pitch) * 0.99, hz(pitch), time, 0.137, 0.053, "brass", (i - 1) * 0.36, 0.022));
        }
      }
      swish(Math.max(0, at - 0.14), 0.32, 620, 2580, 0.18, chapter % 2 ? -0.64 : 0.64);
      if (chapter === 4) {
        voice(190, 37, at + 0.12, 0.42, 0.34);
        voice(274, 91, at + 0.12, 0.23, 0.16, "brass");
        swish(at + 0.12, 0.31, 3120, 480, 0.28, 0.25, 0.04);
        voice(248, 154, at + 0.22, 0.37, 0.14, "triangle", -0.42, 0.018, 701);
      } else if (chapter === 1 || chapter === 2 || chapter === 3) {
        voice(168, 295, at + 0.027, 0.28, 0.125, "triangle", chapter === 2 ? -0.36 : 0.24, 0.015, 589);
        melodies[chapter].slice(0, 4).forEach((note, i) => mallet(note + 12, at + 0.09 + i * 0.07, 0.077, (i - 1.5) * 0.36));
      } else {
        [55, 59, 62, 67].forEach((pitch, i) => {
          voice(hz(pitch) * 0.95, hz(pitch), at + 0.03 + i * 0.08, 0.37, 0.105, "brass", (i - 1.5) * 0.30, 0.029);
          mallet(pitch + 24, at + 0.045 + i * 0.08, 0.062, (1.5 - i) * 0.24);
        });
      }
    });
  }

  function drawImage(image, progress, chapter, enter) {
    const zoom = 1.02 + 0.075 * progress + (1 - enter) * 0.12;
    const scale = Math.max(W / image.width, H / image.height) * zoom;
    const width = image.width * scale, height = image.height * scale;
    const dir = chapter % 2 === 0 ? 1 : -1;
    ctx.drawImage(image, (W - width) / 2 + (progress - 0.5) * dir * W * 0.027,
      (H - height) / 2 - (progress - 0.5) * H * 0.024, width, height);
  }

  function polygon(points, fill, stroke, line = 8) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = line;
      ctx.lineJoin = "round";
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function gear(x, y, radius, turn, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    polygon(Array.from({ length: 48 }, (_, i) => {
      const theta = TAU * (i + 0.47) / 48, r = radius * (i % 4 === 1 || i % 4 === 2 ? 1 : 0.80);
      return [Math.cos(theta) * r, Math.sin(theta) * r];
    }), color, ink, Math.max(3, radius * 0.09));
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.49, 0, TAU);
    ctx.fillStyle = "#293365";
    ctx.fill();
    ctx.strokeStyle = "#fff2c4";
    ctx.lineWidth = radius * 0.065;
    ctx.stroke();
    ctx.restore();
  }

  function sparkle(x, y, size, color, spin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    polygon([[0, -size], [size * 0.20, -size * 0.23], [size * 0.81, 0], [size * 0.22, size * 0.23],
      [0, size], [-size * 0.2, size * 0.23], [-size * 0.78, 0], [-size * 0.22, -size * 0.23]], color, ink, 2.5);
    ctx.restore();
  }

  function finishPanel(scene, local, chapter) {
    // Cinematic lower-third scrim for crisp text legibility without muddying the artwork
    const shade = ctx.createLinearGradient(0, H * 0.44, 0, H);
    shade.addColorStop(0, "rgba(20, 33, 61, 0)");
    shade.addColorStop(0.54, "rgba(20, 33, 61, 0.44)");
    shade.addColorStop(1, "rgba(16, 26, 48, 0.88)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, H * 0.44, W, H * 0.56);

    // Subtle atmospheric sunlight bloom + refined peripheral vignette
    const vignette = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.30, W * 0.5, H * 0.5, W * 0.72);
    vignette.addColorStop(0, "rgba(16, 26, 48, 0)");
    vignette.addColorStop(1, "rgba(16, 26, 48, 0.24)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    // Gentle floating warm dust motes catching light (replaces clipart stars & lightning)
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const mx = (140 + i * 112 + Math.sin(local * 0.9 + i * 1.7) * 24) % W;
      const my = 96 + (i % 4) * 92 - local * (10 + (i % 3) * 4);
      const r = 1.8 + (i % 3) * 1.2;
      ctx.globalAlpha = (0.18 + 0.14 * Math.sin(local * 2.4 + i)) * (chapter === 4 ? 1.25 : 1);
      ctx.fillStyle = cream;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Subtle precision horological emblem rotating gracefully in top-right corner
    ctx.save();
    ctx.globalAlpha = 0.72;
    gear(W - 86, 82, 28, local * 0.95, "#e0a146");
    gear(W - 122, 114, 18, -local * 1.52, scene.accent);
    ctx.restore();
  }

  function card(scene, local, chapter) {
    const titleAnim = bounce((local - 0.125) / 0.46);
    const subtitleAnim = bounce((local - 0.225) / 0.49);
    const badgeAnim = bounce(local / 0.40);
    const left = 63;
    if (badgeAnim > 0.01) {
      ctx.save();
      ctx.translate(left, 453 + (1 - badgeAnim) * 25);
      ctx.scale(badgeAnim, badgeAnim);
      ctx.rotate(-0.056);
      ctx.font = '900 26px Nunito, sans-serif';
      const label = scene.tag.toLocaleUpperCase("en");
      const width = ctx.measureText(label).width + 60;
      polygon([[0, 0], [width, 0], [width - 10, 48], [-9, 48]], scene.accent, "#ffffffdc", 2);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, 24, 33);
      ctx.restore();
    }
    if (titleAnim > 0.001) {
      ctx.save();
      ctx.translate(left, 576 + (1 - titleAnim) * 44);
      ctx.scale(titleAnim, titleAnim);
      ctx.font = `800 ${chapter === 0 ? 116 : 76}px "Bricolage Grotesque", sans-serif`;
      ctx.textBaseline = "alphabetic";
      ctx.shadowColor = "#14213db8";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = cream;
      ctx.fillText(scene.headline, 0, 0, W - 120);
      ctx.restore();
    }
    if (subtitleAnim > 0.001) {
      ctx.save();
      ctx.translate(left, 636 + (1 - subtitleAnim) * 26);
      ctx.scale(subtitleAnim, subtitleAnim);
      ctx.font = '800 28px Nunito, sans-serif';
      const maxW = W - 150;
      const textW = Math.min(maxW, ctx.measureText(scene.subtitle).width);
      polygon([[-16, -34], [textW + 24, -34], [textW + 18, 14], [-22, 14]], "#14213dd6", "#ffffff38", 1.5);
      ctx.shadowColor = "#0a1020cc";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = cream;
      ctx.fillText(scene.subtitle, 2, 0, maxW);
      ctx.restore();
    }
  }

  async function capture() {
    const allChars = SCENES.map(({ tag, headline, subtitle }) => tag + headline + subtitle).join(" ");
    await Promise.all([
      document.fonts.load('800 90px "Bricolage Grotesque"', allChars),
      document.fonts.load("800 28px Nunito", allChars),
    ]);
    const images = await Promise.all(SCENES.map(async ({ file }) => {
      const image = new Image();
      image.src = "/media/" + file;
      await image.decode();
      return image;
    }));
    const last = SCENES.at(-1), total = last.start + last.duration;
    const audio = new AudioContext({ sampleRate: 48000 });
    const destination = audio.createMediaStreamDestination();
    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...destination.stream.getAudioTracks()]);
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    if (!mime) throw new Error("Browser cannot encode WebM with Opus");
    const recorder = new MediaRecorder(stream, {
      mimeType: mime, videoBitsPerSecond: 4_500_000, audioBitsPerSecond: 144_000,
    });
    const chunks = [];
    recorder.ondataavailable = ({ data }) => { if (data.size > 0) chunks.push(data); };
    const done = new Promise((resolve, reject) => {
      recorder.onerror = ({ error }) => reject(error);
      recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });

    function frame(elapsed) {
      let chapter = 0;
      for (let i = 1; i < SCENES.length && elapsed >= SCENES[i].start; i++) chapter = i;
      const scene = SCENES[chapter], local = elapsed - scene.start;
      const progress = hold(local / scene.duration);
      const enter = bounce(local / 0.63);
      if (chapter > 0 && local < 0.42) {
        const old = SCENES[chapter - 1];
        drawImage(images[chapter - 1], 1, chapter - 1, 1);
        finishPanel(old, old.duration, chapter - 1);
        card(old, old.duration, chapter - 1);
        const cut = -411 + smooth(local / 0.42) * (W + 540);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(cut + 197, 0);
        ctx.lineTo(cut - 101, H); ctx.lineTo(0, H); ctx.closePath();
        ctx.clip();
        drawImage(images[chapter], progress, chapter, enter);
        finishPanel(scene, local, chapter);
        ctx.restore();
        polygon([[cut + 190, 0], [cut + 216, 0], [cut - 82, H], [cut - 108, H]], scene.accent);
        polygon([[cut + 212, 0], [cut + 221, 0], [cut - 77, H], [cut - 86, H]], cream);
      } else {
        drawImage(images[chapter], progress, chapter, enter);
        finishPanel(scene, local, chapter);
      }
      card(scene, local, chapter);
      ctx.fillStyle = scene.accent;
      ctx.fillRect(0, H - 5, W * elapsed / total, 5);
      if (elapsed > total - 0.38) {
        ctx.globalAlpha = smooth((elapsed - total + 0.38) / 0.38);
        ctx.fillStyle = ink;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
    }

    await audio.resume();
    const start = audio.currentTime + 0.07;
    buildSoundtrack(audio, destination, start, total);
    frame(0);
    recorder.start();
    await new Promise((resolve) => {
      function next() {
        const elapsed = Math.max(0, audio.currentTime - start);
        frame(Math.min(elapsed, total));
        if (elapsed < total) requestAnimationFrame(next);
        else resolve();
      }
      requestAnimationFrame(next);
    });
    recorder.stop();
    const result = await done;
    stream.getTracks().forEach((track) => track.stop());
    await audio.close();
    return URL.createObjectURL(result);
  }
  return capture();
}

const latin = "U+0000-00FF,U+2000-206F,U+00D7,U+2190-2199";
const vietnamese = "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB";
const faces = [["Bricolage Grotesque", "bricolage", "600 800"], ["Nunito", "nunito", "500 900"]]
  .flatMap(([family, file, weight]) => [[latin, "latin"], [vietnamese, "vietnamese"]].map(([range, subset]) =>
    `@font-face{font-family:"${family}";font-weight:${weight};src:url(/font/${file}-${subset}.woff2) format("woff2");unicode-range:${range}}`))
  .join("");
const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><title>ShiftChess Trailer</title>
  <style>${faces} body{margin:0;background:#14213d;overflow:hidden}canvas{display:block}</style>
  <canvas id="trailer" width="1280" height="720"></canvas>
  <script>window.renderTrailer=()=> (${renderPage})(${JSON.stringify(scenes)});</script></html>`;

const assets = new Map(scenes.map(({ file }) => ["/media/" + file, [path.join(root, "public/media", file), "image/jpeg"]]));
for (const name of ["bricolage-latin", "bricolage-vietnamese", "nunito-latin", "nunito-vietnamese"]) {
  assets.set(`/font/${name}.woff2`, [path.join(root, "src/assets", name + ".woff2"), "font/woff2"]);
}
const server = http.createServer(async (request, response) => {
  if (request.url === "/") {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(html);
    return;
  }
  const asset = assets.get(request.url);
  if (asset) {
    try {
      const bytes = await readFile(asset[0]);
      response.setHeader("Content-Type", asset[1]);
      response.end(bytes);
      return;
    } catch (error) {
      console.error(error.message);
    }
  }
  response.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const files = await page.goto(`http://127.0.0.1:${server.address().port}/`);
if (!files?.ok()) throw new Error("Could not open the trailer renderer");
console.log("Rendering ShiftChess intro at 1280 × 720, 30 fps…");
const data = await page.evaluate(async () => {
  const url = await window.renderTrailer();
  const video = await fetch(url).then((response) => response.blob());
  URL.revokeObjectURL(url);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ base64: reader.result.split(",").at(-1), mime: video.type, size: video.size });
    reader.onerror = reject;
    reader.readAsDataURL(video);
  });
});
const bytes = Buffer.from(data.base64, "base64");
if (bytes.length !== data.size || bytes.length < 50000 || bytes.readUInt32BE(0) !== 0x1a45dfa3) {
  throw new Error("Encoded trailer is missing its WebM header or payload");
}
await writeFile(output, bytes);
console.log(`Saved ${output} (${(bytes.length / 1024 ** 2).toFixed(2)} MB, ${data.mime})`);
} finally {
  await browser?.close();
  server.close();
}
