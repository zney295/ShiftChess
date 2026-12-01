import * as T from "three";
import type { Piece } from "chess.js";
import { pieceArt, pieceFoot, piecePalette } from "./icons";
import type { Setting } from "./models";

export function paintPiece(ctx: CanvasRenderingContext2D, { type, color }: Piece) {
  const { body, trim, cut } = pieceArt[type];
  const palette = piecePalette[color];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.65;
  ctx.strokeStyle = palette.ink;
  for (const [path, fill] of [[body, palette.body], [trim, palette.trim], [pieceFoot, palette.base]]) {
    const shape = new Path2D(path);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    ctx.stroke(shape);
  }
  if (cut) {
    ctx.strokeStyle = color === "w" ? palette.ink : palette.trim;
    ctx.stroke(new Path2D(cut));
  }
  ctx.restore();
}

export function flatPieceMaterial(piece: Piece) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(6, 4);
  ctx.scale(2.3, 2.3);
  paintPiece(ctx, piece);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({ map, toneMapped: false, depthWrite: false });
}

const tileCache = new Map<Setting, T.CanvasTexture[]>();
export function boardTileTextures(setting: Setting) {
  const cached = tileCache.get(setting);
  if (cached) return cached;
  const palette = setting === "park"
    ? [["#eee2c8", "#e1cfac", "#b79d79"], ["#8eafa2", "#759b8e", "#587b71"]]
    : [["#eee2c8", "#e1cfac", "#b79d79"], ["#7ca5a2", "#658f8d", "#497572"]];
  const maps = palette.map(([highlight, base, edge], index) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const glaze = ctx.createLinearGradient(0, 0, 128, 128);
    glaze.addColorStop(0, highlight);
    glaze.addColorStop(0.43, base);
    glaze.addColorStop(0.94, base);
    glaze.addColorStop(1, edge);
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = highlight + "75";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10, 81);
    ctx.lineTo(10, 16);
    ctx.quadraticCurveTo(10, 10, 16, 10);
    ctx.lineTo(93, 10);
    ctx.stroke();
    ctx.strokeStyle = edge + "6c";
    ctx.beginPath();
    ctx.moveTo(37, 118);
    ctx.lineTo(110, 118);
    ctx.quadraticCurveTo(118, 118, 118, 110);
    ctx.lineTo(118, 56);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const x = 20 + (i * 37 + index * 13) % 94, y = 15 + (i * 29) % 95;
      ctx.fillStyle = i % 2 ? highlight + "34" : edge + "21";
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + i % 4, 0.7 + i % 2 * 0.5, -0.43, 0, Math.PI * 2);
      ctx.fill();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  });
  tileCache.set(setting, maps);
  return maps;
}

