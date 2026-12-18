/* Sanity tests for the root-level vanilla JS engines (index.html build). */
const assert = require("node:assert/strict");
const CE = require("./chess-engine.js");
const KE = require("./checkers-engine.js");

let passed = 0;
function test(name, fn) { fn(); passed++; console.log("  PASS  " + name); }

console.log("=== Root static chess-engine.js ===");

test("1.d4 f5 -> exact FEN, white pawn d4 / black pawn f5, f7 cleared", () => {
  let s = CE.initial();
  const r1 = CE.apply(s, "d2", "d4"); assert.equal(r1.ok, true); s = r1.state;
  const r2 = CE.apply(s, "f7", "f5"); assert.equal(r2.ok, true); s = r2.state;
  assert.equal(CE.fen(s), "rnbqkbnr/ppppp1pp/8/5p2/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2");
  assert.deepEqual(s.board[4][3], { t: "p", c: "w" });
  assert.deepEqual(s.board[3][5], { t: "p", c: "b" });
  assert.equal(s.board[1][5], null);
  assert.equal(r1.san, "d4");
  assert.equal(r2.san, "f5");
});

test("rejects illegal move & detects Fool's Mate", () => {
  assert.equal(CE.apply(CE.initial(), "e2", "e5").ok, false);
  let m = CE.initial();
  const seq = [["f2","f3"],["e7","e5"],["g2","g4"],["d8","h4"]];
  for (const mv of seq) { const r = CE.apply(m, mv[0], mv[1]); assert.equal(r.ok, true); m = r.state; }
  const st = CE.status(m, []);
  assert.equal(st.mate, true);
  assert.equal(st.result, "BLACK_WIN");
});

test("castling, en passant, promotion", () => {
  const castle = CE.parseFen("r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1");
  assert.equal(CE.apply(castle, "e1", "g1").san, "O-O");
  const ep = CE.parseFen("rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3");
  const epRes = CE.apply(ep, "e5", "d6");
  assert.equal(epRes.ok, true); assert.equal(epRes.captured, "p");
  const promo = CE.parseFen("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  const pr = CE.apply(promo, "a7", "a8", "q");
  assert.equal(pr.ok, true); assert.ok(pr.san.includes("=Q"));
});

test("threefold / 50-move / insufficient material", () => {
  assert.equal(CE.status(CE.parseFen("4k3/8/8/8/8/8/8/4K3 w - - 0 1"), []).reason, "insufficient_material");
  assert.equal(CE.status(CE.parseFen("4k3/8/8/8/8/8/4R3/4K3 w - - 100 60"), []).reason, "fifty_move_rule");
  let s = CE.initial(); let keys = [CE.key(s)];
  const seq = [["g1","f3"],["g8","f6"],["f3","g1"],["f6","g8"],["g1","f3"],["g8","f6"],["f3","g1"],["f6","g8"]];
  for (const mv of seq) { const r = CE.apply(s, mv[0], mv[1]); s = r.state; keys.push(CE.key(s)); }
  assert.equal(CE.status(s, keys).reason, "threefold_repetition");
});

test("AI legal on all difficulties + PGN export", () => {
  for (const d of ["EASY", "MEDIUM", "HARD"]) {
    const mv = CE.aiMove(CE.initial(), d);
    assert.equal(CE.apply(CE.initial(), mv.from, mv.to, mv.promotion).ok, true);
  }
  const pgn = CE.pgn(["e4", "e5"], { result: "DRAW" });
  assert.ok(pgn.includes("1. e4 e5 1/2-1/2"));
});

console.log("=== Root static checkers-engine.js ===");

test("initial 12v12, mandatory capture, multi-jump Turkish strike", () => {
  const k = KE.initial();
  assert.equal(KE.status(k).whiteCount, 12);
  assert.equal(KE.status(k).blackCount, 12);
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  b[5][2] = { c: "w", k: false }; b[4][3] = { c: "b", k: false }; b[2][5] = { c: "b", k: false };
  const cs = { variant: "RUSSIAN_8X8", board: b, turn: "w", chain: null, kingHalf: 0, keys: [], moveNum: 1 };
  assert.equal(KE.apply(cs, "c3", "d4").ok, false); // quiet blocked by mandatory capture
  const s1 = KE.apply(cs, "c3", "e5");
  assert.equal(s1.ok, true); assert.equal(s1.turnDone, false);
  assert.ok(s1.state.board[4][3] !== null); // Turkish strike blocker remains
  const s2 = KE.apply(s1.state, "e5", "g7");
  assert.equal(s2.ok, true); assert.equal(s2.turnDone, true);
  assert.equal(s2.notation, "c3:e5:g7");
  assert.equal(s2.state.board[4][3], null);
  assert.equal(s2.state.board[2][5], null);
});

test("mid-chain Dama promotion + flying king + AI", () => {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  b[2][1] = { c: "w", k: false }; b[1][2] = { c: "b", k: false }; b[2][5] = { c: "b", k: false };
  const cs = { variant: "RUSSIAN_8X8", board: b, turn: "w", chain: null, kingHalf: 0, keys: [], moveNum: 1 };
  const s1 = KE.apply(cs, "b6", "d8");
  assert.equal(s1.ok, true); assert.equal(s1.promoted, true); assert.equal(s1.turnDone, false);
  const s2 = KE.apply(s1.state, "d8", "h4");
  assert.equal(s2.ok, true); assert.equal(s2.turnDone, true);
  assert.equal(KE.status(s2.state).blackCount, 0);
  for (const d of ["EASY", "MEDIUM", "HARD"]) {
    const steps = KE.aiTurn(KE.initial(), d);
    assert.ok(steps.length >= 1);
    assert.equal(KE.apply(KE.initial(), steps[0].from, steps[0].to).ok, true);
  }
});

console.log("\nAll " + passed + " root static engine tests passed.");
