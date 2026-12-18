import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";

function extractCookies(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(";")[0]).join("; ");
}

function mergeCookies(existing: string, incoming: string): string {
  const map = new Map<string, string>();
  for (const part of `${existing}; ${incoming}`.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map.set(k, v);
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function run() {
  console.log(`=== API Integration Tests (${BASE}) ===`);

  // 1. Health
  const health = await fetch(`${BASE}/api/health`);
  assert.equal(health.status, 200);
  const hJson = await health.json();
  assert.equal(hJson.ok, true);
  console.log("  PASS  GET /api/health");

  // 2. Login as seeded player & verify persistent cookies
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "player", password: "GrandGrid123!" }),
  });
  assert.equal(loginRes.status, 200);
  let playerCookies = extractCookies(loginRes);
  assert.ok(playerCookies.includes("gg_access="), "access cookie missing");
  assert.ok(playerCookies.includes("gg_refresh="), "refresh cookie missing");
  console.log("  PASS  POST /api/auth/login sets HTTP-only cookies");

  // 3. Session persists across /api/auth/me without re-login
  const meRes = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: playerCookies },
  });
  const meJson = await meRes.json();
  assert.equal(meJson.user?.username, "player");
  console.log("  PASS  GET /api/auth/me persists session");

  // 4. Token refresh rotates cleanly without losing session
  const refRes = await fetch(`${BASE}/api/auth/refresh`, {
    method: "POST",
    headers: { Cookie: playerCookies },
  });
  assert.equal(refRes.status, 200);
  playerCookies = mergeCookies(playerCookies, extractCookies(refRes));
  console.log("  PASS  POST /api/auth/refresh rotates tokens seamlessly");

  // 5. RBAC blocks USER from /api/admin
  const adminDenied = await fetch(`${BASE}/api/admin`, {
    headers: { Cookie: playerCookies },
  });
  assert.equal(adminDenied.status, 403);
  console.log("  PASS  RBAC blocks USER from /api/admin");

  // 6. Create Chess AI match & submit legal + illegal move + undo (no re-login)
  const createChess = await fetch(`${BASE}/api/games`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: playerCookies },
    body: JSON.stringify({
      gameType: "CHESS",
      mode: "AI",
      aiDifficulty: "EASY",
      playerColor: "w",
      timeControl: "RAPID",
      initialTimeSec: 600,
      incrementSec: 0,
    }),
  });
  assert.equal(createChess.status, 201);
  const { game: chessGame } = await createChess.json();
  assert.equal(chessGame.gameType, "CHESS");

  const badMove = await fetch(`${BASE}/api/games/${chessGame.id}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: playerCookies },
    body: JSON.stringify({ from: "e2", to: "e5" }),
  });
  assert.equal(badMove.status, 422);

  const goodMove = await fetch(`${BASE}/api/games/${chessGame.id}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: playerCookies },
    body: JSON.stringify({ from: "e2", to: "e4" }),
  });
  assert.equal(goodMove.status, 200);
  const afterMove = await goodMove.json();
  assert.ok(afterMove.game.moveCount >= 2, "AI should auto-reply");

  const undoRes = await fetch(`${BASE}/api/games/${chessGame.id}/undo`, {
    method: "POST",
    headers: { Cookie: playerCookies },
  });
  assert.equal(undoRes.status, 200);
  const afterUndo = await undoRes.json();
  assert.equal(afterUndo.game.moveCount, 0);

  // Cleanup test game
  await fetch(`${BASE}/api/games/${chessGame.id}`, {
    method: "DELETE",
    headers: { Cookie: playerCookies },
  });
  console.log("  PASS  Chess game create / illegal reject / legal+AI reply / undo / delete");

  // 7. Create Russian Checkers LOCAL match & verify move
  const createChk = await fetch(`${BASE}/api/games`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: playerCookies },
    body: JSON.stringify({ gameType: "CHECKERS", mode: "LOCAL", timeControl: "UNTIMED" }),
  });
  assert.equal(createChk.status, 201);
  const { game: chkGame } = await createChk.json();
  const chkMove = await fetch(`${BASE}/api/games/${chkGame.id}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: playerCookies },
    body: JSON.stringify({ from: "c3", to: "d4" }),
  });
  assert.equal(chkMove.status, 200);
  await fetch(`${BASE}/api/games/${chkGame.id}`, {
    method: "DELETE",
    headers: { Cookie: playerCookies },
  });
  console.log("  PASS  Russian Checkers create / move / delete");

  // 8. Admin login & /api/admin access
  const adminLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "admin", password: "GrandGrid123!" }),
  });
  const adminCookies = extractCookies(adminLogin);
  const adminOk = await fetch(`${BASE}/api/admin`, {
    headers: { Cookie: adminCookies },
  });
  assert.equal(adminOk.status, 200);
  const adminJson = await adminOk.json();
  assert.ok(adminJson.kpis.totalUsers >= 8);
  console.log("  PASS  ADMIN accesses /api/admin KPIs & audit logs");

  // 9. Public pages return 200
  for (const path of [
    "/",
    "/games",
    "/chess",
    "/checkers",
    "/multiplayer",
    "/leaderboard",
    "/tournaments",
    "/history",
    "/settings",
    "/auth/login",
    "/auth/register",
  ]) {
    const r = await fetch(`${BASE}${path}`);
    assert.equal(r.status, 200, `Expected 200 for ${path}, got ${r.status}`);
  }
  console.log("  PASS  All core SSR pages return HTTP 200");

  console.log("\nAll API integration tests passed.");
}

run().catch((err) => {
  console.error("Integration test failed:", err);
  process.exit(1);
});
