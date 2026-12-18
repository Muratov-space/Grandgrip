/**
 * Live board-integrity regression for the exact reported defect:
 * after 1. d4 f5 the board must show a WHITE pawn on d4 and a BLACK pawn on f5
 * (no color inversion), and the move history must contain both plies
 * (no "No moves yet" desync).
 *
 * Requires a running server: npx tsx tests/board-live.test.ts
 */
import assert from "node:assert/strict";
import { getChessBoard } from "./src/engines/chess";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
// NOTE: the reported screenshot's FEN was corrupted (`pppppppp` on rank 7 PLUS
// a pawn on f5 = 9 black pawns). The correct position after 1.d4 f5 clears f7.
const EXPECTED_FEN =
  "rnbqkbnr/ppppp1pp/8/5p2/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2";

function cookies(res: Response): string {
  return (res.headers.getSetCookie?.() ?? [])
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function run() {
  console.log(`=== Live Board Integrity Test (${BASE}) ===`);

  const login = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "player", password: "GrandGrid123!" }),
  });
  assert.equal(login.status, 200);
  const jar = cookies(login);

  const create = await fetch(`${BASE}/api/games`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: jar },
    body: JSON.stringify({ gameType: "CHESS", mode: "LOCAL", timeControl: "UNTIMED" }),
  });
  assert.equal(create.status, 201);
  const { game } = await create.json();

  for (const mv of [
    { from: "d2", to: "d4" },
    { from: "f7", to: "f5" },
  ]) {
    const res = await fetch(`${BASE}/api/games/${game.id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: jar },
      body: JSON.stringify(mv),
    });
    assert.equal(res.status, 200, `move ${mv.from}-${mv.to} must be accepted`);
  }

  const get = await fetch(`${BASE}/api/games/${game.id}`, {
    headers: { Cookie: jar },
  });
  const { game: dto } = await get.json();

  // 1) Server state matches the exact FEN from the reported position
  assert.equal(dto.currentState, EXPECTED_FEN);

  // 2) History is synced: both plies recorded with correct notation
  assert.equal(dto.moves.length, 2, "history must not be empty/desynced");
  assert.deepEqual(
    dto.moves.map((m: { notation: string }) => m.notation),
    ["d4", "f5"]
  );
  assert.equal(dto.moveCount, 2);
  assert.equal(dto.currentTurn, "w");

  // 3) Board model colors are NOT inverted
  const board = getChessBoard(dto.currentState);
  assert.deepEqual(board[4][3], { square: "d4", type: "p", color: "w" });
  assert.deepEqual(board[3][5], { square: "f5", type: "p", color: "b" });
  assert.equal(board[6][3], null);
  assert.equal(board[1][5], null);

  // 3b) Origin square is cleared: exactly 8 pawns per side (no 9-pawn desync)
  let whitePawns = 0;
  let blackPawns = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell?.type === "p") {
        if (cell.color === "w") whitePawns += 1;
        else blackPawns += 1;
      }
    }
  }
  assert.equal(whitePawns, 8, "white must have exactly 8 pawns");
  assert.equal(blackPawns, 8, "black must have exactly 8 pawns (f7 cleared)");

  // 4) Last-move highlight source squares are correct
  const last = dto.moves[dto.moves.length - 1];
  assert.equal(last.fromSquare, "f7");
  assert.equal(last.toSquare, "f5");

  await fetch(`${BASE}/api/games/${game.id}`, {
    method: "DELETE",
    headers: { Cookie: jar },
  });

  console.log("  PASS  1.d4 f5 -> correct FEN, white pawn d4 / black pawn f5");
  console.log("  PASS  move history synced (2 plies: d4, f5), last-move f7-f5");
  console.log("\nLive board integrity test passed.");
}

run().catch((err) => {
  console.error("Live board test failed:", err);
  process.exit(1);
});
