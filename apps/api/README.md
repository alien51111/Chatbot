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

# Start local Redis (recommended for dev)
docker compose up redis -d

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
| `REDIS_URL` | Yes* | Redis connection URL (*unless `WORKERS_ENABLED=false`). For local dev, leave empty and run `docker compose up redis -d` from the repo root. Avoid pointing at Upstash free tier locally — BullMQ workers poll constantly and exhaust daily quotas. |
| `META_APP_SECRET` | Yes | Meta webhook HMAC secret |
| `META_VERIFY_TOKEN` | Yes | Meta webhook verify token |
| `VITAS_COMPANY_ID` | Yes | Supabase `companies.id` for Vitas (set after `pnpm seed:admin`) |
| `WHATSAPP_PHONE_NUMBER_ID` | Yes | WhatsApp Cloud API phone number ID |
| `WHATSAPP_ACCESS_TOKEN` | Yes | WhatsApp access token |
| `FACEBOOK_PAGE_ID` | Yes | Facebook Page ID (webhook routing) |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Yes | Facebook Page access token |
| `INSTAGRAM_ACCOUNT_ID` | Yes | Instagram business account ID |
| `INSTAGRAM_ACCESS_TOKEN` | Optional | Instagram token (falls back to Facebook page token) |
| `GEMINI_API_KEY` | Yes | Google Gemini API key |
| `GEMINI_MODEL` | Optional | Model id (default `gemini-2.5-flash`) |
| `GEMINI_TEMPERATURE` | Optional | Reply temperature (default `0.5`) |
| `GEMINI_MAX_TOKENS` | Optional | Max output tokens (default `1024`) |
| `AI_ENABLED` | Optional | Enable AI replies (default `true`) |
| `AI_SUGGEST_ESCALATION` | Optional | Append human handoff when confidence is low |
| `AI_USE_CUSTOMER_HISTORY` | Optional | Include recent messages in AI context |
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

### Demo data

The backend no longer ships mock/seed demo data. Demo data lives in the frontend only — enable it with `NEXT_PUBLIC_USE_MOCK_DATA=true` in `apps/web/.env.local` (see `apps/web/lib/mockData/`).

## Auth

- `POST /api/v1/auth/login` — email + password → access + refresh tokens
- `POST /api/v1/auth/refresh` — rotate refresh token, issue new access token
- `POST /api/v1/auth/logout` — revoke tokens (Bearer + optional refresh token body)
- `GET /api/v1/auth/me` — current user from access JWT
- `POST /api/v1/auth/set-password` — accept workspace invite and set password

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
