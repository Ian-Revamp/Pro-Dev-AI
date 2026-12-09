# Out of Office AI: Contractor Dashboard (POC)

A desktop browser proof of concept of the contractor dashboard for **Out of Office AI**, an after-hours AI phone and text answering service for HVAC contractors in Florida. The AI voice agent is built separately. This repo is the dashboard the contractor uses to see what the AI handled overnight.

The demo company is **Lakeside Air & Heat**, Orlando, FL (fictional). All names, addresses and phone numbers are fake, and every phone number uses the 555 range.

## What is in the box

- **Overnight** home screen with an urgent/safety banner, a morning report, and the overnight activity list.
- **Calls** with category and status filters, search, and a full call detail: summary, promised next step, recording notice, audio player, transcript, linked booking, and status actions.
- **Texts** with AI and staff modes, takeover, hand back, and a staff reply box.
- **Bookings** for today and the next few days, with source (call or text) and details.
- **Settings** that read and write the contractor's business profile, plus a **Light / Dark** appearance control.
- **Demo controls** behind `?demo=1`, including live urgent/safety/routine call simulations, an incoming text, and a full reset.
- Live updates over Server-Sent Events, so new calls and texts appear without a refresh.
- Event endpoints for the future voice pipeline, protected by a shared secret and validated with zod.
- Seed data, a reset endpoint, and tests for the event endpoints and tenant isolation.

## Stack, and why Drizzle instead of Prisma

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS.
- **Backend:** Node, Express 4, TypeScript, zod.
- **Database:** Postgres 16, Drizzle ORM, drizzle-kit migrations.
- **Tests:** Vitest, Supertest, and PGlite.

I chose **Drizzle**. The schema lives in TypeScript next to the queries, the migrations are plain SQL, and the tenant-scoping tests can run against **PGlite**, a Postgres build that runs in process. That means `npm test` needs no Docker and no database service. Prisma would have worked, but its generated client and engine binary add weight that this small POC does not need, and the in-process test setup is simpler with Drizzle.

## Repo layout

```
apps/
  api/            Express API
    src/
      db/         Drizzle schema, seed, migration runner
      routes/     auth, overnight, calls, texts, bookings, settings, events, stream, demo
      services/   event handling and overnight window logic
      schemas/    zod event payloads
    tests/        event endpoint and tenant isolation tests
    drizzle/      generated SQL migrations
  web/            Next.js dashboard
    app/          Overnight, Calls, Texts, Bookings, Settings, Login
    components/   UI pieces
    lib/          API client, types, formatting, live updates hook
docker-compose.yml  Postgres for local dev
```

## Quick start

Requirements: Node 20 or newer, npm 10 or newer, and Docker Desktop (for local Postgres).

```bash
npm install
docker compose up -d db
```

Create the API environment file:

```bash
# macOS / Linux
cp apps/api/.env.example apps/api/.env

# Windows PowerShell
Copy-Item apps/api/.env.example apps/api/.env
```

Then create the tables, seed the demo, and run both apps:

```bash
npm run db:migrate
npm run seed
npm run dev
```

- Dashboard: http://localhost:3000
- API: http://localhost:4000 (health check at `/api/health`)

In development, the web app talks to `http://localhost:4000` by default. Production uses the same origin unless `NEXT_PUBLIC_API_URL` is set. To override the development URL, create `apps/web/.env.local` from `apps/web/.env.local.example`.

You can also run the two sides separately with `npm run dev:api` and `npm run dev:web`.

## Demo login

```
Email:    owner@lakesideair.com
Password: Lakeside2026!
```

A second user, `tasha@lakesideair.com`, is seeded as office staff with the same password. A second contractor, Suncoast Comfort Co., is also seeded with `other@suncoastcomfort.com` and the same password. It has no calls or texts, which makes tenant isolation easy to show.

## Demo mode

Open the dashboard with the query parameter:

```
http://localhost:3000/?demo=1
```

A **Demo controls** panel appears in the bottom right corner:

