# FeelTok — Mood-Based Social Web & Mobile Platform

FeelTok is a full-stack mood-based social platform built as a JavaScript ES-module monorepo:

- **`packages/shared`**: Shared Zod validation schemas, vibe/theme constants, and Axios auto-refresh HTTP API client.
- **`server/`**: Node.js 20 + Express REST API + Socket.IO real-time messaging + PostgreSQL (Prisma ORM) + AES-256-GCM message encryption + Argon2id password hashing.
- **`apps/web/`**: React 18 + Vite responsive web application (purple/gold glassmorphic theme, Hi Six Emotions Index, Happiness Calendar, Curated Stories, Group Chat, Invites, Share Cards, and Super Admin Control Panel).
- **`apps/mobile/`**: React Native (Expo) mobile application reusing `@feeltok/shared` and storing refresh tokens in Expo `SecureStore`.

## Prerequisites

- Node.js 20+ and npm 10+
- Docker & Docker Compose (for local PostgreSQL 16 and Redis 7) — note that automated server tests run in-process via PGlite if Docker is not available.

## Quick Start (Runs on Any Laptop — No Docker or `.env` Required)

1. **Install dependencies** *(automatically generates the Prisma client via `postinstall`)*:
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Run backend and web** *(in two terminals)*:
   ```bash
   npm run dev:server
   npm run dev:web
   ```
   > **Automatic Zero-Config Database:** If PostgreSQL is not running locally, the server automatically falls back to in-process **PGlite** and seeds the demo accounts below on startup, so `maya@feeltok.app` / `MayaGlow!2026` works immediately on any machine without Docker, `.env`, or `zrok`.

   Demo accounts (each with its own password):
   - `maya@feeltok.app` (`@maya_glow`, user) — `MayaGlow!2026`
   - `leo@feeltok.app` (`@leo_pulse`, user) — `LeoPulse!2026`
   - `zara@feeltok.app` (`@zara_moon`, user) — `ZaraMoon!2026`
   - `admin@feeltok.app` (`@feeltok_admin`, admin) — `AdminFeelTok!2026`

   Demo invite code seeded for `INVITE_ONLY=true`: `FEELTOK-WELCOME-1`.

   - **Local URLs:** Web UI at `http://localhost:5173` | Backend API at `http://localhost:4000`
   - **Access from other devices on the same Wi-Fi/LAN:** Vite is configured with `host: true`, so use the **Network** URL printed by `npm run dev:web` (e.g., `http://<your-ip>:5173`).

### Optional: Full PostgreSQL + Redis Setup (Docker)
If you want persistent PostgreSQL 16 + Redis 7 instead of in-process PGlite:
1. Copy `.env.example` to `.env` and set `USE_PGLITE=false`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `MESSAGE_ENC_KEY`.
2. Start services and seed:
   ```bash
   docker compose up -d
   npm run db:push
   npm run db:seed
   ```

## Hi Six & Platform Features
- **Hi Six Emotions**: `love`, `gratitude`, `apology`, `appreciation`, `mindfulness`, `thank_you` alongside the 12 `VIBES`.
- **Emotions Activities & Index** (`/emotions`): Send positive Feels, track weighted 7-day/30-day Emotions Index and breakdown.
- **Emotions Block & Happiness Calendar** (`/calendar`): Daily/weekly streak summary and monthly dominant-emotion color calendar.
- **Invite-Only Onboarding** (`/invites`, `/signup`): Shareable invite codes (`INVITE_ONLY=true`) with first-admin bootstrap and per-user quota.
- **Story-Based Profiles** (`/onboarding`, `/u/:handle`): 3-step creative wizard with relationship role, Hero Hi Six emotion, and `"My Story"`.
- **Encrypted Group Chat** (`/messages`): Real-time AES-256-GCM group chats, owner controls, and encrypted system join/leave events.
- **Push Notifications** (`/notifications`): Expo Push registration, per-trigger preferences, opt-out, and daily happiness reminders.
- **Curated Stories** (`/stories`): Daily featured story and emotion-filtered editorial stories managed by admins.
- **Super Admin Panel** (`/admin`): DAU/signup & emotion charts, user search/suspend/ban, activity monitor, and moderation.
- **Spread Smiles** (`/share/:type/:id`): Public Smile Cards with copyable links, SVG download, and WhatsApp/X/LinkedIn sharing.

## Security Architecture

- **Password hashing**: Argon2id (`19 MiB` memory, 2 iterations, unique salt per password).
- **Tokens**: Short-lived 15-minute JWT access tokens (kept in memory on web) + 256-bit rotating refresh tokens stored as SHA-256 hashes with family reuse detection and `httpOnly; SameSite=Strict` cookies + `X-CSRF-Token` check on cookie refresh.
- **Messaging encryption at rest**: AES-256-GCM with a random 12-byte IV per message and authentication tag verification. Non-members are rejected on both REST and Socket.IO handlers.
- **Abuse & XSS protection**: Helmet headers, strict CORS allowlist, per-route rate limits (`express-rate-limit` & `rate-limiter-flexible`), Zod validation on all REST and socket inputs, HTML tag stripping on user-generated text, suspension/ban enforcement on login/REST/sockets, and block-list enforcement across feeds, profiles, search, follows, Feels, groups, and messages.

## Testing & Linting

```bash
npm test
npm run test:web
npm run test:mobile
npm run lint
npm run build:web
```

See [docs/API_ENDPOINTS.md](docs/API_ENDPOINTS.md) for the complete API reference and manual demo walkthrough.
