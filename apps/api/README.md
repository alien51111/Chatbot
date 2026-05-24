# Vitas API

Express backend for the Vitas omnichannel dashboard.

## Stack

- **Express** — REST API
- **Supabase** — Auth + PostgreSQL
- **Redis + BullMQ** — job queues (inbound, outbound, AI)
- **Socket.IO** — real-time agent events
- **Meta Graph API** — WhatsApp, Facebook, Instagram

## Development

```bash
# From repo root
pnpm install

# From apps/api (requires apps/api/.env)
pnpm dev
```

The server starts on `PORT` (default `3001` locally).

## Production

```bash
pnpm start
```

Or via Docker from the repo root:

```bash
docker compose up --build api
```

## Environment

Copy and fill `apps/api/.env`:

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | Yes | Secret for signing access tokens |
| `JWT_ACCESS_EXPIRES_IN` | Optional | Access token lifetime (default `15m`) |
| `REFRESH_TOKEN_EXPIRES_DAYS` | Optional | Refresh token lifetime in days (default `365`) |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE` | Yes | Service role key (backend only) |
| `REDIS_URL` | Yes* | Redis connection URL (*unless `WORKERS_ENABLED=false`) |
| `META_APP_SECRET` | Yes | Meta webhook HMAC secret |
| `META_VERIFY_TOKEN` | Yes | Meta webhook verify token |
| `WHATSAPP_PHONE_NUMBER_ID` | Outbound | WhatsApp Cloud API phone ID |
| `WHATSAPP_ACCESS_TOKEN` | Outbound | WhatsApp access token |
| `GEMINI_API_KEY` | AI jobs | Google Gemini API key |
| `ENCRYPTION_KEY` | Optional | 64-char hex key for token encryption |
| `CORS_ORIGIN` | Optional | Allowed frontend origin(s), comma-separated |
| `PORT` | Optional | HTTP port (default `3001`) |
| `WORKERS_ENABLED` | Optional | Set `false` to run API without BullMQ workers |

Apply the database schema via Supabase SQL Editor (in order):

1. [`schema.sql`](./schema.sql)
2. [`schema-auth.sql`](./schema-auth.sql)
3. [`schema-multitenant.sql`](./schema-multitenant.sql)
4. [`schema-profiles-fk-fix.sql`](./schema-profiles-fk-fix.sql) — required so dashboard users can have profiles/companies

Create the first admin user from local env (credentials are **not** stored in SQL files):

```bash
cd apps/api
cp .env.example .env   # fill SUPABASE_* and ADMIN_EMAIL / ADMIN_PASSWORD
pnpm seed:admin
```

## Auth

- `POST /api/v1/auth/login` — email + password → access + refresh tokens
- `POST /api/v1/auth/refresh` — rotate refresh token, issue new access token
- `POST /api/v1/auth/logout` — revoke tokens (Bearer + optional refresh token body)
- `GET /api/v1/auth/me` — current user from access JWT
- `POST /api/v1/auth/register` — create user (bcrypt hash stored in `users` table)

Sessions stay signed in for up to **365 days** via refresh tokens. Access JWTs expire every **15 minutes** and are renewed automatically by the web app.

Do not commit `apps/api/.env`. Use `.env.example` as a template and run `pnpm seed:admin` to create the admin account.

## Routes

- `GET /health`
- `/auth` — refresh, me
- `/conversations` — inbox + replies
- `/messages` — single message ops + retry
- `/leads` — loan qualification
- `/tickets` — support tickets
- `/webhooks/whatsapp`, `/webhooks/meta` — Meta inbound webhooks
