import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MEDIA_DIR = path.join(ROOT, "public", "media");
const OUT_FILE = path.join(MEDIA_DIR, "shiftchess-intro.webm");

const SCENES = [
  {
    file: "story-01-valcourt-workshop.jpg",
    duration: 3.6,
    zoomFrom: 1.02,
    zoomTo: 1.12,
    panX: -0.018,
    panY: -0.008,
    tag: "CHƯƠNG I · XƯỞNG MỘC VALCOURT",
    headline: "ShiftChess",
    subtitle: "Bàn cờ gỗ thủ công giấu hệ bánh răng đồng của nghệ nhân Aurel Maren",
    accent: "#d86b3a",
  },
  {
    file: "story-02-clockwork-table.jpg",
    duration: 3.4,
    zoomFrom: 1.09,
    zoomTo: 1.01,
    panX: 0.015,
    panY: 0.006,
    tag: "CHU KỲ 20 NƯỚC ĐI",
    headline: "Mặt bàn biết chuyển động",
    subtitle: "Báo trước 2 nước ở nước 18 — đủ 20 nước, bộ máy đồng lập tức xoay nhịp",
    accent: "#e5a03c",
  },
  {
    file: "shift-swap-morph.jpg",
    duration: 3.8,
    zoomFrom: 1.01,
    zoomTo: 1.11,
    panX: 0.012,
    panY: -0.01,
    tag: "SHIFT · ĐỔI CHỖ & BIẾN HÌNH",
    headline: "Đổi vị trí — Mã ↔ Tượng",
    subtitle: "Hai ô đánh dấu A đổi quân cho nhau. Nhảy sang màu ô ngược, Mã và Tượng tự đổi vai",
    accent: "#c6532c",
  },
  {
    file: "shift-slide-double.jpg",
    duration: 3.4,
    zoomFrom: 1.08,
    zoomTo: 1.01,
    panX: -0.016,
    panY: 0.006,
    tag: "SHIFT · TRƯỢT Ô & ĐỔI KÉP",
    headline: "Mở đường chiến thuật mới",
    subtitle: "Quân tự trượt sang ô trống hoặc hai cặp A · B cùng đảo thế trận trong chớp mắt",
    accent: "#2e8a66",
  },
  {
    file: "shift-simultaneous-clash.jpg",
    duration: 3.6,
    zoomFrom: 1.02,
    zoomTo: 1.14,
    panX: 0.0,
    panY: -0.012,
    tag: "NƯỚC 20 · ĐÁNH CÙNG LÚC",
    headline: "Va chạm tự triệt tiêu ×2",
    subtitle: "Hai bên chốt nước bí mật — vào cùng ô hoặc cắt ngang đường nhau sẽ cùng rời bàn",
    accent: "#d64545",
  },
  {
    file: "story-03-library-park-legacy.jpg",
    duration: 3.6,
    zoomFrom: 1.09,
    zoomTo: 1.01,
    panX: 0.01,
    panY: -0.008,
    tag: "BÀN CỜ ĐANG CHỜ BẠN",
    headline: "Nhìn trước hai nước",
    subtitle: "Đấu với máy, hai người cùng máy hoặc trực tuyến — Bước vào ván cờ đầu tiên",
    accent: "#d86b3a",
  },
];

const MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".html": "text/html; charset=utf-8",
};

