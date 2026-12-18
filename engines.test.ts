import assert from "node:assert/strict";
import {
  applyChessMove,
  buildChessPgn,
  chooseChessAiMove,
  createInitialChessState,
  getChessBoard,
  getChessLegalMoves,
  getChessStatus,
  INITIAL_CHESS_FEN,
  validateFen,
} from "./src/engines/chess";
import {
  applyCheckersMove,
  chooseCheckersAiTurn,
  createInitialCheckersState,
  deserializeCheckersState,
  getCheckersLegalMoves,
  getCheckersStatus,
  serializeCheckersState,
  type CheckersBoard,
  type CheckersState,
} from "./src/engines/checkers";
import { calculateElo } from "./src/lib/elo";
import { buildMovePairs } from "./src/lib/move-pairs";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log("=== Chess Engine Tests ===");

test("initial position has 20 legal moves for White", () => {
  const moves = getChessLegalMoves(INITIAL_CHESS_FEN);
  assert.equal(moves.length, 20);
  const st = getChessStatus(INITIAL_CHESS_FEN);
  assert.equal(st.turn, "w");
  assert.equal(st.isGameOver, false);
});

test("rejects illegal chess move", () => {
  const res = applyChessMove(INITIAL_CHESS_FEN, { from: "e2", to: "e5" });
  assert.equal(res.valid, false);
});

test("board piece colors match FEN after 1.d4 f5 (no color inversion)", () => {
  const init = createInitialChessState();
  let fen = init.fen;
  let hist = init.positionHistory;
  const sans: string[] = [];
  for (const m of [
    { from: "d2", to: "d4" },
    { from: "f7", to: "f5" },
  ]) {
    const r = applyChessMove(fen, m, hist);
    assert.equal(r.valid, true);
    sans.push(r.san!);
    fen = r.fen;
    hist = r.positionHistory;
  }
  assert.deepEqual(sans, ["d4", "f5"]);
  assert.equal(fen.split(" ")[1], "w", "White to move after 1.d4 f5");
  // Correct FEN clears f7 (the reported buggy app kept 9 black pawns)
  assert.equal(
    fen,
    "rnbqkbnr/ppppp1pp/8/5p2/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2"
  );

  const board = getChessBoard(fen);
  // row 0 = rank 8; d4 -> [4][3], f5 -> [3][5]
  assert.deepEqual(board[4][3], { square: "d4", type: "p", color: "w" });
  assert.deepEqual(board[3][5], { square: "f5", type: "p", color: "b" });
  assert.equal(board[6][3], null, "d2 must be empty");
  assert.equal(board[1][5], null, "f7 must be empty");
  // Back ranks keep their original colors
  assert.equal(board[0][0]?.color, "b", "a8 black rook");
  assert.equal(board[7][0]?.color, "w", "a1 white rook");
});

test("detects Fool's Mate checkmate", () => {
  const init = createInitialChessState();
  let fen = init.fen;
  let hist = init.positionHistory;
  for (const m of [
    { from: "f2", to: "f3" },
    { from: "e7", to: "e5" },
    { from: "g2", to: "g4" },
    { from: "d8", to: "h4" },
  ]) {
    const r = applyChessMove(fen, m, hist);
    assert.equal(r.valid, true);
    fen = r.fen;
    hist = r.positionHistory;
  }
  const st = getChessStatus(fen, hist);
  assert.equal(st.isCheckmate, true);
  assert.equal(st.result, "BLACK_WIN");
  assert.equal(st.endReason, "checkmate");
});

test("supports kingside castling", () => {
  const fen = "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1";
  const res = applyChessMove(fen, { from: "e1", to: "g1" });
  assert.equal(res.valid, true);
  assert.equal(res.san, "O-O");
});

test("supports en passant capture", () => {
  const fen = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
  const res = applyChessMove(fen, { from: "e5", to: "d6" });
  assert.equal(res.valid, true);
  assert.equal(res.captured, "p");
});

test("supports pawn promotion", () => {
  const fen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
  const res = applyChessMove(fen, { from: "a7", to: "a8", promotion: "q" });
  assert.equal(res.valid, true);
  assert.equal(res.promotion, "q");
  assert.ok(res.san?.includes("=Q"));
});

