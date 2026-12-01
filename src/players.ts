import type { Color, PieceSymbol } from "chess.js";
import type { Match } from "./rules";
import type { CopyKey } from "./copy";
import { pieceIcon } from "./icons";

const startingPieces = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const pieceIcons = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };
const pieceTypes = ["q", "r", "b", "n", "p", "k"] as const;
export function drawPlayers(current: Match, side: Color, over: boolean, t: (key: CopyKey) => string, ownSide?: Color, showMaterial = true) {
  const remaining = { w: { ...startingPieces }, b: { ...startingPieces } };
  const material = { w: 0, b: 0 };
  // Account for promotions, simultaneous move pairs, and clashes.
  let moveSide: Color = "w";
  for (const entry of current.log) {
    if (entry === "SHIFT" || entry === "shift-skipped") continue;
    if (entry.startsWith("CLASH:")) continue;
    if (entry.includes(" | ")) {
      const [whiteSan, blackSan] = entry.split(" | ");
      for (const [san, c] of [[whiteSan, "w"], [blackSan, "b"]] as const) {
        const promoted = san.match(/=([QRBN])/)?.[1].toLowerCase() as PieceSymbol | undefined;
        if (promoted) {
          remaining[c].p--;
          remaining[c][promoted]++;
        }
      }
      continue;
    }
    const promoted = entry.match(/=([QRBN])/)?.[1].toLowerCase() as PieceSymbol | undefined;
    if (promoted) {
      remaining[moveSide].p--;
      remaining[moveSide][promoted]++;
    }
    moveSide = moveSide === "w" ? "b" : "w";
  }
  for (const piece of current.chess.board().flat()) {
    if (!piece) continue;
    remaining[piece.color][piece.type]--;
    material[piece.color] += pieceValues[piece.type];
  }
  for (const [color, opponent, name] of [["w", "b", "white"], ["b", "w", "black"]] as const) {
    const player = document.getElementById(`${name}-player`)!;
    player.dataset.active = String(!over && side === color);
    document.getElementById(`${name}-self`)!.hidden = color !== ownSide;
    const label = t(!over && side === color ? color === "w" ? "whiteTurn" : "blackTurn" : color === "w" ? "whiteSide" : "blackSide");
    player.setAttribute("aria-label", label);
    player.title = label;
    const advantage = document.getElementById(`advantage-${name}`)!;
    const tray = document.getElementById(`captured-${name}`)!;
    advantage.hidden = tray.hidden = !showMaterial;
    if (!showMaterial) continue;
    const lead = material[color] - material[opponent];
    advantage.textContent = lead > 0 ? `+${lead}` : "";
    const icons: HTMLElement[] = [];
    for (const piece of pieceTypes) {
      for (let i = 0; i < remaining[opponent][piece]; i++) {
        const icon = document.createElement("span");
        icon.innerHTML = pieceIcon(piece, opponent);
        icon.setAttribute("role", "img");
        icon.setAttribute("aria-label", t(piece));
        icon.title = t(piece);
        icons.push(icon);
      }
    }
    tray.replaceChildren(...icons);
    tray.dataset.capturedSide = opponent;
  }
}
