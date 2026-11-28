import * as T from "three";
import type { Piece, PieceSymbol } from "chess.js";

const flatGlyphs: Record<PieceSymbol, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };
export function flatPieceMaterial({ type, color }: Piece) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.font = '136px "Segoe UI Symbol", "DejaVu Sans", "Noto Sans Symbols 2", serif';
  const glyph = flatGlyphs[type];
  const bounds = ctx.measureText(glyph);
  const x = (160 + bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2;
  const y = (160 + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2;
  ctx.lineJoin = "round";
  ctx.lineWidth = color === "w" ? 8 : 6;
  ctx.strokeStyle = color === "w" ? "#3b2618" : "#fcf5e8";
  ctx.fillStyle = color === "w" ? "#fff8eb" : "#261f1b";
  ctx.strokeText(glyph, x, y);
  ctx.fillText(glyph, x, y);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({ map, toneMapped: false, depthWrite: false });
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

  // Tactile inlaid jade-brass pin with subtle specular highlight
  const face = ctx.createRadialGradient(28, 26, 2, 32, 31, 15);
  face.addColorStop(0, "#5ad1a0");
  face.addColorStop(0.65, "#287356");
  face.addColorStop(1, "#1b523d");
  ctx.beginPath();
  ctx.arc(32, 31, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 250, 243, 0.92)";
  ctx.lineWidth = 2.2;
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
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  // Soft radial energy bloom
  const halo = ctx.createRadialGradient(96, 96, 12, 96, 96, 94);
  halo.addColorStop(0, "rgba(255,255,255,0.06)");
  halo.addColorStop(0.56, "rgba(255,255,255,0.22)");
  halo.addColorStop(0.8, "rgba(255,255,255,0.68)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 192, 192);

  // Engraved precision horological astrolabe rings & degree ticks
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(96, 96, 78, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([10, 6]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(96, 96, 65, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineWidth = 1.6;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const inner = i % 3 === 0 ? 70 : 73.5;
    const outer = 78;
    ctx.beginPath();
    ctx.moveTo(96 + Math.cos(a) * inner, 96 + Math.sin(a) * inner);
    ctx.lineTo(96 + Math.cos(a) * outer, 96 + Math.sin(a) * outer);
    ctx.stroke();
  }

  cachedShiftPortal = new T.CanvasTexture(canvas);
  cachedShiftPortal.userData.shared = true;
  return cachedShiftPortal;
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
  const star = new T.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const radius = i % 2 ? 0.036 : 0.138;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  return new T.ShapeGeometry(star);
}
