import { Chess } from "chess.js";
import type { GameAudio } from "./audio";
import { shiftedPosition, type Shift } from "./rules";
import type { CameraShot, Stage } from "./stage";

export const cinematicPosition = "2r3k1/5ppp/8/1Q6/8/8/5PPP/4R1K1 w - - 0 1";
export const previewPosition = "rnbq1rk1/2p1bppp/p2p1n2/1p2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 1 10";
const shift: Shift = { at: 6, effect: "slide", pairs: [["b5", "e5"]] };
export const cinematicShot: CameraShot = {
  from: [7.2, 11.8, 9.4], to: [4.2, 9.9, 8.6],
  target: [0.15, 0.16, 0.10],
  fov: 38, fovTo: 35, ease: "inout", duration: 1650,
};
const wideShot = cinematicShot;
const shiftShot: CameraShot = {
  from: [-4.6, 4.9, 4.3], to: [-0.4, 4.35, 3.8],
  target: [-1.85, 0.44, -0.52], targetTo: [-0.45, 0.48, -0.58],
  fov: 34, fovTo: 31, ease: "out", duration: 960,
};
const moves = [
  { san: "Qe8+", wait: 880,
    shot: {
      from: [-2.1, 4.3, 2.6], to: [0.55, 4.1, 0.95],
      target: [0.45, 0.62, -1.85], targetTo: [0.68, 0.68, -2.85],
      fov: 35, fovTo: 32, ease: "out", duration: 820,
    } },
  { san: "Rxe8", wait: 680,
    shot: {
      from: [1.3, 4.1, 0.85], to: [-1.15, 3.55, 0.15],
      target: [-0.3, 0.68, -3.2], targetTo: [0.35, 0.72, -3.45],
      fov: 33, fovTo: 31, ease: "out", duration: 740,
    } },
  { san: "Rxe8#", wait: 1300,
    shot: {
      from: [1.15, 6.8, 4.2], to: [0.85, 5.45, 2.55],
      target: [0.75, 0.56, -1.2], targetTo: [0.65, 0.68, -2.9],
      fov: 36, fovTo: 31, ease: "inout", duration: 860,
    } },
] satisfies { san: string; wait: number; shot: CameraShot }[];
const mateShot: CameraShot = {
  from: [3.9, 3.05, 0.95], to: [3.15, 2.55, 0.18],
  target: [1.35, 0.78, -3.35], targetTo: [1.55, 0.88, -3.5],
  fov: 32, fovTo: 28, ease: "out", duration: 820,
};

function hold(signal: AbortSignal, ms: number) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timeout);
      reject(signal.reason);
    };
    const timeout = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function playScene(stage: Stage, signal: AbortSignal, reveal: () => void, audio?: GameAudio) {
  const chess = new Chess(cinematicPosition);
  stage.indicate(null);
  stage.sync(chess.board());
  stage.setShot(wideShot);
  reveal();
  audio?.filmCue("opening");
  await hold(signal, 1710);

  stage.setShot(shiftShot);
  stage.indicate(shift);
  audio?.filmCue("shift");
  await hold(signal, 780);
  const shifted = shiftedPosition(chess, shift);
  if (!shifted) throw new Error("The cinematic SHIFT position is invalid");
  audio?.shiftExecute();
  await stage.shift(shift, pair => audio?.shiftLand(pair));
  signal.throwIfAborted();
  chess.load(shifted);
  stage.sync(chess.board());
  stage.indicate(null);
  await hold(signal, 300);

  for (const beat of moves) {
    const move = chess.move(beat.san);
    stage.setShot(beat.shot);
    audio?.filmCue("cut");
    await hold(signal, 300);
    await stage.move(move, () => {
      if (!audio) return;
      audio.move(Boolean(move.captured), move.piece);
      if (chess.isCheckmate()) audio.filmCue("mate");
      else if (chess.isCheck()) audio.check();
    });
    signal.throwIfAborted();
    stage.sync(chess.board());
    stage.indicate(null, undefined, [], chess.isCheck() ? "g8" : undefined, move);
    if (chess.isCheckmate()) stage.setShot(mateShot);
    await hold(signal, beat.wait);
  }
}

export async function loopLobbyCinematic(
  stage: Stage, signal: AbortSignal, setFaded: (faded: boolean) => void, audio?: GameAudio,
) {
  while (!signal.aborted) {
    await playScene(stage, signal, () => setFaded(false), audio);
    setFaded(true);
    await hold(signal, 460);
  }
}