test("detects stalemate", () => {
  const fen = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1";
  const st = getChessStatus(fen);
  assert.equal(st.isStalemate, true);
  assert.equal(st.result, "DRAW");
});

test("detects insufficient material", () => {
  const st = getChessStatus("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
  assert.equal(st.isInsufficientMaterial, true);
  assert.equal(st.result, "DRAW");
});

test("detects 50-move rule", () => {
  const st = getChessStatus("4k3/8/8/8/8/8/4R3/4K3 w - - 100 60");
  assert.equal(st.isFiftyMoveRule, true);
  assert.equal(st.result, "DRAW");
});

test("detects threefold repetition from positionHistory", () => {
  const init = createInitialChessState();
  let fen = init.fen;
  let hist = init.positionHistory;
  const seq = [
    { from: "g1", to: "f3" },
    { from: "g8", to: "f6" },
    { from: "f3", to: "g1" },
    { from: "f6", to: "g8" },
    { from: "g1", to: "f3" },
    { from: "g8", to: "f6" },
    { from: "f3", to: "g1" },
    { from: "f6", to: "g8" },
  ];
  for (const m of seq) {
    const r = applyChessMove(fen, m, hist);
    fen = r.fen;
    hist = r.positionHistory;
  }
  const st = getChessStatus(fen, hist);
  assert.equal(st.isThreefoldRepetition, true);
  assert.equal(st.result, "DRAW");
});

test("validates FEN & builds PGN", () => {
  assert.equal(validateFen("invalid-fen").valid, false);
  const pgn = buildChessPgn({
    moves: [{ notation: "e4" }, { notation: "e5" }],
    result: "DRAW",
  });
  assert.ok(pgn.includes("1. e4 e5 1/2-1/2"));
});

test("Chess AI returns a legal move on all 3 difficulties", () => {
  for (const d of ["EASY", "MEDIUM", "HARD"] as const) {
    const mv = chooseChessAiMove(INITIAL_CHESS_FEN, d);
    assert.ok(mv);
    const res = applyChessMove(INITIAL_CHESS_FEN, mv!);
    assert.equal(res.valid, true);
  }
});

console.log("\n=== Russian Draughts 8x8 Engine Tests ===");

function emptyBoard(): CheckersBoard {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

function makeState(board: CheckersBoard, turn: "w" | "b" = "w"): CheckersState {
  return {
    variant: "RUSSIAN_8X8",
    board,
    turn,
    pendingChain: null,
    kingOnlyHalfMoves: 0,
    positionHistory: [],
    moveNumber: 1,
  };
}

test("initial board has 12 white & 12 black pieces and 7 opening moves", () => {
  const s = createInitialCheckersState();
  const st = getCheckersStatus(s);
  assert.equal(st.whiteCount, 12);
  assert.equal(st.blackCount, 12);
  assert.equal(getCheckersLegalMoves(s).length, 7);
});

test("enforces mandatory capture over quiet move", () => {
  const b = emptyBoard();
  b[5][2] = { color: "w", king: false }; // c3
  b[4][3] = { color: "b", king: false }; // d4
  b[5][0] = { color: "w", king: false }; // a3 (quiet move blocked by mandatory capture)
  const s = makeState(b, "w");
  const quiet = applyCheckersMove(s, { from: "a3", to: "b4" });
  assert.equal(quiet.valid, false);
  const cap = applyCheckersMove(s, { from: "c3", to: "e5" });
  assert.equal(cap.valid, true);
  assert.equal(cap.turnCompleted, true);
});

test("allows regular man backward capture (Russian Draughts rule)", () => {
  const b = emptyBoard();
  b[3][2] = { color: "w", king: false }; // c5
  b[4][3] = { color: "b", king: false }; // d4 (behind white man)
  const s = makeState(b, "w");
  const res = applyCheckersMove(s, { from: "c5", to: "e3" });
  assert.equal(res.valid, true);
  assert.equal(res.status.blackCount, 0);
  assert.equal(res.status.result, "WHITE_WIN");
});

test("handles multi-jump chain and Turkish-strike removal", () => {
  const b = emptyBoard();
  b[5][2] = { color: "w", king: false }; // c3
  b[4][3] = { color: "b", king: false }; // d4
  b[2][5] = { color: "b", king: false }; // f6
  const s = makeState(b, "w");

  const step1 = applyCheckersMove(s, { from: "c3", to: "e5" });
  assert.equal(step1.valid, true);
  assert.equal(step1.turnCompleted, false);
  assert.equal(step1.state.pendingChain?.activeSquare, "e5");
  // d4 still physically present on board as Turkish-strike blocker until chain ends
  assert.ok(step1.state.board[4][3] !== null);

  const step2 = applyCheckersMove(step1.state, { from: "e5", to: "g7" });
  assert.equal(step2.valid, true);
  assert.equal(step2.turnCompleted, true);
  assert.equal(step2.state.board[4][3], null);
  assert.equal(step2.state.board[2][5], null);
  assert.equal(step2.notation, "c3:e5:g7");
});

test("mid-chain promotion to flying King (Dama) continues capturing as King", () => {
  const b = emptyBoard();
  b[2][1] = { color: "w", king: false }; // b6
  b[1][2] = { color: "b", king: false }; // c7 -> jump to d8 (promotes!)
  b[2][5] = { color: "b", king: false }; // f6 -> reachable by flying king from d8 along d8-h4 diagonal!
  const s = makeState(b, "w");

  const step1 = applyCheckersMove(s, { from: "b6", to: "d8" });
  assert.equal(step1.valid, true);
  assert.equal(step1.promoted, true);
  assert.equal(step1.turnCompleted, false, "must continue capturing as flying king");
  assert.equal(step1.state.board[0][3]?.king, true);

  const step2 = applyCheckersMove(step1.state, { from: "d8", to: "h4" });
  assert.equal(step2.valid, true);
  assert.equal(step2.turnCompleted, true);
  assert.equal(step2.status.blackCount, 0);
});

test("flying King moves and captures across multiple empty squares", () => {
  const b = emptyBoard();
  b[7][0] = { color: "w", king: true }; // a1
  b[4][3] = { color: "b", king: false }; // d4
  const s = makeState(b, "w");
  const legal = getCheckersLegalMoves(s, "a1").map((m) => m.to).sort();
  assert.deepEqual(legal, ["e5", "f6", "g7", "h8"]);
});

test("serialization roundtrip & Checkers AI legal move", () => {
  const s = createInitialCheckersState();
  const round = deserializeCheckersState(serializeCheckersState(s));
  assert.equal(round.turn, "w");
  for (const d of ["EASY", "MEDIUM", "HARD"] as const) {
    const steps = chooseCheckersAiTurn(s, d);
    assert.ok(steps.length >= 1);
    const r = applyCheckersMove(s, steps[0]);
    assert.equal(r.valid, true);
  }
});

test("move history pairs align correctly for White-first games", () => {
  const pairs = buildMovePairs([
    { ply: 1, color: "w", notation: "d4" },
    { ply: 2, color: "b", notation: "f5" },
    { ply: 3, color: "w", notation: "Nf3" },
  ]);
  assert.equal(pairs.length, 2);
  assert.equal(pairs[0].white?.notation, "d4");
  assert.equal(pairs[0].black?.notation, "f5");
  assert.equal(pairs[1].white?.notation, "Nf3");
  assert.equal(pairs[1].black, undefined);
});

test("move history pairs handle Black-first custom FEN (1... f5)", () => {
  const pairs = buildMovePairs([
    { ply: 1, color: "b", notation: "f5" },
    { ply: 2, color: "w", notation: "d4" },
    { ply: 3, color: "b", notation: "Nf6" },
  ]);
  assert.equal(pairs.length, 2);
  assert.equal(pairs[0].white, undefined);
  assert.equal(pairs[0].black?.notation, "f5");
  assert.equal(pairs[1].white?.notation, "d4");
  assert.equal(pairs[1].black?.notation, "Nf6");
});

test("Elo calculation updates ratings symmetrically for equal players", () => {
  const res = calculateElo(1500, 1500, "WHITE_WIN", 30, 30);
  assert.equal(res.whiteDelta, 12);
  assert.equal(res.blackDelta, -12);
});

console.log(`\nAll ${passed} engine & utility tests passed.`);