- **Simulate urgent call**: AC out, elderly person in the home, 94 degrees inside.
- **Simulate safety call**: homeowner smells gas near the furnace.
- **Simulate routine call**: books a maintenance tune-up into the next weekday slot.
- **Simulate incoming text**: a customer asks about tomorrow, and the AI replies if the thread is still in AI mode.
- **Reset demo data**: clears this contractor's demo rows and reseeds them. Click twice to confirm.

The simulator does not write to the database directly. The API builds a realistic event payload and posts it over HTTP to its own public event endpoints (`/api/events/...`) with the shared secret, held server-side. The browser never sees the secret. That is the same path the real voice pipeline will use, so a simulated urgent call exercises validation, persistence, and the live event stream exactly like a real one.

The urgent banner is driven by calls with category `urgent` or `safety` and status `new`. Marking a call called back or handled removes it from the banner.

## Event API contract

These are the endpoints the voice pipeline calls. Base URL in local dev: `http://localhost:4000`.

Every request needs:

```
Content-Type: application/json
x-ooo-secret: <EVENTS_SHARED_SECRET>
```

Every body is validated with zod. `contractorId` is required on every event, because the API is multi-tenant from the first table. In production, the voice pipeline resolves the contractor from the phone number the call came into.

### POST /api/events/call-started

```json
{
  "contractorId": "<contractor uuid>",
  "callerName": "Tanya Alvarez",
  "callerPhone": "(407) 555-0132",
  "address": "4821 Lakeside Vista Dr, Winter Garden, FL 34787",
  "startedAt": "2026-12-09T01:12:00-05:00"
}
```

`callerName`, `address`, and `startedAt` are optional. `startedAt` defaults to now. Phones are normalized to `+1` plus digits.

Response `201`:

```json
{ "ok": true, "callId": "a3f1c0d2-4e5f-4a6b-8c7d-9e0f1a2b3c4d" }
```

Keep that `callId` for `call-ended`.

### POST /api/events/call-ended

```json
{
  "contractorId": "<contractor uuid>",
  "callId": "<callId from call-started>",
  "durationSeconds": 278,
  "category": "urgent",
  "aiSummary": "AC not cooling with a 6 month old baby in the home. Inside temp 88 degrees. Marked urgent for first thing this morning.",
  "transcript": [
    { "speaker": "ai", "text": "Thanks for calling Lakeside Air and Heat. This call is being recorded. How can I help you tonight?" },
    { "speaker": "caller", "text": "Our AC stopped cooling and it is 88 degrees inside.", "at": "2026-12-09T01:12:18-05:00" }
  ],
  "recordingUrl": "https://recordings.example.com/abc123.wav",
  "consentNoticePlayed": true,
  "promisedNextStep": "The shop will call you first thing in the morning. If the baby shows signs of heat distress, hang up and call 911.",
  "callerName": "Tanya Alvarez",
  "callerPhone": "(407) 555-0132",
  "address": "4821 Lakeside Vista Dr, Winter Garden, FL 34787",
  "booking": {
    "jobType": "Maintenance tune-up",
    "slotStart": "2026-12-10T10:00:00-05:00",
    "slotEnd": "2026-12-10T11:00:00-05:00",
    "notes": "Seasonal tune-up."
  }
}
```

- `category` is one of `urgent`, `safety`, `routine`, `question`, `spam`.
- `transcript` is an array of `{ speaker: "ai" | "caller", text, at? }`.
- `recordingUrl` can be an absolute URL or a path such as `/demo-recording.wav`.
- `booking` is optional. When present, a booking is created and linked to the call.
- The call must exist and belong to the contractor, otherwise the API returns `404`.

Response `200`:

```json
{ "ok": true, "callId": "...", "bookingId": "..." }
```

`bookingId` is `null` when no booking was created.

### POST /api/events/sms-inbound

```json
{
  "contractorId": "<contractor uuid>",
  "customerPhone": "(407) 555-0140",
  "customerName": "Jordan Lee",
  "body": "Hi, are you open Saturday?",
  "sentAt": "2026-12-09T06:50:00-05:00"
}
```

Creates the conversation if it does not exist yet. Response `201`:

```json
{ "ok": true, "conversationId": "...", "messageId": "..." }
```

