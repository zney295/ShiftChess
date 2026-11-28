import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../src/rules.ts";
import { bestMove } from "../src/bot.ts";

test("snapshot keeps announced SHIFT, clocks and repetition state", () => {
  const match = new Match("periodic", "double", () => 0);
  for (const [a, b] of [
    ["e2", "e4"],
    ["e7", "e5"],
    ["g1", "f3"],
    ["b8", "c6"],
  ]) {
    match.play(a, b);
    match.settle();
  }
  const restored = Match.restore(match.snapshot(), () => 0);
  assert.deepEqual(restored.snapshot(), match.snapshot());
  match.play("b1", "c3");
  match.settle();
  restored.play("b1", "c3");
  restored.settle();
  match.play("g8", "f6");
  restored.play("g8", "f6");
  assert.deepEqual(restored.settle(), match.settle());
  assert.equal(restored.chess.fen(), match.chess.fen());
});
test("bot finds mate and returns a legal move without mutating match", () => {
  const match = new Match("periodic", "swap");
  match.chess.load("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1");
  const state = match.snapshot(),
    move = bestMove(state, "normal", 1000);
  assert.deepEqual(match.snapshot(), state);
  match.play(move.from, move.to, move.promotion);
  assert.equal(match.chess.isCheckmate(), true);
});

test("interrupted deeper search keeps the last complete iteration", (t) => {
  const state = new Match("periodic", "swap").snapshot();
  const shallow = bestMove(state, "easy", 10000);
  let checks = 0;
  t.mock.method(performance, "now", () => ++checks <= 47 ? 0 : 100);
  assert.deepEqual(bestMove(state, "expert", 50), shallow);
  assert.ok(checks > 47);
});

test("quiescence search avoids hanging Queen on a defended pawn", () => {
  const match = new Match("periodic", "swap");
  // White Queen on d4 can capture pawn on d5, which is defended by Black pawn on e6
  match.chess.load("4k3/8/4p3/3p4/3Q4/8/8/4K3 w - - 0 1");
  const move = bestMove(match.snapshot(), "normal", 300);
  assert.ok(move);
  assert.notEqual(`${move.from}${move.to}`, "d4d5");
});

test("bot simultaneous solver evacuates endangered Queen and avoids losing path-crossing clashes", () => {
  // 1. Black evacuates Queen from d8 because after ply-20 swap onto c3 it is White's turn (b2xc3 wins Queen!)
  const match = new Match("periodic", "swap");
  match.chess.load("r1bqk2r/ppp1bppp/2np1n2/4p3/4P3/2NP1N2/PPP2PPP/R1BQ1RK1 w kq - 0 10");
  match.plies = 18;
  match.pending = { at: 20, effect: "swap", pairs: [["c3", "d8"]] };
  assert.equal(match.isSimultaneousTurn(), true);

  const blackReply = bestMove(match.snapshot(), "normal", { budget: 350, color: "b" });
  assert.ok(blackReply);
  assert.equal(blackReply.from, "d8");

  // 2. White avoids sliding Queen a4->e4/h4 across Black Rook's d8->d2 capture path (crossing at d4 = losing Q-for-R clash!)
  const clashTrap = new Match("periodic", "swap");
  clashTrap.chess.load("3r2k1/pp3ppp/8/8/Q6p/8/PP1N1PPP/4R1K1 w - - 0 10");
  clashTrap.plies = 18;
  clashTrap.pending = { at: 20, effect: "swap", pairs: [["e1", "d8"]] };
  const whiteSafe = bestMove(clashTrap.snapshot(), "normal", { budget: 350, color: "w" });
  assert.ok(whiteSafe);
  assert.notEqual(`${whiteSafe.from}${whiteSafe.to}`, "a4h4");
});
