/* GRANDGRID — Russian Draughts 8x8 engine (vanilla JS, browser + Node).
 * Separate from chess. Mandatory captures, multi-jump chains, Turkish strike,
 * mid-chain promotion to flying King (Dama), flying-king moves/captures,
 * 15-move king-only draw, threefold repetition, AI.
 */
(function (root) {
  "use strict";
  var FILES = "abcdefgh";
  var DIRS = [[-1,-1],[-1,1],[1,-1],[1,1]];
  function sq(r, c) { return FILES[c] + (8 - r); }
  function rc(s) { var c = FILES.indexOf(String(s)[0].toLowerCase()); var r = 8 - Number(String(s)[1]); return (c < 0 || r < 0 || r > 7) ? null : { r: r, c: c }; }
  function dark(r, c) { return (r + c) % 2 === 1; }
  function inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function clone(b) { return b.map(function (row) { return row.map(function (p) { return p ? { c: p.c, k: p.k } : null; }); }); }
  function posKey(b, turn) {
    var s = turn + ":";
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      if (!dark(r, c)) continue;
      var p = b[r][c];
      s += !p ? "." : p.c === "w" ? (p.k ? "W" : "w") : (p.k ? "B" : "b");
    }
    return s;
  }
  function initial() {
    var b = [];
    for (var r = 0; r < 8; r++) { var row = []; for (var c = 0; c < 8; c++) row.push(dark(r, c) ? (r <= 2 ? { c: "b", k: false } : r >= 5 ? { c: "w", k: false } : null) : null); b.push(row); }
    return { variant: "RUSSIAN_8X8", board: b, turn: "w", chain: null, kingHalf: 0, keys: [posKey(b, "w")], moveNum: 1 };
  }
  function serialize(s) { return JSON.stringify(s); }
  function deserialize(str) {
    try {
      var p = JSON.parse(str);
      if (p && Array.isArray(p.board) && p.board.length === 8 && (p.turn === "w" || p.turn === "b")) {
        return { variant: "RUSSIAN_8X8", board: p.board, turn: p.turn, chain: p.chain || null, kingHalf: p.kingHalf || 0, keys: Array.isArray(p.keys) ? p.keys : [posKey(p.board, p.turn)], moveNum: p.moveNum || 1 };
      }
    } catch (e) {}
    return initial();
  }
  function promoRow(color, r) { return (color === "w" && r === 0) || (color === "b" && r === 7); }

  function captures(b, r, c, piece, taken) {
    var from = sq(r, c), out = [];
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1];
      if (!piece.k) {
        var mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
        if (!inB(lr, lc)) continue;
        var mid = b[mr][mc], land = b[lr][lc], midSq = sq(mr, mc);
        if (mid && mid.c !== piece.c && !taken.has(midSq) && !land)
          out.push({ from: from, to: sq(lr, lc), cap: midSq, isCapture: true, promotes: promoRow(piece.color || piece.c, lr) });
      } else {
        var rr = r + dr, cc = c + dc, enemy = null;
        while (inB(rr, cc)) {
          var cell = b[rr][cc];
          if (!enemy) {
            if (!cell) { rr += dr; cc += dc; continue; }
            if (cell.c === piece.c || taken.has(sq(rr, cc))) break;
            enemy = sq(rr, cc); rr += dr; cc += dc;
          } else {
            if (cell) break;
            out.push({ from: from, to: sq(rr, cc), cap: enemy, isCapture: true, promotes: false });
            rr += dr; cc += dc;
          }
        }
      }
    }
    return out;
  }
  function quiet(b, r, c, piece) {
    var from = sq(r, c), out = [];
    if (!piece.k) {
      var fwd = piece.c === "w" ? -1 : 1;
      for (var dc = -1; dc <= 1; dc += 2) {
        var nr = r + fwd, nc = c + dc;
        if (inB(nr, nc) && !b[nr][nc]) out.push({ from: from, to: sq(nr, nc), isCapture: false, promotes: promoRow(piece.c, nr) });
      }
    } else {
      for (var d = 0; d < 4; d++) {
        var rr = r + DIRS[d][0], cc = c + DIRS[d][1];
        while (inB(rr, cc) && !b[rr][cc]) { out.push({ from: from, to: sq(rr, cc), isCapture: false, promotes: false }); rr += DIRS[d][0]; cc += DIRS[d][1]; }
      }
    }
    return out;
  }
  function legal(s, from) {
    var b = s.board, turn = s.turn;
    if (s.chain) {
      if (from && from.toLowerCase() !== s.chain.sq) return [];
      var co = rc(s.chain.sq); if (!co) return [];
      var pc = b[co.r][co.c]; if (!pc) return [];
      return captures(b, co.r, co.c, pc, new Set(s.chain.captured));
    }
    var caps = [], quiets = [], empty = new Set();
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = b[r][c];
      if (!p || p.c !== turn) continue;
      var cc = captures(b, r, c, p, empty);
      if (cc.length) caps = caps.concat(cc);
      else if (!caps.length) quiets = quiets.concat(quiet(b, r, c, p));
    }
    var pool = caps.length ? caps : quiets;
    return from ? pool.filter(function (m) { return m.from === from.toLowerCase(); }) : pool;
  }
  function status(s) {
    var wc = 0, bc = 0, wk = 0, bk = 0;
    var pending = new Set(s.chain ? s.chain.captured : []);
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (!p || pending.has(sq(r, c))) continue;
      if (p.c === "w") { wc++; if (p.k) wk++; } else { bc++; if (p.k) bk++; }
    }
    var moves = legal(s);
    var must = moves.some(function (m) { return m.isCapture; });
    var froms = must ? Array.from(new Set(moves.map(function (m) { return m.from; }))) : [];
    var over = false, result = null, reason = null;
    if (!s.chain) {
      if (wc === 0) { over = true; result = "BLACK_WIN"; reason = "all_pieces_captured"; }
      else if (bc === 0) { over = true; result = "WHITE_WIN"; reason = "all_pieces_captured"; }
      else if (!moves.length) { over = true; result = s.turn === "w" ? "BLACK_WIN" : "WHITE_WIN"; reason = "no_legal_moves"; }
      else if (s.kingHalf >= 30) { over = true; result = "DRAW"; reason = "fifteen_move_king_rule"; }
      else {
        var k = posKey(s.board, s.turn);
        if (s.keys.filter(function (x) { return x === k; }).length >= 3) { over = true; result = "DRAW"; reason = "threefold_repetition"; }
      }
    }
    return { turn: s.turn, mustCapture: must, mandatoryFrom: froms, inChain: !!s.chain, chainSq: s.chain ? s.chain.sq : null, whiteCount: wc, blackCount: bc, whiteKings: wk, blackKings: bk, over: over, result: result, reason: reason };
  }
  function apply(s, from, to) {
    from = String(from).toLowerCase(); to = String(to).toLowerCase();
    var moves = legal(s);
    var m = null;
    for (var i = 0; i < moves.length; i++) if (moves[i].from === from && moves[i].to === to) { m = moves[i]; break; }
    if (!m) return { ok: false, error: s.chain ? "Zanjirni " + s.chain.sq.toUpperCase() + " dan davom ettiring" : (moves.some(function (x) { return x.isCapture; }) ? "Olish majburiy!" : "Noto'g'ri yurish"), state: s, turnDone: false, status: status(s) };
    var f = rc(from), t = rc(to);
    var b = clone(s.board);
    var piece = b[f.r][f.c];
    var wasKing = piece.k;
    b[f.r][f.c] = null;
    var promotedNow = !piece.k && m.promotes;
    var placed = { c: piece.c, k: piece.k || promotedNow };
    b[t.r][t.c] = placed;
    if (m.isCapture && m.cap) {
      var prev = s.chain ? s.chain.captured : [];
      var captured = prev.concat([m.cap]);
      var path = s.chain ? s.chain.path.concat([to]) : [from, to];
      var promotedMid = (s.chain && s.chain.promoted) || promotedNow;
      var follow = captures(b, t.r, t.c, placed, new Set(captured));
      if (follow.length) {
        var ns = { variant: "RUSSIAN_8X8", board: b, turn: s.turn, chain: { sq: to, captured: captured, path: path, promoted: promotedMid }, kingHalf: s.kingHalf, keys: s.keys, moveNum: s.moveNum };
        return { ok: true, state: ns, notation: from + ":" + to, from: from, to: to, captured: [m.cap], promoted: promotedNow, turnDone: false, status: status(ns) };
      }
      captured.forEach(function (cs) { var cc = rc(cs); if (cc) b[cc.r][cc.c] = null; });
      var nt = s.turn === "w" ? "b" : "w";
      var ns2 = { variant: "RUSSIAN_8X8", board: b, turn: nt, chain: null, kingHalf: 0, keys: s.keys.concat([posKey(b, nt)]), moveNum: s.turn === "b" ? s.moveNum + 1 : s.moveNum };
      return { ok: true, state: ns2, notation: path.join(":") + (promotedMid ? " (K)" : ""), from: path[0], to: to, captured: captured, promoted: promotedMid, turnDone: true, status: status(ns2) };
    }
    var nt2 = s.turn === "w" ? "b" : "w";
    var ns3 = { variant: "RUSSIAN_8X8", board: b, turn: nt2, chain: null, kingHalf: wasKing && !promotedNow ? s.kingHalf + 1 : 0, keys: s.keys.concat([posKey(b, nt2)]), moveNum: s.turn === "b" ? s.moveNum + 1 : s.moveNum };
    return { ok: true, state: ns3, notation: from + "-" + to + (promotedNow ? " (K)" : ""), from: from, to: to, captured: [], promoted: promotedNow, turnDone: true, status: status(ns3) };
  }
  function allTurns(s) {
    var out = [];
    (function dfs(cur, acc) {
      var moves = legal(cur);
      for (var i = 0; i < moves.length; i++) {
        var res = apply(cur, moves[i].from, moves[i].to);
        if (!res.ok) continue;
        var na = acc.concat([{ from: moves[i].from, to: moves[i].to }]);
        if (res.turnDone) out.push({ steps: na, state: res.state });
        else dfs(res.state, na);
      }
    })(s, []);
    return out;
  }
  function evaluate(s) {
    var st = status(s);
    if (st.over) return st.result === "WHITE_WIN" ? 100000 : st.result === "BLACK_WIN" ? -100000 : 0;
    var score = 0;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (!p) continue;
      var center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 8 : 0;
      var edge = c === 0 || c === 7 ? 4 : 0;
      if (p.c === "w") score += (p.k ? 320 : 100) + (p.k ? 0 : (7 - r) * 6) + center + edge + (!p.k && r === 7 ? 10 : 0);
      else score -= (p.k ? 320 : 100) + (p.k ? 0 : r * 6) + center + edge + (!p.k && r === 0 ? 10 : 0);
    }
    return score;
  }
  function minimax(s, depth, alpha, beta, max) {
    if (depth === 0) return evaluate(s);
    var turns = allTurns(s);
    if (!turns.length) return evaluate(s);
    turns.sort(function (a, b) { return b.steps.length - a.steps.length; });
    var i, val;
    if (max) {
      var best = -Infinity;
      for (i = 0; i < turns.length; i++) { val = minimax(turns[i].state, depth - 1, alpha, beta, false); if (val > best) best = val; if (val > alpha) alpha = val; if (beta <= alpha) break; }
      return best;
    }
    var best2 = Infinity;
    for (i = 0; i < turns.length; i++) { val = minimax(turns[i].state, depth - 1, alpha, beta, true); if (val < best2) best2 = val; if (val < beta) beta = val; if (beta <= alpha) break; }
    return best2;
  }
  function aiTurn(s, difficulty) {
    var turns = allTurns(s);
    if (!turns.length) return [];
    if (turns.length === 1) return turns[0].steps;
    if (difficulty === "EASY" && Math.random() < 0.45) return turns[Math.floor(Math.random() * turns.length)].steps;
    var depth = difficulty === "HARD" ? 4 : difficulty === "MEDIUM" ? 2 : 1;
    var max = s.turn === "w";
    var bestScore = max ? -Infinity : Infinity, best = [];
    for (var i = 0; i < turns.length; i++) {
      var score = minimax(turns[i].state, depth - 1, -Infinity, Infinity, !max);
      var jitter = difficulty === "EASY" ? (Math.random() - 0.5) * 60 : difficulty === "MEDIUM" ? (Math.random() - 0.5) * 15 : 0;
      var adj = score + jitter;
      if ((max && adj > bestScore) || (!max && adj < bestScore)) { bestScore = adj; best = [turns[i].steps]; }
      else if (Math.abs(adj - bestScore) < 1) best.push(turns[i].steps);
    }
    return best[Math.floor(Math.random() * best.length)] || turns[0].steps;
  }
  var API = { initial: initial, serialize: serialize, deserialize: deserialize, legal: legal, apply: apply, status: status, aiTurn: aiTurn, allTurns: allTurns, sq: sq, rc: rc, dark: dark };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.CheckersEngine = API;
})(typeof window !== "undefined" ? window : globalThis);
