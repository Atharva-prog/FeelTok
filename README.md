# FeelTok — Mood-Based Social Web & Mobile Platform

FeelTok is a full-stack mood-based social platform built as a JavaScript ES-module monorepo:

- **`packages/shared`**: Shared Zod validation schemas, vibe/theme constants, and Axios auto-refresh HTTP API client.
- **`server/`**: Node.js 20 + Express REST API + Socket.IO real-time messaging + PostgreSQL (Prisma ORM) + AES-256-GCM message encryption + Argon2id password hashing.
- **`apps/web/`**: React 18 + Vite responsive web application (React source, hooks, Zustand stores, and CSS — **no `.html` files are included** so your HTML teammate can add `index.html` with `<div id="root"></div>` and `<script type="module" src="/src/main.jsx"></script>`).
- **`apps/mobile/`**: React Native (Expo) mobile application reusing `@feeltok/shared` and storing refresh tokens in Expo `SecureStore`.

## Prerequisites

- Node.js 20+ and npm 10+
- Docker & Docker Compose (for local PostgreSQL 16 and Redis 7) — note that automated server tests run in-process via PGlite if Docker is not available.

## Quick Start

1. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Update `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `MESSAGE_ENC_KEY` (32-byte base64 key).

2. **Install dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Start PostgreSQL and Redis**:
   ```bash
   docker compose up -d
   ```

4. **Generate Prisma client, push schema, and seed demo data**:
   ```bash
   npx prisma generate --schema=server/prisma/schema.prisma
   npm run db:push
   npm run db:seed
   ```
   Demo accounts created by `seed.js` (password: `FeelTokDemo123!`):
   - `maya@feeltok.app` (`@maya_glow`, user)
   - `leo@feeltok.app` (`@leo_pulse`, user)
   - `zara@feeltok.app` (`@zara_moon`, user)
   - `admin@feeltok.app` (`@feeltok_admin`, admin)

5. **Run backend, web, and mobile**:
   ```bash
   npm run dev:server
   npm run dev:web
   npm run dev:mobile
   ```

   > **Note for Web HTML integration**: `apps/web/src/main.jsx` mounts React into `#root`. Add your team's `apps/web/index.html` containing `<div id="root"></div>` and `<script type="module" src="/src/main.jsx"></script>`.

## Security Architecture

- **Password hashing**: Argon2id (`19 MiB` memory, 2 iterations, unique salt per password).
- **Tokens**: Short-lived 15-minute JWT access tokens (kept in memory on web) + 256-bit rotating refresh tokens stored as SHA-256 hashes with family reuse detection and `httpOnly; SameSite=Strict` cookies + `X-CSRF-Token` check on cookie refresh.
- **Messaging encryption at rest**: AES-256-GCM with a random 12-byte IV per message and authentication tag verification. Non-members are rejected on both REST and Socket.IO handlers.
- **Abuse & XSS protection**: Helmet headers, strict CORS allowlist, per-route rate limits (`express-rate-limit` & `rate-limiter-flexible`), Zod validation on all REST and socket inputs, HTML tag stripping on user-generated text, and block-list enforcement across feeds, profiles, search, follows, and messages.

## Testing & Linting

```bash
npm test
npm run test:web
npm run lint
```