const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><title>ShiftChess Trailer Renderer</title></head>
<body style="margin:0;background:#1b120c;overflow:hidden">
<canvas id="c" width="1280" height="720"></canvas>
<script>
const SCENES = ${JSON.stringify(SCENES)};

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function buildSoundtrack(ctx, dest, totalDuration) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.75, ctx.currentTime + 1.2);
  master.gain.setValueAtTime(0.75, ctx.currentTime + totalDuration - 1.6);
  master.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + totalDuration);
  master.connect(dest);

  // Warm D-Dorian wooden harp & brass pulse soundtrack
  const chords = [
    [146.83, 220.0, 293.66, 349.23, 440.0], // Dm7
    [130.81, 196.0, 261.63, 329.63, 392.0], // Cmaj
    [116.54, 174.61, 233.08, 293.66, 349.23], // Bbmaj7
    [110.0, 164.81, 220.0, 277.18, 329.63], // A7 warm
  ];

  // Warm pad drone
  for (let i = 0; i < Math.ceil(totalDuration / 4); i++) {
    const start = ctx.currentTime + i * 4;
    const chord = chords[i % chords.length];
    for (const freq of [chord[0], chord[1]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.value = freq;
      f.type = "lowpass";
      f.frequency.value = 520;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.09, start + 0.9);
      g.gain.setValueAtTime(0.08, start + 3.1);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 4.1);
      osc.connect(f).connect(g).connect(master);
      osc.start(start);
      osc.stop(start + 4.15);
    }
  }

  // Plucked wooden harp arpeggio & escapement ticks
  const step = 0.25;
  const totalSteps = Math.floor((totalDuration - 0.5) / step);
  for (let s = 0; s < totalSteps; s++) {
    const t = ctx.currentTime + 0.2 + s * step;
    const chord = chords[Math.floor((s * step) / 4) % chords.length];
    const freq = chord[(s * 2 + Math.floor(s / 4)) % chord.length] * (s % 8 === 7 ? 2 : 1);

    // Harp pluck
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.75);

    // Subtle brass clockwork tick every half-second
    if (s % 2 === 0) {
      const tickOsc = ctx.createOscillator();
      const tickGain = ctx.createGain();
      tickOsc.type = "triangle";
      tickOsc.frequency.setValueAtTime(s % 4 === 0 ? 1980 : 1540, t);
      tickOsc.frequency.exponentialRampToValueAtTime(420, t + 0.028);
      tickGain.gain.setValueAtTime(0.045, t);
      tickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      tickOsc.connect(tickGain).connect(master);
      tickOsc.start(t);
      tickOsc.stop(t + 0.035);
    }
  }

  // Scene transition chimes & Clash impact hit
  let cursor = 0;
  SCENES.forEach((scene, idx) => {
    const t = ctx.currentTime + cursor;
    if (idx > 0) {
      const isClash = scene.file.includes("clash");
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isClash ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(isClash ? 150 : 587.33, t);
      osc.frequency.exponentialRampToValueAtTime(isClash ? 42 : 880, t + (isClash ? 0.35 : 0.45));
      g.gain.setValueAtTime(isClash ? 0.24 : 0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = isClash ? 480 : 2400;
      osc.connect(lp).connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.6);
    }
    cursor += scene.duration;
  });
}

