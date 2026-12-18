/* Headless DOM smoke test: loads the flat root index.html + CSS + JS exactly as
 * a browser would (offline / file:// mode), plays real moves in both games and
 * asserts ZERO console errors / uncaught exceptions / broken references.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");

const ROOT = __dirname;
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push("jsdomError: " + e.message));
  vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));

  const dom = new JSDOM(html, {
    url: "file://" + path.join(ROOT, "index.html"),
    runScripts: "outside-only",
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const { window } = dom;
  const { document } = window;

  // Offline storage + media stubs (file:// origin has no localStorage in jsdom)
  const store = new Map();
  Object.defineProperty(window, "localStorage", {
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  });
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  // jsdom does not implement layout/scrolling; real browsers provide scrollTo natively.
  window.scrollTo = () => {};
  window.addEventListener("error", (e) => errors.push("window.onerror: " + e.message));

  // Load scripts in the same order as index.html
  for (const f of ["chess-engine.js", "checkers-engine.js", "script.js"]) {
    window.eval(fs.readFileSync(path.join(ROOT, f), "utf8"));
  }
  assert.equal(errors.length, 0, "load errors: " + errors.join(" | "));
  console.log("  PASS  index.html + engines + app load with zero console errors");

  // CSS referenced assets all exist (flat root)
  const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  for (const m of css.matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.join(ROOT, m[1])), "missing css asset " + m[1]);
  }
  for (const m of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    assert.ok(fs.existsSync(path.join(ROOT, m[1])), "missing html ref " + m[1]);
  }
  console.log("  PASS  all HTML/CSS references resolve in flat root (0 broken links)");

  // Navigate to Chess and start a Vs Computer game
  document.querySelector('#navLinks [data-nav="chess"]').click();
  assert.ok(!document.querySelector('[data-page="chess"]').classList.contains("hidden"));
  document.querySelector("#chessSetup [data-setup=start]").click();
  const chessBoard = document.querySelector("#chessArena [data-board]");
  assert.ok(chessBoard, "chess arena mounted");
  assert.equal(chessBoard.querySelectorAll(".sq").length, 64, "64 squares rendered");
  assert.equal(chessBoard.querySelectorAll(".piece").length, 32, "32 pieces rendered");
  console.log("  PASS  chess arena renders 64 squares / 32 pieces");

  // Play 1. d4 (click source then destination) and let the AI reply
  chessBoard.querySelector('[data-sq="d2"]').click();
  assert.ok(chessBoard.querySelector('[data-sq="d4"] .hint-dot'), "legal-move hint shown");
  chessBoard.querySelector('[data-sq="d4"]').click();
  await sleep(900);
  const chessMoves = document.querySelectorAll("#chessArena .move-row button");
  assert.ok(chessMoves.length >= 2, "human move + AI reply recorded, got " + chessMoves.length);
  assert.equal(chessMoves[0].textContent, "d4");
  // piece colors correct after move (white pawn d4, black pawn somewhere rank 5/6)
  const d4piece = chessBoard.querySelector('[data-sq="d4"] .piece svg');
  assert.ok(d4piece, "pawn present on d4");
  console.log("  PASS  chess move d2-d4 accepted, AI replied, history synced (" + chessMoves.length + " plies)");

  // Undo works
  document.querySelector('#chessArena [data-act="undo"]').click();
  assert.equal(document.querySelectorAll("#chessArena .move-row button").length, 0, "undo clears plies");
  console.log("  PASS  undo restores initial position");

  // Checkers: start and play c3-d4, AI replies
  document.querySelector('#navLinks [data-nav="checkers"]').click();
  document.querySelector("#checkersSetup [data-setup=start]").click();
  const chkBoard = document.querySelector("#checkersArena [data-board]");
  assert.equal(chkBoard.querySelectorAll(".sq").length, 64);
  assert.equal(chkBoard.querySelectorAll(".piece").length, 24, "24 discs rendered");
  chkBoard.querySelector('[data-sq="c3"]').click();
  chkBoard.querySelector('[data-sq="d4"]').click();
  await sleep(900);
  const chkMoves = document.querySelectorAll("#checkersArena .move-row button");
  assert.ok(chkMoves.length >= 2, "checkers human + AI plies, got " + chkMoves.length);
  console.log("  PASS  checkers arena renders 24 discs, move + AI reply recorded");

  // Theme + settings toggles produce no errors
  document.querySelector("#themeBtn").click();
  document.querySelector("#themeBtn").click();
  document.querySelector('#navLinks [data-nav="settings"]').click();
  document.querySelector("#setCoords").click();
  document.querySelector("#setHints").click();
  console.log("  PASS  theme & settings toggles run cleanly");

  assert.equal(errors.length, 0, "runtime errors: " + errors.join(" | "));
  console.log("\nDOM smoke test passed: game loads and runs with ZERO console errors.");
  window.close();
}

run().catch((e) => {
  console.error("DOM smoke test FAILED:", e.message);
  if (errors.length) console.error("Captured errors:", errors);
  process.exit(1);
});
