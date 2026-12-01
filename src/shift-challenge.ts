import type { MatchState, MoveInput } from "./rules";

export const shiftChallenge = {
  start: {
    fen: "3r3k/4q3/8/6b1/8/8/8/1N1R2K1 w - - 0 10",
    mode: "periodic",
    effect: "swap",
    pending: { pairs: [["b1", "g5"]], at: 20, effect: "swap" },
    plies: 18,
    log: [],
    positions: [],
  },
  reply: { from: "d8", to: "d4" },
  capture: { from: "g5", to: "e7" },
} satisfies { start: MatchState; reply: MoveInput; capture: MoveInput };
