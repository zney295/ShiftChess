import type { Square } from "chess.js";
import type { CopyKey } from "./copy";
import {
  classifyShiftPair,
  movesShiftPair,
  shiftZonePreview,
  willSquareMorph,
  type Match,
  type Shift,
} from "./rules";
import { pieceIcons } from "./players";
import { icons } from "./icons";

export function drawShift(
  match: Match,
  t: (key: CopyKey) => string,
  message: CopyKey | undefined,
  pending: Shift | null,
  over: boolean,
  beforeShift?: ReturnType<Match["chess"]["board"]>,
  singleShift = false,
) {
  const { chess, plies, effect, mode: timing } = match;
  const complete = singleShift && !pending && !beforeShift;
  const event = document.getElementById("event")!;
  const panel = event.parentElement!;
  const simultaneous = !beforeShift && !over && match.isSimultaneousTurn();
  const zone = !beforeShift && !over && !pending ? shiftZonePreview(match) : null;
  panel.dataset.effect = effect;
  panel.dataset.phase = beforeShift
    ? "active"
    : simultaneous
      ? "simultaneous"
      : pending && !over
        ? "pending"
        : zone
          ? "zone"
          : "idle";
  event.replaceChildren();
  const effectLabel = t(effect);
  const heading = "SHIFT · " + effectLabel;
  document.getElementById("shift-heading")!.textContent = heading;
  const symbolEl = panel.querySelector(".shift-symbol");
  if (symbolEl) {
    symbolEl.innerHTML =
      effect === "slide" ? icons.slideArrow : effect === "double" ? icons.shiftGrid : icons.swapArrows;
  }
  const cycle = timing === "periodic" ? 20 : 24;
  const until = pending
    ? pending.at - plies
    : timing === "periodic"
      ? cycle - (plies % cycle)
      : cycle - plies;
  const tickCount = Math.min(cycle, Math.max(0, cycle - until));
  const pips = document.getElementById("shift-pips")!;
  const totalPips = pips.children.length;
  const charged = Math.floor((totalPips * tickCount) / cycle);
  const progress = over
    ? 0
    : beforeShift || complete
      ? totalPips
      : Math.min(totalPips, Math.max(0, charged));
  const countdown = over
    ? t("finished")
    : beforeShift
      ? t("shifting")
      : complete || until <= 0
        ? t("lateDone")
        : t(pending ? (until === 1 ? "oneMove" : "manyMoves") : "nextShift")
          .replace("{n}", String(until));
  const tickTooltip = t("tickProgress").replace("{n}", String(over ? 0 : beforeShift || complete ? cycle : tickCount));
  pips.setAttribute("aria-valuenow", String(progress));
  pips.setAttribute("aria-valuetext", countdown);
  pips.title = tickTooltip;
  const info = document.getElementById("shift-info")!;
  info.setAttribute("aria-label", `${t("sharedShift")} · ${effectLabel}`);
  info.title = `${heading} · ${countdown} · ${tickTooltip}`;
  const countdownEl = document.getElementById("shift-countdown");
  if (countdownEl) countdownEl.textContent = countdown;
  for (let i = 0; i < totalPips; i++) {
    const pip = pips.children[i];
    pip.classList.toggle("filled", i < progress);
    pip.classList.toggle("next", i === progress && (Boolean(pending) || Boolean(zone) || simultaneous) && !over);
  }
  if (pending && !over) {
    pending.pairs.forEach(([a, b], i) => {
      const getPiece = (square: Square) =>
        beforeShift
          ? beforeShift[8 - Number(square[1])][square.charCodeAt(0) - 97]
          : chess.get(square);
      const first = getPiece(a);
      const second = getPiece(b);
      if (
        beforeShift &&
        !movesShiftPair(pending.effect, first ?? undefined, second ?? undefined)
      )
        return;
      const blocked =
        pending.effect === "slide" &&
        !movesShiftPair("slide", first ?? undefined, second ?? undefined);
      const arrow = blocked
        ? " · "
        : Boolean(first) !== Boolean(second)
          ? first
            ? " → "
            : " ← "
          : " ⇄ ";
      const firstMorph = Boolean(first && willSquareMorph(pending.effect, first, a, b));
      const secondMorph = Boolean(second && willSquareMorph(pending.effect, second, b, a));

      const mark = document.createElement("span");
      mark.className = i ? "pair alternate" : "pair";
      if (firstMorph || secondMorph) mark.dataset.morph = "true";

      const keyBadge = document.createElement("b");
      keyBadge.className = "pair-key";
      keyBadge.textContent = i ? "B" : "A";

      const coords = document.createElement("span");
      coords.className = "pair-coords";
      const leftLabel = first ? `${pieceIcons[first.type]}${a}` : a;
      const rightLabel = second ? `${pieceIcons[second.type]}${b}` : b;
      coords.textContent = `${leftLabel}${arrow}${rightLabel}`;
      mark.append(keyBadge, coords);

      if (firstMorph || secondMorph) {
        const morphBadge = document.createElement("em");
        morphBadge.className = "pair-morph";
        morphBadge.textContent = "♞⇄♝";
        morphBadge.title = t("shiftMorphedTitle");
        mark.append(morphBadge);
      } else if (blocked) {
        const blockedNote = document.createElement("em");
        blockedNote.className = "pair-blocked";
        blockedNote.textContent = "×";
        blockedNote.title = t("slideBlocked");
        mark.append(blockedNote);
      }
      event.append(mark);
    });
    if (!beforeShift && pending.pairs.length === 1 && pending.effect !== "slide") {
      const [a, b] = pending.pairs[0];
      const kind = classifyShiftPair(chess, a, b);
      if (kind !== "slide") {
        const tag = document.createElement("span");
        tag.className = "shift-kind-tag";
        tag.dataset.kind = kind;
        tag.textContent = t(kind === "cross-side" ? "crossSideTag" : "intraSideTag");
        event.append(tag);
      }
    }
    return;
  }
  if (zone) {
    const tag = document.createElement("span");
    tag.className = "shift-kind-tag shift-zone-tag";
    tag.textContent = t("zoneApproaching");
    event.append(tag);
  }
  if (message && !over && !complete) {
    const note = document.createElement("span");
    note.className = "shift-status-note";
    note.textContent = t(message);
    event.append(note);
  }
}
