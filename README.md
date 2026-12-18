# GRANDGRID — Chess & Russian Checkers Platform

A full-stack, production-ready Chess and Russian Draughts (8x8) gaming platform built with **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **PostgreSQL**, and **Drizzle ORM**.

## Key Features

- **Strict Engine Separation**: Completely isolated rule engines under `src/engines/chess/` (FIDE Chess) and `src/engines/checkers/` (Russian Draughts 8x8) with zero shared game mechanics.
- **Complete Server-Validated Chess Engine**: Check, Checkmate, Stalemate, Castling, En Passant, Pawn Promotion (Q/R/B/N), Threefold Repetition, 50-Move Rule, Insufficient Material, FEN import/export, PGN export, undo, and 3-tier alpha-beta AI.
- **Complete Server-Validated Russian Draughts 8x8 Engine**: Forward/backward man captures, mandatory captures, multi-jump capture chains, Turkish-strike removal, mid-chain promotion to King (Dama) with continued flying-king capture, flying-king diagonal moves & captures, 15-move king-only draw, threefold repetition, undo, state export, and 3-tier alpha-beta AI.
- **Persistent Authentication (Zero Re-Login Loops)**: JWT access tokens (15m) + rotating HTTP-only refresh tokens (30d, hashed in PostgreSQL), proactive silent refresh, and single-flight 401 retry interceptor.
- **Real-Time Multiplayer**: Create public/private rooms, join by 6-character code, random matchmaking queue, server-authoritative clocks, draw offers, resignation, live SSE event streams with automatic reconnection, plus a standalone RFC 6455 WebSocket gateway (`src/lib/realtime/ws-server.ts`).
- **Crisp Vector UI**: Zero emojis or stickers. Custom high-precision inline SVG Staunton chess pieces and turned-disc Russian Draughts pieces, `lucide-react` icons, Dark/Light/System themes, and 4 selectable board palettes.
- **Admin Dashboard (RBAC)**: User management (ban/unban, role changes), active match monitoring & abort, tournament creation/status, ratings inspection, and system audit logs.

## Setup & Run

```bash
# 1. Configure environment
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Push PostgreSQL schema via Drizzle Kit
npx drizzle-kit push --force

# 4. Seed sample users, achievements, tournaments, rooms, and matches
npx tsx src/db/seed.ts

# 5. Run development or production build
npm run dev
# or
npm run build && npm run start
```

### Seeded Demo Accounts (Password: `GrandGrid123!`)

- `admin` (`ADMIN`) — Chief Arbiter, access to `/admin`
- `moderator` (`MODERATOR`) — Tournament Director, read access to `/admin`
- `player` (`USER`) — Standard player account

### Running Tests

```bash
# Game engine unit tests (Chess + Russian Draughts + Elo)
npx tsx engines.test.ts

# Full API, auth persistence, RBAC, and real-time integration tests (requires running server)
npx tsx api-integration.test.ts

# Live board-integrity regression (requires running server)
npx tsx board-live.test.ts
```

## Static build (flat root: plain HTML / CSS / JavaScript)

A fully working **no-build-step** version lives **flat in the project root** — every file sits directly in the root directory with no nested subfolders:

```
index.html            styles.css            script.js
chess-engine.js       checkers-engine.js    hero-arena.jpg
chess-card.jpg        checkers-card.jpg
```

| File | Purpose |
| --- | --- |
| `index.html` | Complete UI shell (home, games, chess, checkers, online, leaderboard, history, settings, auth) |
| `styles.css` | All styling: dark/light themes, 4 board palettes, responsive layout, hero artwork |
| `script.js` | App logic: boards, drag & drop, clocks, local/AI/online modes, auth, exports |
| `chess-engine.js` | Full FIDE chess engine in vanilla JS (rules, FEN/SAN/PGN, 3-tier AI) |
| `checkers-engine.js` | Russian Draughts 8x8 engine in vanilla JS (chains, flying Dama, AI) |
| `hero-arena.jpg`, `chess-card.jpg`, `checkers-card.jpg` | Studio artwork referenced by `styles.css` |

- All references are flat relative paths (`styles.css`, `chess-engine.js`, `checkers-engine.js`, `script.js`, `hero-arena.jpg`) — zero broken links.
- **Offline / GitHub-ready:** open `index.html` directly in a browser, or push the root files to GitHub Pages — Local and Vs Computer modes work fully client-side.
- **With backend:** the same flat files are mirrored to `public/standalone/` and served at `/standalone/index.html`, where auth, online rooms, matchmaking, leaderboard and history connect to the live Next.js + PostgreSQL API.
- The full-stack Next.js application remains in `src/` (required by the platform runtime); the flat static build is an additional portable deliverable.
- Tests (all in root, no subfolders): `node static-engines.test.js` (engine rules) and `node static-dom.test.js` (headless DOM load + gameplay smoke test, zero console errors).

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Module layout, auth persistence, and engine isolation
- [`API_AND_REALTIME.md`](API_AND_REALTIME.md) — REST endpoints and real-time SSE/WebSocket events
- [`DATABASE.md`](DATABASE.md) — Relational PostgreSQL schema & indexing overview

> All deliverable files (game, tests, docs, schema notes, config, artwork) live **flat in the root directory — no subfolders, no `public/`**. The static game and artwork are served straight from the root by two tiny route handlers (`src/app/standalone/*`, `src/app/images/[name]`). The only remaining directories are `src/` (the live Next.js + PostgreSQL server code) and `node_modules/` (installed libraries) — both mandated by the hosting platform, not part of the portable flat game.