window.renderTrailer = async function () {
  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const imgs = await Promise.all(SCENES.map((s) => loadImg("/media/" + s.file)));
  const totalDuration = SCENES.reduce((acc, s) => acc + s.duration, 0);

  const audioCtx = new AudioContext();
  await audioCtx.resume();
  const audioDest = audioCtx.createMediaStreamDestination();
  buildSoundtrack(audioCtx, audioDest, totalDuration);

  const canvasStream = canvas.captureStream(30);
  const combined = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
      ? "video/webm;codecs=vp8,opus"
      : "video/webm";

  const recorder = new MediaRecorder(combined, {
    mimeType,
    videoBitsPerSecond: 4_200_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  const done = new Promise((resolve) => {
    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: mimeType });
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      const step = 0x8000;
      for (let i = 0; i < bytes.length; i += step) {
        binary += String.fromCharCode(...bytes.subarray(i, i + step));
      }
      resolve({ base64: btoa(binary), mimeType, size: bytes.length, duration: totalDuration });
    };
  });

  // Restrained 35mm editorial look (zero cheesy floating magic dust motes)
  function drawSceneImage(img, scene, localProgress, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const zoom = scene.zoomFrom + (scene.zoomTo - scene.zoomFrom) * localProgress;
    const scale = Math.max(W / img.width, H / img.height) * zoom;
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = (W - dw) / 2 + scene.panX * W * (localProgress - 0.5);
    const dy = (H - dh) / 2 + scene.panY * H * (localProgress - 0.5);
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawFrame(elapsed) {
    ctx.fillStyle = "#16120f";
    ctx.fillRect(0, 0, W, H);

    let acc = 0;
    let sceneIdx = SCENES.length - 1;
    let sceneStart = 0;
    for (let i = 0; i < SCENES.length; i++) {
      if (elapsed < acc + SCENES[i].duration) {
        sceneIdx = i;
        sceneStart = acc;
        break;
      }
      acc += SCENES[i].duration;
      sceneStart = acc - SCENES[i].duration;
    }

    const scene = SCENES[sceneIdx];
    const localT = Math.max(0, Math.min(1, (elapsed - sceneStart) / scene.duration));
    const fadeSec = 0.65;

    // Previous scene crossfade
    if (sceneIdx > 0 && elapsed - sceneStart < fadeSec) {
      const prev = SCENES[sceneIdx - 1];
      drawSceneImage(imgs[sceneIdx - 1], prev, 1, 1);
      const alpha = (elapsed - sceneStart) / fadeSec;
      drawSceneImage(imgs[sceneIdx], scene, localT, alpha);
    } else {
      drawSceneImage(imgs[sceneIdx], scene, localT, 1);
    }

    // Restrained documentary lower-third shadow gradient
    const grad = ctx.createLinearGradient(0, H * 0.52, 0, H);
    grad.addColorStop(0, "rgba(18, 14, 11, 0)");
    grad.addColorStop(0.55, "rgba(18, 14, 11, 0.48)");
    grad.addColorStop(1, "rgba(15, 11, 9, 0.84)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.52, W, H * 0.48);

    // Subtle film vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.68);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(16, 12, 9, 0.28)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Clean editorial text entrance/exit
    const textIn = Math.min(1, Math.max(0, (elapsed - sceneStart - 0.14) / 0.48));
    const textOut = Math.min(1, Math.max(0, (sceneStart + scene.duration - elapsed) / 0.38));
    const textAlpha = Math.min(textIn, textOut);
    const slideY = (1 - textIn) * 10;

    ctx.save();
    ctx.globalAlpha = textAlpha;

    // Restrained matte off-white editorial tag pill
    ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
    const tagText = scene.tag;
    const tagW = ctx.measureText(tagText).width + 26;
    const px = 64, py = H - 178 + slideY;
    ctx.fillStyle = "rgba(24, 18, 14, 0.72)";
    ctx.strokeStyle = "rgba(242, 232, 214, 0.42)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px, py, tagW, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f4ebdc";
    ctx.textBaseline = "middle";
    ctx.fillText(tagText, px + 13, py + 14.5);

    // Headline
    ctx.font = "700 44px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "#faf6ee";
    ctx.shadowColor = "rgba(12, 9, 6, 0.65)";
    ctx.shadowBlur = 10;
    ctx.fillText(scene.headline, px, py + 62);

    // Subtitle
    ctx.shadowBlur = 6;
    ctx.font = "400 21px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(244, 236, 222, 0.9)";
    ctx.fillText(scene.subtitle, px, py + 106);
    ctx.restore();

    // Subtle film frame mark & thin progress line
    ctx.save();
    ctx.fillStyle = "rgba(248, 242, 230, 0.68)";
    ctx.font = "600 15px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText("SHIFTCHESS · VALCOURT", W - 48, 42);
    ctx.restore();

    const progress = Math.min(1, elapsed / totalDuration);
    ctx.fillStyle = "rgba(248, 242, 230, 0.18)";
    ctx.fillRect(0, H - 3, W, 3);
    ctx.fillStyle = "rgba(210, 118, 72, 0.9)";
    ctx.fillRect(0, H - 3, W * progress, 3);

    // Global fade in / fade out
    if (elapsed < 0.55) {
      ctx.fillStyle = "rgba(16, 12, 9, " + (1 - elapsed / 0.55).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    } else if (elapsed > totalDuration - 0.8) {
      ctx.fillStyle = "rgba(16, 12, 9, " + Math.min(1, (elapsed - (totalDuration - 0.8)) / 0.8).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }

  recorder.start(250);
  const startMs = performance.now();

  await new Promise((resolve) => {
    function stepFrame() {
      const elapsed = (performance.now() - startMs) / 1000;
      drawFrame(Math.min(elapsed, totalDuration));
      if (elapsed < totalDuration) {
        requestAnimationFrame(stepFrame);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(stepFrame);
  });

  recorder.stop();
  const result = await done;
  await audioCtx.close();
  return result;
};
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === "/") {
    res.writeHead(200, { "Content-Type": MIME[".html"] });
    res.end(html);
    return;
  }
  if (req.url?.startsWith("/media/")) {
    const file = path.join(MEDIA_DIR, path.basename(req.url));
    if (fs.existsSync(file)) {
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
      return;
    }
  }
  res.writeHead(404);
  res.end("Not found");
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`http://127.0.0.1:${port}/`);
  console.log("Rendering ShiftChess HD intro trailer video...");
  const result = await page.evaluate(() => window.renderTrailer());
  fs.writeFileSync(OUT_FILE, Buffer.from(result.base64, "base64"));
  console.log(
    `Saved ${OUT_FILE} (${(result.size / 1024 / 1024).toFixed(2)} MB, ${result.duration.toFixed(1)}s, ${result.mimeType})`,
  );
} finally {
  await browser.close();
  server.close();
}