let cachedMoveDot: T.CanvasTexture | undefined;
export function moveDotTexture() {
  if (cachedMoveDot) return cachedMoveDot;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const shadow = ctx.createRadialGradient(32, 33, 6, 32, 33, 27);
  shadow.addColorStop(0, "rgba(25, 42, 34, 0.38)");
  shadow.addColorStop(1, "rgba(25, 42, 34, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 64, 64);

  const face = ctx.createLinearGradient(23, 19, 38, 48);
  face.addColorStop(0, "#d4f2ec");
  face.addColorStop(0.55, "#48af9d");
  face.addColorStop(1, "#0f766e");
  ctx.beginPath();
  ctx.arc(32, 31, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = "#162336";
  ctx.lineWidth = 4;
  ctx.stroke();

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.userData.shared = true;
  cachedMoveDot = map;
  return map;
}

let cachedShiftPortal: T.CanvasTexture | undefined;
export function shiftPortalTexture() {
  if (cachedShiftPortal) return cachedShiftPortal;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  // Soft interior glow that grounds the tile without cluttering the piece silhouette
  const wash = ctx.createRadialGradient(128, 128, 22, 128, 128, 114);
  wash.addColorStop(0, "rgba(255,255,255,0.04)");
  wash.addColorStop(0.58, "rgba(255,255,255,0.18)");
  wash.addColorStop(0.84, "rgba(255,255,255,0.42)");
  wash.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 256, 256);

  // Precision beveled corner brackets framing the square
  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const m = 28, leg = 38;
  for (const [cx, cy, dx, dy] of [
    [m, m, 1, 1], [256 - m, m, -1, 1], [m, 256 - m, 1, -1], [256 - m, 256 - m, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * leg, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * leg);
    ctx.stroke();
  }

  // Fine engraved clockwork inner ring & 12 horological ticks
  ctx.strokeStyle = "rgba(255,255,255,0.78)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(128, 128, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = "rgba(255,255,255,0.44)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(128, 128, 63, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2.8;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const inner = i % 3 === 0 ? 67 : 71;
    const outer = 79;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
    ctx.lineTo(128 + Math.cos(a) * outer, 128 + Math.sin(a) * outer);
    ctx.stroke();
  }

  cachedShiftPortal = new T.CanvasTexture(canvas);
  cachedShiftPortal.colorSpace = T.SRGBColorSpace;
  cachedShiftPortal.userData.shared = true;
  return cachedShiftPortal;
}

let cachedImpactFlash: T.CanvasTexture | undefined;
export function impactFlashTexture() {
  if (cachedImpactFlash) return cachedImpactFlash;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const halo = ctx.createRadialGradient(128, 128, 4, 128, 128, 122);
  halo.addColorStop(0, "rgba(255, 253, 245, 0.98)");
  halo.addColorStop(0.22, "rgba(255, 224, 162, 0.72)");
  halo.addColorStop(0.52, "rgba(249, 132, 74, 0.24)");
  halo.addColorStop(1, "rgba(249, 132, 74, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp directional light rays (anisotropic lens flare feel, no crude cartoon outline)
  for (const [angle, length, width, alpha] of [
    [0, 118, 10, 0.88],
    [Math.PI / 2, 104, 9, 0.82],
    [Math.PI / 4, 72, 6, 0.45],
    [-Math.PI / 4, 72, 6, 0.45],
  ] as const) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, `rgba(255,252,240,${alpha})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -width, length, 0);
    ctx.quadraticCurveTo(0, width, -length, 0);
    ctx.fill();
    ctx.restore();
  }

  cachedImpactFlash = new T.CanvasTexture(canvas);
  cachedImpactFlash.colorSpace = T.SRGBColorSpace;
  cachedImpactFlash.userData.shared = true;
  return cachedImpactFlash;
}

let cachedShockwave: T.CanvasTexture | undefined;
export function shockwaveRingTexture() {
  if (cachedShockwave) return cachedShockwave;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.56, "rgba(255,255,255,0.06)");
  grad.addColorStop(0.80, "rgba(255,255,255,0.48)");
  grad.addColorStop(0.90, "rgba(255,255,255,0.96)");
  grad.addColorStop(0.96, "rgba(255,255,255,0.34)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  cachedShockwave = new T.CanvasTexture(canvas);
  cachedShockwave.colorSpace = T.SRGBColorSpace;
  cachedShockwave.userData.shared = true;
  return cachedShockwave;
}

let cachedSoftSmoke: T.CanvasTexture | undefined;
export function softSmokeTexture() {
  if (cachedSoftSmoke) return cachedSoftSmoke;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  // Organic multi-lobe volumetric dust cloud (zero hard plastic edges)
  for (const [x, y, r, a] of [
    [64, 64, 48, 0.56],
    [48, 56, 36, 0.36],
    [82, 58, 34, 0.34],
    [60, 78, 34, 0.30],
    [72, 46, 28, 0.28],
  ] as const) {
    const puff = ctx.createRadialGradient(x, y, 2, x, y, r);
    puff.addColorStop(0, `rgba(255, 250, 242, ${a})`);
    puff.addColorStop(0.55, `rgba(235, 228, 220, ${a * 0.45})`);
    puff.addColorStop(1, "rgba(220, 215, 210, 0)");
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  cachedSoftSmoke = new T.CanvasTexture(canvas);
  cachedSoftSmoke.colorSpace = T.SRGBColorSpace;
  cachedSoftSmoke.userData.shared = true;
  return cachedSoftSmoke;
}

let cachedGlowDisc: T.CanvasTexture | undefined;
export function glowDiscTexture() {
  if (cachedGlowDisc) return cachedGlowDisc;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  grad.addColorStop(0.32, "rgba(255, 245, 220, 0.58)");
  grad.addColorStop(0.7, "rgba(255, 220, 175, 0.16)");
  grad.addColorStop(1, "rgba(255, 220, 175, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedGlowDisc = new T.CanvasTexture(canvas);
  cachedGlowDisc.userData.shared = true;
  return cachedGlowDisc;
}

export function sparkGeometry() {
  // Sleek velocity-oriented diamond spark streak (no chunky clipart star)
  const streak = new T.Shape();
  streak.moveTo(0, 0.16);
  streak.lineTo(0.032, 0.02);
  streak.lineTo(0, -0.14);
  streak.lineTo(-0.032, 0.02);
  streak.closePath();
  return new T.ShapeGeometry(streak);
}
