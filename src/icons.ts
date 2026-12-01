import type { Color, PieceSymbol } from "chess.js";

const uiIcon = (body: string) =>
  `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  playArrow: uiIcon('<path d="M4 12h15m-6-6 6 6-6 6"/>'),
  settings: uiIcon('<path d="M4 7h4m6 0h6M4 17h8m6 0h2"/><circle cx="11" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>'),
  history: uiIcon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.7 2.4"/>'),
  menu: uiIcon('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  sound: uiIcon('<path d="M3.5 9h4.2l5-4v14l-5-4H3.5z"/><path class="sound-wave" d="M16 9a4.2 4.2 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12"/><path class="sound-muted" d="m16.3 9.5 5 5m0-5-5 5"/>'),
  fullscreen: uiIcon('<path class="enter-fullscreen" d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><path class="exit-fullscreen" d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>'),
  sidebar: uiIcon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path class="sidebar-expanded" d="M14.5 5v14m3-10v.5m0 3.5v.5"/><path class="sidebar-collapsed" d="M16 12H9m3-3-3 3 3 3"/>'),
  shiftGrid: uiIcon('<rect x="3.5" y="3.5" width="7" height="7" rx="1.55"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.55"/><path d="M14 6.5h4.5V11M10 17.5H5.5V13"/>'),
  shield: uiIcon('<path d="M12 3 5 6v5c0 4.7 2.9 8 7 10 4.1-2 7-5.3 7-10V6z"/><path d="m9.1 12 2.1 2.2 4-4.3"/>'),
  swapArrows: uiIcon('<path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"/>'),
  slideArrow: uiIcon('<path d="M8 12h12m-5-5 5 5-5 5M4 12h.5"/>'),
  clashBurst: uiIcon('<path d="m13 2-8 12h6l-1 8 9-12h-6z"/>'),
  inspect: uiIcon('<path d="M3 12s3.7-6 9-6 9 6 9 6-3.7 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.65"/>'),
};

export const piecePalette = {
  w: { body: "#f5ebd4", trim: "#cf8734", base: "#74624c", ink: "#4a3f32" },
  b: { body: "#394868", trim: "#d0dcf0", base: "#222c42", ink: "#1a2235" },
} as const;

export const pieceFoot = "M15 52h34q5 0 5 4v1q0 3-4 3H14q-4 0-4-3v-1q0-4 5-4z";
type PieceArt = { body: string; trim: string; cut?: string };
// The DOM board, WebGL 2D mode and rule examples use the same silhouettes.
export const pieceArt: Record<PieceSymbol, PieceArt> = {
  p: {
    body: "M15 52q10-4 11-18a11 11 0 1 1 12 0q1 14 11 18z",
    trim: "M22 36q0-3 4-3h12q4 0 4 3t-4 3H26q-4 0-4-3z",
  },
  r: {
    body: "M15 52q5-2 6-9l2-17-8-5V11q0-2 2-2h6v7h5V9h8v7h5V9h6q2 0 2 2v10l-8 5 2 17q1 7 6 9z",
    trim: "M21 23h22l-2 5H23z",
  },
  n: {
    body: "M14 52q7-5 8-12l2-10-5 5q-4 3-8-1l-2-3q-2-3 2-7l11-9 3-9q1-2 3 0l5 5q16 1 17 19l-2 14q-1 5 4 8z",
    trim: "M19 45h30l1 5H16z",
    cut: "M34 15q10 5 10 16",
  },
  b: {
    body: "M15 52q10-4 10-18-6-4-6-10 0-7 10-15l1-2a4 4 0 1 1 4 0l1 2q10 8 10 15 0 6-6 10 0 14 10 18z",
    trim: "M21 33q0-2 3-2h16q3 0 3 2t-3 3H24q-3 0-3-3z",
    cut: "m27 21 9-8",
  },
  q: {
    body: "M15 52q10-4 11-17l-6-4-6-14 8 5-1-11 7 8V7l4 10 4-10v12l7-8-1 11 8-5-6 14-6 4q1 13 11 17z",
    trim: "M21 31q11 1 22 0l-5 5H26z M16 17a2 2 0 0 0-4 0 2 2 0 0 0 4 0z M23 11a2 2 0 0 0-4 0 2 2 0 0 0 4 0z M30 7a2 2 0 0 0-4 0 2 2 0 0 0 4 0z M38 7a2 2 0 0 0-4 0 2 2 0 0 0 4 0z M45 11a2 2 0 0 0-4 0 2 2 0 0 0 4 0z M52 17a2 2 0 0 0-4 0 2 2 0 0 0 4 0z",
  },
  k: {
    body: "M14 52q10-4 11-15l-7-5-3-10q-1-3 3-3l10 2v-6h-8V9h8V3h8v6h8v6h-8v6l10-2q4 0 3 3l-3 10-7 5q1 11 11 15z",
    trim: "M21 31q11 2 22 0l-5 5H26z",
  },
};

export function pieceIcon(type: PieceSymbol, color: Color, className = "piece-icon") {
  const art = pieceArt[type], palette = piecePalette[color];
  return `<svg class="${className}" viewBox="0 0 64 64" aria-hidden="true" stroke="${palette.ink}" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round"><path d="${art.body}" fill="${palette.body}"/><path d="${art.trim}" fill="${palette.trim}"/><path d="${pieceFoot}" fill="${palette.base}"/>${art.cut ? `<path d="${art.cut}" fill="none" stroke="${color === "w" ? palette.ink : palette.trim}"/>` : ""}</svg>`;
}
