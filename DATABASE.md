# Database Schema (PostgreSQL + Drizzle ORM)

Defined in `src/db/schema.ts` and managed via `drizzle-kit`.

## Tables

1. `users` — Accounts, credentials (bcrypt hash), RBAC role (`USER`, `MODERATOR`, `ADMIN`), ban status.
2. `refresh_tokens` — SHA-256 hashed rotating refresh tokens with expiry & revocation timestamps.
3. `user_profiles` — Display name, bio, country code, avatar color, title, preferred game.
4. `user_settings` — Theme, board theme, sound, coordinates, legal-move indicators, auto-queen.
5. `player_statistics` — Per-discipline (`CHESS`, `CHECKERS`) Elo rating, peak, W/D/L, streaks.
6. `games` — Match metadata, clocks, `initial_state`, `current_state`, `state_meta` JSONB, `version` counter, rating deltas.
7. `game_moves` — Sequential ply history (`UNIQUE(game_id, ply)`), notation, squares, `state_after`, remaining clock.
8. `game_rooms` — Multiplayer invite rooms with unique 6-char `code`.
9. `matchmaking_queue` — Active random matchmaking entries (`UNIQUE(user_id)`).
10. `achievements` — Achievement catalog.
11. `user_achievements` — Unlocked achievements (`UNIQUE(user_id, achievement_id)`).
12. `tournaments` — Scheduled/active/completed tournaments.
13. `tournament_participants` — Registrations and standings (`UNIQUE(tournament_id, user_id)`).
14. `notifications` — In-app user notifications with read tracking.
15. `audit_logs` — Immutable administrative and security event trail.

## Concurrency Control

`submitGameMove()` runs inside `db.transaction()` and acquires `SELECT * FROM games WHERE id = $1 FOR UPDATE`, preventing duplicate plies, stale-turn overwrites, and double rating updates under concurrent submissions.