### POST /api/events/sms-outbound

```json
{
  "contractorId": "<contractor uuid>",
  "customerPhone": "(407) 555-0140",
  "body": "Hi Jordan, yes. Saturday hours are 8 AM to 2 PM.",
  "sender": "ai",
  "sentAt": "2026-12-09T06:52:00-05:00"
}
```

`sender` is `ai` or `staff` and defaults to `ai`. The conversation must already exist. If staff has taken over the thread, an AI outbound message is rejected with `409`, so the AI cannot talk over staff.

Response `201`:

```json
{ "ok": true, "conversationId": "...", "messageId": "..." }
```

### Error responses

| Status | Body | When |
| --- | --- | --- |
| 401 | `{ "error": "Missing event secret" }` | No `x-ooo-secret` header |
| 401 | `{ "error": "Invalid event secret" }` | Wrong secret |
| 400 | `{ "error": "Invalid payload", "issues": [...] }` | zod validation failed |
| 404 | `{ "error": "Contractor not found" }` | Unknown `contractorId` |
| 404 | `{ "error": "Call not found for this contractor" }` | Unknown or other tenant's `callId` |
| 404 | `{ "error": "Conversation not found for this contractor" }` | `sms-outbound` before any inbound |
| 409 | `{ "error": "Conversation is in staff mode. The AI reply was not sent." }` | AI reply after takeover |

Event writes are not idempotent yet. A retried `call-ended` would overwrite the call and could create a second booking, so the pipeline should retry only on transport errors.

## Dashboard API (used by the web app)

All of these require `Authorization: Bearer <token>` except login and the event/SSE routes noted above.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Email and password, returns a JWT and the user/contractor |
| GET | `/api/auth/me` | Current user and contractor |
| GET | `/api/overnight` | Urgent banner, morning report, activity list |
| GET | `/api/calls` | List, filters `category`, `status`, `q` |
| GET | `/api/calls/:id` | Call detail with linked booking |
| PATCH | `/api/calls/:id` | Set status to `new`, `called_back` or `handled` |
| GET | `/api/texts` | Thread list with mode and last message |
| GET | `/api/texts/:id` | Thread with messages |
| POST | `/api/texts/:id/takeover` | Switch to staff mode |
| POST | `/api/texts/:id/handback` | Switch back to AI mode |
| POST | `/api/texts/:id/reply` | Staff reply, staff mode only |
| GET | `/api/bookings` | Bookings, optional `from` and `to` |
| GET | `/api/settings` | Contractor profile |
| PUT | `/api/settings` | Update contractor profile |
| GET | `/api/stream?token=<jwt>` | SSE live events |
| POST | `/api/demo/simulate` | Demo only, body `{ "type": "urgent" \| "safety" \| "routine" \| "text" }` |
| POST | `/api/demo/reset` | Reseed this contractor's demo data |

## Multi-tenancy

Every tenant table has `contractor_id`: `users`, `calls`, `bookings`, `conversations`. `messages` belong to a conversation, so their tenancy is enforced by joining `conversations` and filtering on `contractor_id`. Every dashboard query takes the contractor from the JWT, never from a request parameter. Call, thread, and booking detail lookups include the contractor in the `WHERE` clause, so another tenant's ID returns `404`, not data.

The event endpoints are trusted service calls. They are authenticated by the shared secret, and the payload names the tenant.

One data model adjustment: instead of `calls.booking_id`, a booking stores `call_id` or `conversation_id`. That avoids a circular foreign key, and the call detail looks up its booking by `call_id`.

## Live updates

The dashboard subscribes to `GET /api/stream?token=<jwt>` with an `EventSource`. The token goes in the query string because `EventSource` cannot set headers. Events are published through an in-memory subscriber map keyed by contractor, so each connection only receives its own tenant's events. Pages refetch their data when an event arrives.

This is a single-process design. If the API runs as several instances, replace the in-memory bus with Postgres `LISTEN/NOTIFY` or Redis. For this POC, one instance is enough.

## Tests

```bash
npm test
```

15 tests run against PGlite with the real migrations applied. No Docker or running API needed. They cover:

