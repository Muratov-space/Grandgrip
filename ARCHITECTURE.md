# GrandGrid Architecture

## Module Layout

- `src/engines/chess/` — Standalone FIDE Chess engine (`types.ts`, `engine.ts`, `ai.ts`). Handles legal move generation, validation, draw rules, FEN/PGN, and alpha-beta minimax AI.
- `src/engines/checkers/` — Standalone Russian Draughts 8x8 engine (`types.ts`, `engine.ts`, `ai.ts`). Includes `variant: "RUSSIAN_8X8"` discriminator so English Checkers or International 10x10 Draughts can be added without modifying shared APIs.
- `src/db/` — PostgreSQL connection pool (`index.ts`), normalized 15-table Drizzle ORM schema (`schema.ts`), and idempotent seed script (`seed.ts`).
- `src/lib/auth/` — JWT signing/verification (`jwt.ts` via `jose`) and HTTP-only cookie session + RBAC guards (`session.ts`).
- `src/lib/services/` — Transactional game orchestration (`game-service.ts` with `SELECT ... FOR UPDATE` row locking) and achievement evaluation (`achievement-service.ts`).
- `src/lib/realtime/` — Shared event hub (`hub.ts`) backing single-port SSE streams in `next start`, plus a standalone `ws` WebSocket gateway (`ws-server.ts`) for dedicated-port deployments.
- `src/app/api/` — Modular REST API route handlers grouped by domain.
- `src/components/` — Reusable UI shell, SVG pieces, boards, clocks, notation, and providers.
- `src/app/` — App Router pages (Home, Games, Chess, Checkers, Play, Multiplayer, Tournaments, Leaderboard, History, Statistics, Profile, Settings, Admin, Auth).

## Persistent Authentication Flow

1. Login/Register issues a 15-minute `gg_access` JWT cookie and a 30-day `gg_refresh` opaque token cookie (SHA-256 hashed in `refresh_tokens`).
2. `SameSite=Lax`, `HttpOnly`, and dynamic `Secure` (enabled whenever served over HTTPS or behind `x-forwarded-proto: https`) prevent dropped cookies in local production previews.
3. Server-side `getSessionUser()` validates `gg_access` and transparently falls back to validating `gg_refresh` on SSR and API calls.
4. Client-side `apiFetch()` deduplicates concurrent `401` responses into a single `POST /api/auth/refresh` rotation call and retries the original request seamlessly.
5. `AuthProvider` also performs a proactive silent refresh every 12 minutes while signed in.
