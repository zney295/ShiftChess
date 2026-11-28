import {
  Match,
  morphedPieceType,
  movesShiftPair,
  willSquareMorph,
  type MatchState,
  type MoveInput,
} from "./rules.ts";
import type { Color, Move, PieceSymbol, Square } from "chess.js";

export type Difficulty = "easy" | "normal" | "expert";

export type BotOptions = {
  budget?: number;
  color?: Color;
  humanize?: boolean;
  random?: () => number;
};

const values: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 0,
};

// Compact 8x8 Piece-Square Tables (rank 0 = rank 1 for White; mirrored for Black)
const pstPawn = [
   0,  0,  0,  0,  0,  0,  0,  0,
   6,  8,  8,-12,-12,  8,  8,  6,
   6, -4, -6,  4,  4, -6, -4,  6,
   4,  4,  8, 22, 22,  8,  4,  4,
   8, 10, 14, 28, 28, 14, 10,  8,
  18, 20, 26, 34, 34, 26, 20, 18,
  48, 50, 50, 54, 54, 50, 50, 48,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const pstKnight = [
 -42,-30,-24,-20,-20,-24,-30,-42,
 -30,-12,  0,  6,  6,  0,-12,-30,
 -22,  4, 14, 18, 18, 14,  4,-22,
 -18,  8, 18, 24, 24, 18,  8,-18,
 -18,  6, 18, 24, 24, 18,  6,-18,
 -22,  6, 14, 18, 18, 14,  6,-22,
 -30,-12,  0,  4,  4,  0,-12,-30,
 -42,-30,-24,-20,-20,-24,-30,-42,
];

const pstBishop = [
 -18,-10,-10,-10,-10,-10,-10,-18,
 -10,  6,  0,  2,  2,  0,  6,-10,
 -10,  8, 12, 14, 14, 12,  8,-10,
 -10,  4, 14, 18, 18, 14,  4,-10,
 -10,  6, 10, 18, 18, 10,  6,-10,
 -10, 10, 12, 14, 14, 12, 10,-10,
 -10,  8,  0,  0,  0,  0,  8,-10,
 -18,-10,-10,-10,-10,-10,-10,-18,
];

const pstRook = [
   0,  0,  4, 10, 10,  4,  0,  0,
  -4,  0,  0,  4,  4,  0,  0, -4,
  -4,  0,  0,  2,  2,  0,  0, -4,
  -4,  0,  0,  2,  2,  0,  0, -4,
  -4,  0,  0,  2,  2,  0,  0, -4,
  -4,  0,  0,  2,  2,  0,  0, -4,
   8, 12, 14, 16, 16, 14, 12,  8,
   2,  4,  6,  8,  8,  6,  4,  2,
];

const pstQueen = [
 -16,-10,-10, -4, -4,-10,-10,-16,
 -10,  0,  2,  2,  2,  2,  0,-10,
 -10,  2,  8,  8,  8,  8,  2,-10,
  -4,  2,  8, 12, 12,  8,  2, -4,
  -4,  2,  8, 12, 12,  8,  2, -4,
 -10,  4,  8,  8,  8,  8,  4,-10,
 -10,  0,  4,  2,  2,  4,  0,-10,
 -16,-10,-10, -4, -4,-10,-10,-16,
];

const pstKingMid = [
  22, 32, 12, -8, -8, 12, 32, 22,
  18, 22, -4,-12,-12, -4, 22, 18,
 -12,-22,-24,-28,-28,-24,-22,-12,
 -22,-32,-34,-42,-42,-34,-32,-22,
 -30,-38,-40,-48,-48,-40,-38,-30,
 -34,-42,-44,-50,-50,-44,-42,-34,
 -38,-44,-46,-52,-52,-46,-44,-38,
 -40,-46,-48,-54,-54,-48,-46,-40,
];

const pstKingEnd = [
 -36,-24,-18,-14,-14,-18,-24,-36,
 -22,-10, -2,  2,  2, -2,-10,-22,
 -16, -2, 14, 20, 20, 14, -2,-16,
 -14,  2, 20, 28, 28, 20,  2,-14,
 -14,  2, 20, 28, 28, 20,  2,-14,
 -16, -2, 14, 20, 20, 14, -2,-16,
 -22,-10, -2,  2,  2, -2,-10,-22,
 -36,-24,-18,-14,-14,-18,-24,-36,
];

function pstBonus(type: PieceSymbol, color: Color, file: number, rank: number, endgame: boolean): number {
  const r = color === "w" ? rank : 7 - rank;
  const idx = r * 8 + file;
  switch (type) {
    case "p": return pstPawn[idx];
    case "n": return pstKnight[idx];
    case "b": return pstBishop[idx];
    case "r": return pstRook[idx];
    case "q": return pstQueen[idx];
    case "k": return endgame ? pstKingEnd[idx] : pstKingMid[idx];
  }
}

function squarePst(type: PieceSymbol, color: Color, sq: Square, endgame: boolean): number {
  return pstBonus(type, color, sq.charCodeAt(0) - 97, Number(sq[1]) - 1, endgame);
}

/**
 * Evaluates a position from `perspective` (defaults to side to move),
 * combining classical PST/structure evaluation with SHIFT horizon awareness.
 */
export function evaluatePosition(match: Match, perspective?: Color): number {
  const side = perspective ?? match.chess.turn();
  const board = match.chess.board();

  let nonPawnMaterial = 0;
  let wBishops = 0;
  let bBishops = 0;
  let wPawnMask = 0;
  let bPawnMask = 0;
  const wMaxPawnRank = [-1, -1, -1, -1, -1, -1, -1, -1];
  const bMinPawnRank = [8, 8, 8, 8, 8, 8, 8, 8];

  for (let r = 0; r < 8; r++) {
    const rank = 7 - r;
    const row = board[r];
    for (let file = 0; file < 8; file++) {
      const cell = row[file];
      if (!cell) continue;
      if (cell.type !== "p" && cell.type !== "k") nonPawnMaterial += values[cell.type];
      if (cell.type === "b") {
        if (cell.color === "w") wBishops++;
        else bBishops++;
      } else if (cell.type === "p") {
        if (cell.color === "w") {
          wPawnMask |= 1 << file;
          if (rank > wMaxPawnRank[file]) wMaxPawnRank[file] = rank;
        } else {
          bPawnMask |= 1 << file;
          if (rank < bMinPawnRank[file]) bMinPawnRank[file] = rank;
        }
      }
    }
  }

  const endgame = nonPawnMaterial <= 2600;
  let whiteScore = (wBishops >= 2 ? 30 : 0) - (bBishops >= 2 ? 30 : 0);

  for (let r = 0; r < 8; r++) {
    const rank = 7 - r;
    const row = board[r];
    for (let file = 0; file < 8; file++) {
      const cell = row[file];
      if (!cell) continue;
      let val = values[cell.type] + pstBonus(cell.type, cell.color, file, rank, endgame);

      if (cell.type === "r") {
        const friendlyPawn = (cell.color === "w" ? wPawnMask : bPawnMask) & (1 << file);
        const enemyPawn = (cell.color === "w" ? bPawnMask : wPawnMask) & (1 << file);
        if (!friendlyPawn) val += enemyPawn ? 14 : 26;
      } else if (cell.type === "p") {
        // Passed pawn detection
        const adjacentMask = ((1 << file) | (file > 0 ? 1 << (file - 1) : 0) | (file < 7 ? 1 << (file + 1) : 0));
        if (cell.color === "w") {
          if ((bPawnMask & adjacentMask) === 0 || (
            bMinPawnRank[file] <= rank &&
            (file === 0 || bMinPawnRank[file - 1] <= rank) &&
            (file === 7 || bMinPawnRank[file + 1] <= rank)
          )) {
            val += 12 + rank * 8;
          }
        } else {
          if ((wPawnMask & adjacentMask) === 0 || (
            wMaxPawnRank[file] >= rank &&
            (file === 0 || wMaxPawnRank[file - 1] >= rank) &&
            (file === 7 || wMaxPawnRank[file + 1] >= rank)
          )) {
            val += 12 + (7 - rank) * 8;
          }
        }
      }

      whiteScore += cell.color === "w" ? val : -val;
    }
  }

  // SHIFT Horizon Awareness: anticipate locked pending pairs (1-2 plies ahead)
  if (match.pending && match.pending.at > match.plies) {
    const { effect, pairs } = match.pending;
    for (const [a, b] of pairs) {
      const pA = match.chess.get(a);
      const pB = match.chess.get(b);
      if (!movesShiftPair(effect, pA, pB)) continue;

      if (effect === "slide") {
        const mover = (pA ?? pB)!;
        const fromSq = pA ? a : b;
        const toSq = pA ? b : a;
        const pstGain =
          squarePst(mover.type, mover.color, toSq, endgame) -
          squarePst(mover.type, mover.color, fromSq, endgame);
        const enemy: Color = mover.color === "w" ? "b" : "w";
        const ambushed = match.chess.isAttacked(toSq, enemy);
        const net = Math.round(pstGain * 0.7) - (ambushed ? Math.round(values[mover.type] * 0.32) : 0);
        whiteScore += mover.color === "w" ? net : -net;
      } else if (pA && pB) {
        const typeA2 = morphedPieceType(effect, pA, a, b);
        const typeB2 = morphedPieceType(effect, pB, b, a);
        const morphDeltaA = values[typeA2] - values[pA.type];
        const morphDeltaB = values[typeB2] - values[pB.type];
        const pstDeltaA =
          squarePst(typeA2, pA.color, b, endgame) - squarePst(pA.type, pA.color, a, endgame);
        const pstDeltaB =
          squarePst(typeB2, pB.color, a, endgame) - squarePst(pB.type, pB.color, b, endgame);
        const dangerA = match.chess.isAttacked(b, pA.color === "w" ? "b" : "w")
          ? Math.round(values[typeA2] * 0.24)
          : 0;
        const dangerB = match.chess.isAttacked(a, pB.color === "w" ? "b" : "w")
          ? Math.round(values[typeB2] * 0.24)
          : 0;
        const netA = morphDeltaA + Math.round(pstDeltaA * 0.65) - dangerA;
        const netB = morphDeltaB + Math.round(pstDeltaB * 0.65) - dangerB;
        whiteScore += (pA.color === "w" ? netA : -netA) + (pB.color === "w" ? netB : -netB);
      }
    }
  } else if (!match.pending && match.mode === "periodic") {
    // Zone anticipation (3-4 plies before periodic SHIFT): keep Queen slightly out of Cross-Side trap files
    const until = 20 - (match.plies % 20);
    if (until >= 3 && until <= 4) {
      for (let r = 2; r <= 5; r++) {
        for (let f = 2; f <= 5; f++) {
          const cell = board[r][f];
          if (cell?.type === "q") {
            whiteScore += cell.color === "w" ? -14 : 14;
          } else if (cell && (cell.type === "n" || cell.type === "b") && willSquareMorph(match.effect, cell, cell.square, "d4")) {
            whiteScore += cell.color === "w" ? 6 : -6;
          }
        }
      }
    }
  }

  if (match.chess.isCheck()) {
    whiteScore += match.chess.turn() === "w" ? -22 : 22;
  }

  return side === "w" ? whiteScore : -whiteScore;
}

function movePriority(move: Move, pendingSquares?: Set<string>, killerA?: string, killerB?: string): number {
  const key = move.from + move.to;
  let score = 0;
  if (move.captured) {
    score += 10000 + values[move.captured] * 10 - values[move.piece];
  }
  if (move.promotion) {
    score += 9000 + (values[move.promotion as PieceSymbol] ?? 900);
  }
  if (key === killerA) score += 8000;
  else if (key === killerB) score += 7000;
  if (pendingSquares && (pendingSquares.has(move.from) || pendingSquares.has(move.to))) {
    score += 3500;
  }
  return score;
}

function orderMoves(
  moves: Move[],
  ttMove?: string,
  pendingSquares?: Set<string>,
  killerA?: string,
  killerB?: string,
): Move[] {
  return moves.sort((a, b) => {
    const ka = a.from + a.to + (a.promotion ?? "");
    const kb = b.from + b.to + (b.promotion ?? "");
    if (ttMove) {
      if (ka === ttMove) return -1;
      if (kb === ttMove) return 1;
    }
    return (
      movePriority(b, pendingSquares, killerA, killerB) -
      movePriority(a, pendingSquares, killerA, killerB)
    );
  });
}

function crossesShiftBoundary(match: Match): boolean {
  const nextPly = match.plies + 1;
  if (match.pending && match.pending.at === nextPly) return true;
  if (!match.pending) {
    const scheduleAt = nextPly + 2;
    if (match.mode === "periodic" ? scheduleAt % 20 === 0 : scheduleAt === 24) return true;
  }
  return false;
}

function forkForShift(match: Match): Match {
  const hadShift = match.plies < 30 && match.log.includes("SHIFT");
  return Match.restore(
    {
      fen: match.chess.fen(),
      mode: match.mode,
      effect: match.effect,
      pending: match.pending ? structuredClone(match.pending) : null,
      plies: match.plies,
      log: hadShift ? ["SHIFT"] : [],
      positions: [],
    },
    () => 0.5,
  );
}

type TTEntry = {
  depth: number;
  flag: 0 | 1 | 2; // 0 = exact, 1 = lowerbound, 2 = upperbound
  score: number;
  bestMove: string;
};

/**
 * Dedicated tactical solver for Simultaneous Turns (ply 18 on Swap):
 * Evaluates secret move payoff matrix across Mutual Annihilation Clashes,
 * King Check Shield, piece evacuations, and post-turn SHIFT + Square Morph.
 */
function solveSimultaneous(
  root: Match,
  botSide: Color,
  difficulty: Difficulty,
  deadline: number,
  options?: BotOptions,
): MoveInput | null {
  const oppSide: Color = botSide === "w" ? "b" : "w";
  const pendingSet = new Set<string>(root.pending?.pairs.flat() ?? []);
  const myMoves = orderMoves(
    root.legalMovesFor(botSide).filter((m) => !m.promotion || m.promotion === "q"),
    undefined,
    pendingSet,
  );
  if (!myMoves.length) return null;

  const allOppMoves = orderMoves(
    root.legalMovesFor(oppSide).filter((m) => !m.promotion || m.promotion === "q"),
    undefined,
    pendingSet,
  );
  // Build a diverse opponent reply sample: top captures, top pending-square moves,
  // AND at least one quiet non-pending move (in case opponent keeps the SHIFT pair intact!).
  const oppCap = difficulty === "easy" ? 2 : difficulty === "normal" ? 4 : 7;
  const oppReplies: Move[] = [];
  const quietReply = allOppMoves.find(
    (m) => !m.captured && !pendingSet.has(m.from) && !pendingSet.has(m.to),
  );
  for (const m of allOppMoves) {
    if (oppReplies.length >= oppCap - (quietReply ? 1 : 0)) break;
    oppReplies.push(m);
  }
  if (quietReply && !oppReplies.includes(quietReply)) oppReplies.push(quietReply);
  if (!oppReplies.length && allOppMoves.length) oppReplies.push(allOppMoves[0]);

  const baseState: MatchState = {
    fen: root.chess.fen(),
    mode: root.mode,
    effect: root.effect,
    pending: root.pending ? structuredClone(root.pending) : null,
    plies: root.plies,
    log: root.plies < 30 && root.log.includes("SHIFT") ? ["SHIFT"] : [],
    positions: [],
  };

  const scored: { move: Move; value: number }[] = [];
  for (const myMove of myMoves) {
    if (scored.length > 0 && performance.now() >= deadline) break;
    let worst = Infinity;
    let sum = 0;
    for (const oppMove of oppReplies) {
      const sim = Match.restore(baseState, () => 0.5);
      const wInput: MoveInput =
        botSide === "w"
          ? { from: myMove.from, to: myMove.to, promotion: myMove.promotion }
          : { from: oppMove.from, to: oppMove.to, promotion: oppMove.promotion };
      const bInput: MoveInput =
        botSide === "b"
          ? { from: myMove.from, to: myMove.to, promotion: myMove.promotion }
          : { from: oppMove.from, to: oppMove.to, promotion: oppMove.promotion };
      sim.playSimultaneous(wInput, bInput);

      let evalScore: number;
      if (sim.isEnded()) {
        evalScore = sim.chess.isCheckmate()
          ? sim.chess.turn() === botSide ? -99000 : 99000
          : 0;
      } else {
        evalScore = evaluatePosition(sim, botSide);
        // Always check immediate post-SHIFT tactical recaptures (ordered MVV-LVA)
        // so pieces swapped onto en-prise squares (e.g. bxc3 winning a swapped Queen!) are seen!
        if (difficulty !== "easy") {
          const nextTurn = sim.chess.turn();
          const tactical = orderMoves(
            sim.chess
              .moves({ verbose: true })
              .filter((m) => m.captured || m.promotion),
          ).slice(0, 6);
          if (tactical.length) {
            let bestTac = evalScore;
            for (const tm of tactical) {
              sim.chess.move(tm);
              const afterTac = evaluatePosition(sim, botSide);
              sim.chess.undo();
              bestTac = nextTurn === botSide
                ? Math.max(bestTac, afterTac)
                : Math.min(bestTac, afterTac);
            }
            evalScore = bestTac;
          }
        }
      }
      if (evalScore < worst) worst = evalScore;
      sum += evalScore;
    }
    const avg = sum / oppReplies.length;
    const combined = worst * 0.45 + avg * 0.55;
    scored.push({ move: myMove, value: combined });
  }

  scored.sort((a, b) => b.value - a.value);
  let pick = scored[0].move;
  if (options?.humanize && difficulty === "easy" && scored.length > 1) {
    const rand = options.random ?? Math.random;
    const pool = scored.filter((item) => scored[0].value - item.value <= 65).slice(0, 3);
    pick = pool[Math.floor(rand() * pool.length)].move;
  }
  return { from: pick.from, to: pick.to, promotion: pick.promotion };
}

/**
 * Iterative deepening alpha-beta with fast incremental move/undo,
 * SHIFT boundary simulation, Quiescence Search, Transposition Table,
 * Killer Moves, and Simultaneous Turn solving.
 */
export function bestMove(
  state: MatchState,
  difficulty: Difficulty,
  budgetOrOptions?: number | BotOptions,
): MoveInput | null {
  const opts: BotOptions =
    typeof budgetOrOptions === "number"
      ? { budget: budgetOrOptions }
      : budgetOrOptions ?? {};
  const budget =
    opts.budget ?? { easy: 90, normal: 280, expert: 800 }[difficulty];
  const deadline = performance.now() + budget;

  const root = Match.restore(state, () => 0.5);
  if (root.isEnded()) return null;

  if (root.isSimultaneousTurn()) {
    return solveSimultaneous(
      root,
      opts.color ?? root.chess.turn(),
      difficulty,
      deadline,
      opts,
    );
  }

  const rootPendingSet = root.pending
    ? new Set<string>(root.pending.pairs.flat())
    : undefined;
  const moves = orderMoves(root.chess.moves({ verbose: true }), undefined, rootPendingSet);
  if (!moves.length) return null;

  let best = moves[0];
  let nodes = 0;
  const timeout = Symbol("timeout");
  const tt = new Map<string, TTEntry>();
  const killers: [string | undefined, string | undefined][] = Array.from(
    { length: 16 },
    () => [undefined, undefined],
  );
  const pathKeys = new Set<string>();
  for (const [key, count] of state.positions) {
    if (count >= 2) pathKeys.add(key);
  }

  const quiesce = (position: Match, alpha: number, beta: number, qDepth: number): number => {
    if ((++nodes & 7) === 0 && performance.now() >= deadline) throw timeout;
    if (position.chess.isCheckmate()) return -100000 - qDepth;
    if (
      position.chess.isStalemate() ||
      position.chess.isInsufficientMaterial() ||
      position.chess.isDrawByFiftyMoves()
    ) {
      return 0;
    }
    const standPat = evaluatePosition(position);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0 || crossesShiftBoundary(position)) return alpha;

    const captures = position.chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion);
    if (!captures.length) return alpha;
    orderMoves(captures);

    for (const move of captures) {
      // Delta pruning: skip hopeless captures unless promoting or in check
      const gain = (move.captured ? values[move.captured] : 0) + (move.promotion ? 800 : 0);
      if (standPat + gain + 180 < alpha) continue;
      position.chess.move(move);
      position.plies++;
      let val: number;
      try {
        val = -quiesce(position, -beta, -alpha, qDepth - 1);
      } finally {
        position.plies--;
        position.chess.undo();
      }
      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    }
    return alpha;
  };

  const search = (
    position: Match,
    depth: number,
    alpha: number,
    beta: number,
    plyFromRoot: number,
    useQuiesce: boolean,
    qMax: number,
  ): number => {
    if ((++nodes & 7) === 0 && performance.now() >= deadline) throw timeout;
    if (position.chess.isCheckmate()) return -100000 + plyFromRoot;
    if (
      position.chess.isStalemate() ||
      position.chess.isInsufficientMaterial() ||
      position.chess.isDrawByFiftyMoves()
    ) {
      return 0;
    }

    const posKey = `${position.chess.fen().split(" ").slice(0, 4).join(" ")}|${
      position.mode === "periodic" ? position.plies % 20 : Math.max(0, 24 - position.plies)
    }|${position.pending ? position.pending.pairs.flat().join("") : ""}`;
    if (plyFromRoot > 0 && pathKeys.has(posKey)) return 0;

    if (depth <= 0) {
      return useQuiesce ? quiesce(position, alpha, beta, qMax) : evaluatePosition(position);
    }

    const origAlpha = alpha;
    const hit = useQuiesce ? tt.get(posKey) : undefined;
    if (hit && hit.depth >= depth) {
      if (hit.flag === 0) return hit.score;
      if (hit.flag === 1) alpha = Math.max(alpha, hit.score);
      else if (hit.flag === 2) beta = Math.min(beta, hit.score);
      if (alpha >= beta) return hit.score;
    }

    const legal = position.chess.moves({ verbose: true });
    if (!legal.length) return 0;

    const pendingSet = position.pending
      ? new Set<string>(position.pending.pairs.flat())
      : undefined;
    const [kA, kB] = killers[plyFromRoot] ?? [undefined, undefined];
    orderMoves(legal, hit?.bestMove, pendingSet, kA, kB);

    const crossesShift = crossesShiftBoundary(position);
    pathKeys.add(posKey);
    let value = -Infinity;
    let bestKey = "";

    try {
      for (const move of legal) {
        let scoreVal: number;
        if (crossesShift) {
          const child = forkForShift(position);
          child.play(move.from, move.to, move.promotion);
          child.settle();
          if (child.isSimultaneousTurn()) {
            // Approaching Simultaneous Turn inside search tree: evaluate SHIFT-aware static state
            scoreVal = -evaluatePosition(child);
          } else {
            scoreVal = -search(child, depth - 1, -beta, -alpha, plyFromRoot + 1, useQuiesce, qMax);
          }
        } else {
          position.chess.move(move);
          position.plies++;
          try {
            scoreVal = -search(position, depth - 1, -beta, -alpha, plyFromRoot + 1, useQuiesce, qMax);
          } finally {
            position.plies--;
            position.chess.undo();
          }
        }

        if (scoreVal > value) {
          value = scoreVal;
          bestKey = move.from + move.to + (move.promotion ?? "");
        }
        if (value > alpha) alpha = value;
        if (alpha >= beta) {
          if (!move.captured && !move.promotion && killers[plyFromRoot]) {
            const mKey = move.from + move.to;
            if (killers[plyFromRoot][0] !== mKey) {
              killers[plyFromRoot][1] = killers[plyFromRoot][0];
              killers[plyFromRoot][0] = mKey;
            }
          }
          break;
        }
      }
    } finally {
      pathKeys.delete(posKey);
    }

    if (useQuiesce && tt.size < 32768) {
      const flag: 0 | 1 | 2 = value <= origAlpha ? 2 : value >= beta ? 1 : 0;
      tt.set(posKey, { depth, flag, score: value, bestMove: bestKey });
    }
    return value;
  };

  const maxDepth = difficulty === "easy" ? 1 : difficulty === "normal" ? 4 : 6;
  const qMax = difficulty === "normal" ? 2 : 4;
  let rootScores: { move: Move; value: number }[] = [];

  for (let depth = 1; depth <= maxDepth; depth++) {
    const useQuiesce = depth >= 2;
    let candidate = best;
    let high = -Infinity;
    const iterationScores: { move: Move; value: number }[] = [];
    const rootCrossesShift = crossesShiftBoundary(root);

    try {
      const orderedRoot = [best, ...moves.filter((item) => item !== best)];
      for (const move of orderedRoot) {
        if (performance.now() >= deadline) throw timeout;
        let value: number;
        if (rootCrossesShift) {
          const child = forkForShift(root);
          child.play(move.from, move.to, move.promotion);
          child.settle();
          value = child.isSimultaneousTurn()
            ? -evaluatePosition(child)
            : -search(child, depth - 1, -Infinity, -high, 1, useQuiesce, qMax);
        } else {
          root.chess.move(move);
          root.plies++;
          try {
            value = -search(root, depth - 1, -Infinity, -high, 1, useQuiesce, qMax);
          } finally {
            root.plies--;
            root.chess.undo();
          }
        }
        if (performance.now() >= deadline) throw timeout;
        iterationScores.push({ move, value });
        if (value > high) {
          high = value;
          candidate = move;
        }
        if (high >= 99900) break;
      }
      best = candidate;
      rootScores = iterationScores;
      if (high >= 99900) break;
    } catch (error) {
      if (error !== timeout) throw error;
      break;
    }
  }

  // Natural opening/easy variety when invoked by live BotPlayer (kept deterministic for unit tests)
  if (opts.humanize && rootScores.length > 1) {
    const rand = opts.random ?? Math.random;
    rootScores.sort((a, b) => b.value - a.value);
    const topVal = rootScores[0].value;
    if (topVal < 90000) {
      const windowCp =
        difficulty === "easy" ? 55 : difficulty === "normal" && state.plies < 10 ? 16 : 0;
      if (windowCp > 0) {
        const near = rootScores
          .filter((entry) => topVal - entry.value <= windowCp)
          .slice(0, difficulty === "easy" ? 3 : 2);
        best = near[Math.floor(rand() * near.length)].move;
      }
    }
  }

  return { from: best.from, to: best.to, promotion: best.promotion };
}