- Login rejects a wrong password, and `/me` is scoped to the contractor.
- Event endpoints reject a missing secret, a wrong secret, and invalid payloads.
- Event endpoints reject unknown contractors and unknown calls.
- `call-started` plus `call-ended` creates a call and a booking.
- `sms-inbound` creates a thread and `sms-outbound` records a reply.
- AI replies are blocked after staff takeover, staff replies work, and hand back restores AI mode.
- One contractor never sees or updates another contractor's calls, overnight banner, or text threads.

## What is mocked

- **The voice AI and the phone/SMS provider.** There is no Gemini Live, Twilio, or Telnyx in this repo. The event endpoints are the contract the real pipeline will call.
- **Audio.** The recording player uses `apps/web/public/demo-recording.wav`, 14 seconds of silence, as placeholder audio.
- **Call back and Text buttons.** They are visual only and show a toast in the demo.
- **AI text replies in the simulator.** The demo posts an AI reply as a second event, and skips it when the thread is in staff mode.
- **Settings.** They save to the database but do not change AI behavior.
- **Auth.** A simple JWT in localStorage, 12 hour expiry, no refresh, no signup or password reset. Desktop demo only.
- **Live events.** In-memory SSE bus, single API instance.
- **Recording consent.** Stored and displayed as a boolean. The actual notice is played by the voice agent.

The UI is desktop only, designed for Chrome at 1280px and wider.

The light/dark appearance choice is saved in the browser's `localStorage` (`ooo_theme`), per device. It is not stored in the database, and an inline script applies it before first paint so dark mode does not flash.

## Deployment notes for a cheap host

**Netlify (frontend and API together):**

The Next.js deployment serves the existing Express routes under `/api`; verify the deployment by opening `/api/health` and checking for `{"ok":true}`. Leave `NEXT_PUBLIC_API_URL` unset to use the same-origin API. Set the server-only `JWT_SECRET` and `EVENTS_SHARED_SECRET` for deployed API requests. Netlify supplies the database connection and applies the baseline migration from `netlify/database/migrations/` at deploy time. The baseline creates tables but does not load demo users or replace existing data.

The same-origin dashboard refreshes every five seconds while visible. Standalone APIs continue to use server-sent events.

**Separate frontend and API:**

**Frontend on Vercel (free tier works):**

1. Import the repo, set the root directory to `apps/web`.
2. Build command `next build`, output handled by Next.js.
3. Set `NEXT_PUBLIC_API_URL` to the public API URL, for example `https://ooo-api.up.railway.app`.

**API and Postgres on Railway (about $5/month, or use Render + Neon free tiers):**

1. Create a Railway project and add the Postgres plugin.
2. Deploy the repo with root directory `apps/api`, build `npm run build`, start `npm run start`.
3. Environment variables:
   - `DATABASE_URL` from the Postgres service
   - `JWT_SECRET` and `EVENTS_SHARED_SECRET`, long random values
   - `WEB_ORIGIN` set to the Vercel URL, for CORS
   - `PORT` is provided by Railway
4. Run migrations and seed once from a shell or one-off command: `npm run db:migrate` then `npm run seed`.

If you use Neon for Postgres instead, set `DATABASE_URL` to the Neon connection string. Keep the API on Railway or Render so SSE connections stay open. Render's free tier sleeps when idle, which drops SSE connections, so a paid instance is better for a live demo.

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs API and web together |
| `npm run dev:api` | API only, on port 4000 |
| `npm run dev:web` | Web only, on port 3000 |
| `npm run build` | Builds the API and the web app |
| `npm test` | API tests |
| `npm run db:migrate` | Applies Drizzle migrations |
| `npm run db:generate` | Generates a migration after a schema change |
| `npm run seed` | Wipes and reseeds the database |

## Notes

- The overnight window is the previous evening's after-hours start through this morning's after-hours end, in the contractor's timezone. It is computed from the contractor's settings.
- "Texts handled" in the morning report counts inbound customer text messages in that window.
- Lists are capped at 100 rows. There is no pagination, which is fine for a demo.
- The after-hours demo runs in `America/New_York`, matching the Florida contractor.
