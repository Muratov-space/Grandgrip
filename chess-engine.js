/* GRANDGRID — Chess engine (vanilla JS, browser + Node).
 * Full FIDE rules: check/mate/stalemate, castling, en passant, promotion,
 * threefold repetition, 50-move rule, insufficient material, FEN, SAN/PGN, AI.
 */
(function (root) {
  "use strict";
  var FILES = "abcdefgh";
  var START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  var N_OFF = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  var K_OFF = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var R_DIR = [[-1,0],[1,0],[0,-1],[0,1]];
  var B_DIR = [[-1,-1],[-1,1],[1,-1],[1,1]];

  function sq(r, c) { return FILES[c] + (8 - r); }
  function rc(s) { return { r: 8 - Number(s[1]), c: FILES.indexOf(s[0]) }; }
  function inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function cloneBoard(b) { return b.map(function (row) { return row.map(function (p) { return p ? { t: p.t, c: p.c } : null; }); }); }

  function parseFen(fen) {
    var parts = String(fen).trim().split(/\s+/);
    var rows = parts[0].split("/");
    if (rows.length !== 8) throw new Error("Invalid FEN");
    var board = [];
    for (var i = 0; i < 8; i++) {
      var arr = [];
      for (var j = 0; j < rows[i].length; j++) {
        var ch = rows[i][j];
        if (ch >= "1" && ch <= "8") { for (var k = 0; k < Number(ch); k++) arr.push(null); }
        else arr.push({ t: ch.toLowerCase(), c: ch === ch.toUpperCase() ? "w" : "b" });
      }
      if (arr.length !== 8) throw new Error("Invalid FEN");
      board.push(arr);
    }
    var cast = parts[2] || "-";
    return {
      board: board,
      turn: parts[1] === "b" ? "b" : "w",
      castling: { K: cast.indexOf("K") >= 0, Q: cast.indexOf("Q") >= 0, k: cast.indexOf("k") >= 0, q: cast.indexOf("q") >= 0 },
      ep: parts[3] && parts[3] !== "-" ? parts[3] : null,
      half: Number(parts[4] || 0),
      full: Number(parts[5] || 1)
    };
  }

  function fen(s) {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var line = "", empty = 0;
      for (var c = 0; c < 8; c++) {
        var p = s.board[r][c];
        if (!p) { empty++; continue; }
        if (empty) { line += empty; empty = 0; }
        line += p.c === "w" ? p.t.toUpperCase() : p.t;
      }
      if (empty) line += empty;
      rows.push(line);
    }
    var cast = (s.castling.K ? "K" : "") + (s.castling.Q ? "Q" : "") + (s.castling.k ? "k" : "") + (s.castling.q ? "q" : "");
    return rows.join("/") + " " + s.turn + " " + (cast || "-") + " " + (s.ep || "-") + " " + s.half + " " + s.full;
  }

  function key(s) { return fen(s).split(" ").slice(0, 4).join(" "); }

  function attacked(board, r, c, by) {
    var pr = by === "w" ? r + 1 : r - 1;
    for (var dc = -1; dc <= 1; dc += 2) {
      if (inB(pr, c + dc)) { var pp = board[pr][c + dc]; if (pp && pp.c === by && pp.t === "p") return true; }
    }
    for (var i = 0; i < 8; i++) {
      var nr = r + N_OFF[i][0], nc = c + N_OFF[i][1];
      if (inB(nr, nc)) { var n = board[nr][nc]; if (n && n.c === by && n.t === "n") return true; }
    }
    for (var a = 0; a < 8; a++) {
      var kr = r + K_OFF[a][0], kc = c + K_OFF[a][1];
      if (inB(kr, kc)) { var kg = board[kr][kc]; if (kg && kg.c === by && kg.t === "k") return true; }
    }
    var d;
    for (d = 0; d < 4; d++) {
      var rr = r + R_DIR[d][0], cc = c + R_DIR[d][1];
      while (inB(rr, cc)) { var q = board[rr][cc]; if (q) { if (q.c === by && (q.t === "r" || q.t === "q")) return true; break; } rr += R_DIR[d][0]; cc += R_DIR[d][1]; }
    }
    for (d = 0; d < 4; d++) {
      var br = r + B_DIR[d][0], bc = c + B_DIR[d][1];
      while (inB(br, bc)) { var b = board[br][bc]; if (b) { if (b.c === by && (b.t === "b" || b.t === "q")) return true; break; } br += B_DIR[d][0]; bc += B_DIR[d][1]; }
    }
    return false;
  }

  function kingSq(board, color) {
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var p = board[r][c]; if (p && p.t === "k" && p.c === color) return { r: r, c: c }; }
    return null;
  }

  function pseudo(s, color) {
    var out = [], b = s.board;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = b[r][c];
      if (!p || p.c !== color) continue;
      var from = sq(r, c);
      if (p.t === "p") {
        var dir = color === "w" ? -1 : 1, start = color === "w" ? 6 : 1, last = color === "w" ? 0 : 7;
        if (inB(r + dir, c) && !b[r + dir][c]) {
          if (r + dir === last) { ["q","r","b","n"].forEach(function (pr) { out.push({ from: from, to: sq(r + dir, c), promo: pr }); }); }
          else {
            out.push({ from: from, to: sq(r + dir, c) });
            if (r === start && !b[r + 2 * dir][c]) out.push({ from: from, to: sq(r + 2 * dir, c), double: true });
          }
        }
        for (var dc = -1; dc <= 1; dc += 2) {
          var nr = r + dir, nc = c + dc;
          if (!inB(nr, nc)) continue;
          var t = b[nr][nc];
          if (t && t.c !== color) {
            if (nr === last) { ["q","r","b","n"].forEach(function (pr) { out.push({ from: from, to: sq(nr, nc), promo: pr, capture: true }); }); }
            else out.push({ from: from, to: sq(nr, nc), capture: true });
          } else if (!t && s.ep && s.ep === sq(nr, nc) && r === (color === "w" ? 3 : 4)) {
            out.push({ from: from, to: s.ep, ep: true, capture: true });
          }
        }
      } else if (p.t === "n" || p.t === "k") {
        var offs = p.t === "n" ? N_OFF : K_OFF;
        for (var o = 0; o < offs.length; o++) {
          var rr = r + offs[o][0], cc = c + offs[o][1];
          if (!inB(rr, cc)) continue;
          var tt = b[rr][cc];
          if (!tt || tt.c !== color) out.push({ from: from, to: sq(rr, cc), capture: !!tt });
        }
        if (p.t === "k") {
          var home = color === "w" ? 7 : 0, opp = color === "w" ? "b" : "w";
          if (r === home && c === 4 && !attacked(b, home, 4, opp)) {
            var rights = s.castling;
            if ((color === "w" ? rights.K : rights.k) && !b[home][5] && !b[home][6] && b[home][7] && b[home][7].t === "r" && b[home][7].c === color &&
                !attacked(b, home, 5, opp) && !attacked(b, home, 6, opp))
              out.push({ from: from, to: sq(home, 6), castle: "K" });
            if ((color === "w" ? rights.Q : rights.q) && !b[home][1] && !b[home][2] && !b[home][3] && b[home][0] && b[home][0].t === "r" && b[home][0].c === color &&
                !attacked(b, home, 3, opp) && !attacked(b, home, 2, opp))
              out.push({ from: from, to: sq(home, 2), castle: "Q" });
          }
        }
      } else {
        var dirs = p.t === "r" ? R_DIR : p.t === "b" ? B_DIR : R_DIR.concat(B_DIR);
        for (var d = 0; d < dirs.length; d++) {
          var sr = r + dirs[d][0], sc = c + dirs[d][1];
          while (inB(sr, sc)) {
            var st = b[sr][sc];
            if (!st) out.push({ from: from, to: sq(sr, sc) });
            else { if (st.c !== color) out.push({ from: from, to: sq(sr, sc), capture: true }); break; }
            sr += dirs[d][0]; sc += dirs[d][1];
          }
        }
      }
    }
    return out;
  }

  function simulate(s, m) {
    var b = cloneBoard(s.board);
    var f = rc(m.from), t = rc(m.to);
    var piece = b[f.r][f.c];
    b[f.r][f.c] = null;
    if (m.ep) b[f.r][t.c] = null;
    b[t.r][t.c] = m.promo ? { t: m.promo, c: piece.c } : piece;
    if (m.castle) {
      var home = piece.c === "w" ? 7 : 0;
      if (m.castle === "K") { b[home][5] = b[home][7]; b[home][7] = null; }
      else { b[home][3] = b[home][0]; b[home][0] = null; }
    }
    var castling = { K: s.castling.K, Q: s.castling.Q, k: s.castling.k, q: s.castling.q };
    if (piece.t === "k") { if (piece.c === "w") { castling.K = castling.Q = false; } else { castling.k = castling.q = false; } }
    if (piece.t === "r") {
      if (m.from === "a1") castling.Q = false; if (m.from === "h1") castling.K = false;
      if (m.from === "a8") castling.q = false; if (m.from === "h8") castling.k = false;
    }
    if (m.to === "a1") castling.Q = false; if (m.to === "h1") castling.K = false;
    if (m.to === "a8") castling.q = false; if (m.to === "h8") castling.k = false;
    var captured = s.board[t.r][t.c] ? s.board[t.r][t.c].t : (m.ep ? "p" : null);
    // Record ep target only when an enemy pawn can actually capture (matches chess.js FEN)
    var epSq = null;
    if (m.double) {
      var enemy = piece.c === "w" ? "b" : "w";
      var canEp = false;
      for (var ec = -1; ec <= 1; ec += 2) {
        if (inB(t.r, f.c + ec)) { var ep = s.board[t.r][f.c + ec]; if (ep && ep.t === "p" && ep.c === enemy) canEp = true; }
      }
      if (canEp) epSq = sq((f.r + t.r) / 2, f.c);
    }
    return {
      board: b,
      turn: s.turn === "w" ? "b" : "w",
      castling: castling,
      ep: epSq,
      half: piece.t === "p" || captured ? 0 : s.half + 1,
      full: s.turn === "b" ? s.full + 1 : s.full,
      _captured: captured
    };
  }

  function legalMoves(s, from) {
    var color = s.turn, opp = color === "w" ? "b" : "w";
    var list = pseudo(s, color).filter(function (m) { return !from || m.from === from; });
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      var ns = simulate(s, m);
      var k = kingSq(ns.board, color);
      if (k && !attacked(ns.board, k.r, k.c, opp)) {
        var f = rc(m.from), t = rc(m.to);
        out.push({
          from: m.from, to: m.to, promo: m.promo || null,
          piece: s.board[f.r][f.c].t,
          captured: s.board[t.r][t.c] ? s.board[t.r][t.c].t : (m.ep ? "p" : null),
          ep: !!m.ep, castle: m.castle || null, double: !!m.double
        });
      }
    }
    return out;
  }

  function status(s, keys) {
    var moves = legalMoves(s);
    var k = kingSq(s.board, s.turn);
    var opp = s.turn === "w" ? "b" : "w";
    var check = k ? attacked(s.board, k.r, k.c, opp) : false;
    var mate = check && moves.length === 0;
    var stale = !check && moves.length === 0;
    var pieces = [];
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var p = s.board[r][c]; if (p && p.t !== "k") pieces.push({ t: p.t, c: p.c, sqColor: (r + c) % 2 }); }
    var insufficient = false;
    if (pieces.length === 0) insufficient = true;
    else if (pieces.length === 1 && (pieces[0].t === "b" || pieces[0].t === "n")) insufficient = true;
    else if (pieces.every(function (p) { return p.t === "b"; }) && pieces.every(function (p) { return p.sqColor === pieces[0].sqColor; })) insufficient = true;
    var fifty = s.half >= 100;
    var kk = key(s);
    var reps = (keys || []).filter(function (x) { return x === kk; }).length;
    var threefold = reps >= 3;
    var draw = !mate && (stale || insufficient || fifty || threefold);
    var result = null, reason = null;
    if (mate) { result = s.turn === "w" ? "BLACK_WIN" : "WHITE_WIN"; reason = "checkmate"; }
    else if (stale) { result = "DRAW"; reason = "stalemate"; }
    else if (insufficient) { result = "DRAW"; reason = "insufficient_material"; }
    else if (fifty) { result = "DRAW"; reason = "fifty_move_rule"; }
    else if (threefold) { result = "DRAW"; reason = "threefold_repetition"; }
    return {
      turn: s.turn, check: check, mate: mate, stale: stale, draw: draw,
      over: mate || draw, result: result, reason: reason,
      checkSq: check && k ? sq(k.r, k.c) : null
    };
  }

  function san(s, m, next) {
    if (m.castle) var base = m.castle === "K" ? "O-O" : "O-O-O";
    else {
      var base = "";
      if (m.piece === "p") {
        base = m.captured ? m.from[0] + "x" + m.to : m.to;
        if (m.promo) base += "=" + m.promo.toUpperCase();
      } else {
        var letter = m.piece.toUpperCase();
        var others = legalMoves(s).filter(function (x) { return x.piece === m.piece && x.to === m.to && x.from !== m.from; });
        var dis = "";
        if (others.length) {
          var sameFile = others.some(function (x) { return x.from[0] === m.from[0]; });
          var sameRank = others.some(function (x) { return x.from[1] === m.from[1]; });
          dis = !sameFile ? m.from[0] : !sameRank ? m.from[1] : m.from;
        }
        base = letter + dis + (m.captured ? "x" : "") + m.to;
      }
    }
    var st = status(next, []);
    return base + (st.mate ? "#" : st.check ? "+" : "");
  }

  function apply(s, from, to, promo) {
    from = String(from).toLowerCase(); to = String(to).toLowerCase();
    var moves = legalMoves(s, from);
    var m = null;
    for (var i = 0; i < moves.length; i++) {
      if (moves[i].to === to && (!moves[i].promo || moves[i].promo === (promo || "q"))) { m = moves[i]; break; }
    }
    if (!m) return { ok: false, error: "Illegal chess move", state: s };
    var next = simulate(s, m);
    delete next._captured;
    var notation = san(s, m, next);
    return { ok: true, state: next, san: notation, from: from, to: to, captured: m.captured, promotion: m.promo, castle: m.castle, ep: m.ep };
  }

  /* ---- AI ---- */
  var PST = {
    p: [[0,0,0,0,0,0,0,0],[50,50,50,50,50,50,50,50],[10,10,20,30,30,20,10,10],[5,5,10,25,25,10,5,5],[0,0,0,20,20,0,0,0],[5,-5,-10,0,0,-10,-5,5],[5,10,10,-20,-20,10,10,5],[0,0,0,0,0,0,0,0]],
    n: [[-50,-40,-30,-30,-30,-30,-40,-50],[-40,-20,0,0,0,0,-20,-40],[-30,0,10,15,15,10,0,-30],[-30,5,15,20,20,15,5,-30],[-30,0,15,20,20,15,0,-30],[-30,5,10,15,15,10,5,-30],[-40,-20,0,5,5,0,-20,-40],[-50,-40,-30,-30,-30,-30,-40,-50]],
    b: [[-20,-10,-10,-10,-10,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,10,10,5,0,-10],[-10,5,5,10,10,5,5,-10],[-10,0,10,10,10,10,0,-10],[-10,10,10,10,10,10,10,-10],[-10,5,0,0,0,0,5,-10],[-20,-10,-10,-10,-10,-10,-10,-20]],
    r: [[0,0,0,0,0,0,0,0],[5,10,10,10,10,10,10,5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[0,0,0,5,5,0,0,0]],
    q: [[-20,-10,-10,-5,-5,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,5,5,5,0,-10],[-5,0,5,5,5,5,0,-5],[0,0,5,5,5,5,0,-5],[-10,5,5,5,5,5,0,-10],[-10,0,5,0,0,0,0,-10],[-20,-10,-10,-5,-5,-10,-10,-20]],
    k: [[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-20,-30,-30,-40,-40,-30,-30,-20],[-10,-20,-20,-20,-20,-20,-20,-10],[20,20,0,0,0,0,20,20],[20,30,10,0,0,10,30,20]]
  };
  function evaluate(s) {
    var score = 0;
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (!p) continue;
      var v = VAL[p.t] + (p.c === "w" ? PST[p.t][r][c] : PST[p.t][7 - r][c]);
      score += p.c === "w" ? v : -v;
    }
    return score;
  }
  function orderMoves(s, moves) {
    return moves.slice().sort(function (a, b) {
      var sa = (a.captured ? 10 * VAL[a.captured] - VAL[a.piece] : 0) + (a.promo ? VAL[a.promo] : 0);
      var sb = (b.captured ? 10 * VAL[b.captured] - VAL[b.piece] : 0) + (b.promo ? VAL[b.promo] : 0);
      return sb - sa;
    });
  }
  function minimax(s, depth, alpha, beta, max) {
    var moves = legalMoves(s);
    if (moves.length === 0) {
      var k = kingSq(s.board, s.turn);
      var inCheck = k && attacked(s.board, k.r, k.c, s.turn === "w" ? "b" : "w");
      return inCheck ? (s.turn === "w" ? -999999 : 999999) : 0;
    }
    if (depth === 0) return evaluate(s);
    moves = orderMoves(s, moves);
    var i, val;
    if (max) {
      var best = -Infinity;
      for (i = 0; i < moves.length; i++) {
        val = minimax(simulate(s, moves[i]), depth - 1, alpha, beta, false);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    }
    var best2 = Infinity;
    for (i = 0; i < moves.length; i++) {
      val = minimax(simulate(s, moves[i]), depth - 1, alpha, beta, true);
      if (val < best2) best2 = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best2;
  }
  function aiMove(s, difficulty) {
    var moves = legalMoves(s);
    if (!moves.length) return null;
    if (difficulty === "EASY" && Math.random() < 0.45) {
      var rnd = moves[Math.floor(Math.random() * moves.length)];
      return { from: rnd.from, to: rnd.to, promotion: rnd.promo || undefined };
    }
    var depth = difficulty === "HARD" ? 3 : difficulty === "MEDIUM" ? 2 : 1;
    var max = s.turn === "w";
    var ordered = orderMoves(s, moves);
    var bestScore = max ? -Infinity : Infinity, best = [];
    for (var i = 0; i < ordered.length; i++) {
      var m = ordered[i];
      var score = minimax(simulate(s, m), depth - 1, -Infinity, Infinity, !max);
      var jitter = difficulty === "EASY" ? (Math.random() - 0.5) * 80 : difficulty === "MEDIUM" ? (Math.random() - 0.5) * 18 : 0;
      var adj = score + jitter;
      if ((max && adj > bestScore) || (!max && adj < bestScore)) { bestScore = adj; best = [m]; }
      else if (Math.abs(adj - bestScore) < 1) best.push(m);
    }
    var pick = best[Math.floor(Math.random() * best.length)] || ordered[0];
    return { from: pick.from, to: pick.to, promotion: pick.promo || undefined };
  }

  function captured(s) {
    var start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    var cw = { p: 0, n: 0, b: 0, r: 0, q: 0 }, cb = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (p && p.t !== "k") (p.c === "w" ? cw : cb)[p.t]++;
    }
    var order = ["q", "r", "b", "n", "p"], wc = [], bc = [], wm = 0, bm = 0;
    order.forEach(function (t) {
      for (var i = 0; i < Math.max(0, start[t] - cb[t]); i++) wc.push(t);
      for (var j = 0; j < Math.max(0, start[t] - cw[t]); j++) bc.push(t);
      wm += cw[t] * VAL[t]; bm += cb[t] * VAL[t];
    });
    return { white: wc, black: bc, diff: Math.round((wm - bm) / 100) };
  }

  function pgn(sans, opts) {
    opts = opts || {};
    var res = opts.result === "WHITE_WIN" ? "1-0" : opts.result === "BLACK_WIN" ? "0-1" : opts.result === "DRAW" ? "1/2-1/2" : "*";
    var d = opts.date || new Date();
    var dateStr = d.getUTCFullYear() + "." + String(d.getUTCMonth() + 1).padStart(2, "0") + "." + String(d.getUTCDate()).padStart(2, "0");
    var h = ['[Event "' + (opts.event || "GrandGrid Chess") + '"]', '[Site "GrandGrid"]', '[Date "' + dateStr + '"]',
      '[White "' + (opts.white || "White") + '"]', '[Black "' + (opts.black || "Black") + '"]', '[Result "' + res + '"]'];
    if (opts.fen && opts.fen !== START) { h.push('[SetUp "1"]'); h.push('[FEN "' + opts.fen + '"]'); }
    var parts = [];
    for (var i = 0; i < sans.length; i++) parts.push(i % 2 === 0 ? (Math.floor(i / 2) + 1) + ". " + sans[i] : sans[i]);
    parts.push(res);
    return h.join("\n") + "\n\n" + parts.join(" ") + "\n";
  }

  var API = {
    START: START, parseFen: parseFen, fen: fen, key: key, legalMoves: legalMoves,
    apply: apply, status: status, aiMove: aiMove, captured: captured, pgn: pgn,
    initial: function (customFen) { return parseFen(customFen || START); }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.ChessEngine = API;
})(typeof window !== "undefined" ? window : globalThis);
