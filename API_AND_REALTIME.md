# REST API & Real-Time Events

## REST Endpoints

| Prefix | Methods | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Database connectivity healthcheck |
| `/api/overview` | `GET` | Public platform pulse metrics |
| `/api/auth/register` | `POST` | Create user, profile, settings, and stats |
| `/api/auth/login` | `POST` | Verify credentials, issue HTTP-only cookies |
| `/api/auth/logout` | `POST` | Revoke refresh token, clear cookies |
| `/api/auth/refresh` | `POST` | Rotate refresh token & issue new access JWT |
| `/api/auth/me` | `GET` | Return current hydrated session user |
| `/api/auth/password` | `POST` | Change password (authenticated) |
| `/api/users` | `GET` | Search/list users |
| `/api/users/[id]` | `GET` | Fetch user + statistics |
| `/api/profiles/me` | `GET, PATCH` | Read/update own profile |
| `/api/profiles/[username]` | `GET` | Public profile, stats, achievements, recent games |
| `/api/settings` | `GET, PATCH` | Read/update theme & board preferences |
| `/api/games` | `GET, POST` | List games / create Local or AI match |
| `/api/games/[id]` | `GET, DELETE` | Fetch full `GameDTO` / delete game |
| `/api/games/[id]/move` | `POST` | Submit transactional, server-validated move |
| `/api/games/[id]/undo` | `POST` | Undo move (Local & AI only) |
| `/api/games/[id]/resign` | `POST` | Resign active game |
| `/api/games/[id]/draw` | `POST` | Offer, accept, or decline a draw |
| `/api/games/[id]/timeout` | `POST` | Claim server-verified clock timeout |
| `/api/games/[id]/export` | `GET` | Download PGN (Chess) or JSON (Checkers) |
| `/api/games/[id]/stream` | `GET` | Live SSE stream for a match |
| `/api/moves` | `GET, POST` | Query moves by `gameId` / submit move |
| `/api/chess` | `POST` | Stateless Chess engine (`legal-moves`, `validate`, `ai-move`, `parse-fen`) |
| `/api/checkers` | `POST` | Stateless Russian Checkers engine (`initial`, `legal-moves`, `validate`, `ai-move`) |
| `/api/rooms` | `GET, POST` | List open rooms / create room |
| `/api/rooms/[code]` | `GET, DELETE` | Inspect / close room |
| `/api/rooms/join` | `POST` | Join room by code and start live match |
| `/api/rooms/matchmake` | `POST, DELETE` | Enter / leave random matchmaking queue |
| `/api/rooms/stream` | `GET` | Live SSE stream for lobby & match-found alerts |
| `/api/leaderboard` | `GET` | Ranked Elo standings (`gameType=CHESS\|CHECKERS`) |
| `/api/statistics` | `GET` | Authenticated user analytics & rating series |
| `/api/achievements` | `GET` | All achievements with unlock state |
| `/api/tournaments` | `GET, POST` | List / create tournaments |
| `/api/tournaments/[id]` | `GET, POST, PATCH` | Standings / join or leave / update status |
| `/api/notifications` | `GET, PATCH` | Fetch / mark notifications read |
| `/api/admin` | `GET, PATCH` | RBAC-protected KPIs, users, games, logs, actions |

## Real-Time Events (SSE & WebSocket Gateway)

Channels:
- `game:<gameId>` — `game:sync`, `game:update`
- `lobby:rooms` — `lobby:updated`
- `user:<userId>` — `match:started`, `draw:offered`

Both `/api/games/[id]/stream` (SSE) and `src/lib/realtime/ws-server.ts` (RFC 6455 WebSocket on `/ws`) subscribe to the same `realtimeHub` and emit identical JSON payloads.
