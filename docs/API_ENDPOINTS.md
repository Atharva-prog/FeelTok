# FeelTok API Reference & Manual Demo Script

## 1. Environment Variables
- `PORT` (default `4000`)
- `DATABASE_URL` (PostgreSQL connection string)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `MESSAGE_ENC_KEY` (32-byte base64 key for AES-256-GCM)
- `CLIENT_ORIGIN` (comma-separated CORS & Socket.IO origins)
- `INVITE_ONLY` (`true` in production/dev, `false` default in `NODE_ENV=test`)
- `EXPO_PUSH_URL` (optional override, defaults to `https://exp.host/--/api/v2/push/send`)

## 2. REST API Endpoints

### Auth & Profiles
- `POST /api/auth/register` — `{ email, password, handle, displayName, inviteCode? }`
- `POST /api/auth/login` — `{ email, password }` (enforces lockout & suspension/ban)
- `POST /api/auth/refresh` — rotating refresh token (`X-CSRF-Token` required for cookie flow)
- `POST /api/auth/logout`
- `GET /api/users/me`, `PATCH /api/users/me` — includes `story`, `relationshipRole`, `heroEmotion`
- `PUT /api/users/me/interests` — min 3 unique vibes
- `GET /api/users/:handle` — profile, story, posts, counts

### Posts, Feed, Search & Engagement
- `POST /api/posts`, `GET /api/posts/:id`, `PATCH /api/posts/:id`, `DELETE /api/posts/:id` — supports `vibe` + optional Hi Six `emotion`
- `GET /api/feed?filter=all|following&vibe=&emotion=&cursor=&limit=`
- `POST /api/uploads/sign`
- `PUT/DELETE /api/posts/:id/reaction`, `POST /api/posts/:id/comments`
- `GET /api/search?q=&type=people|hashtags|vibes`

### Hi Six Emotions, Emotions Index, Block & Happiness Calendar
- `POST /api/emotions/activities` — `{ emotion, recipientId?, conversationId?, message? }`
- `GET /api/emotions/activities`
- `GET /api/emotions/index` & `GET /api/emotions/index/:handle`
- `GET /api/emotions/block?period=daily|weekly`
- `GET /api/calendar?month=YYYY-MM`
- `POST /api/calendar/checkin` — `{ date?, emotion, note? }`

### Invites
- `GET /api/invites/config` — `{ inviteOnly, canBootstrapAdmin }`
- `GET /api/invites/validate/:code`
- `GET /api/invites`, `POST /api/invites` — `{ email?, phone? }`

### Direct & Group Messaging (REST + Socket.IO)
- `GET /api/conversations`, `POST /api/conversations` (direct)
- `POST /api/conversations/groups` — `{ name, memberIds, avatarUrl? }`
- `PATCH /api/conversations/:id` — rename group (owner)
- `POST /api/conversations/:id/members` — add members (owner)
- `DELETE /api/conversations/:id/members/:userId` — remove member (owner)
- `POST /api/conversations/:id/leave` — leave group
- `GET /api/conversations/:id/messages?cursor=`
- Socket events: `join`, `message:send`, `message:new`, `message:delivered`, `message:read`, `typing:start`, `typing:stop`, `presence:update`, `notification:new`, `conversation:updated`

### Notifications & Expo Push
- `GET /api/notifications`, `POST /api/notifications/read`
- `POST /api/notifications/devices`, `DELETE /api/notifications/devices`
- `GET /api/notifications/preferences`, `PATCH /api/notifications/preferences`
- `POST /api/notifications/reminders/run` (admin trigger)

### Curated Stories & Spread Smiles
- `GET /api/stories?emotion=&cursor=&limit=`, `GET /api/stories/daily`, `GET /api/stories/:id`
- `GET /api/stories/admin/all`, `POST /api/stories`, `PATCH /api/stories/:id`, `POST /api/stories/:id/publish`, `POST /api/stories/:id/unpublish`, `DELETE /api/stories/:id` (admin)
- `GET /api/share/:type/:id` (`post` | `story` | `feel`)

### Super Admin (`/api/admin`)
- `GET /api/admin/stats` — totals + 7-day DAU/signups + Hi Six distribution + `AuditLog`
- `GET /api/admin/users?q=&status=&role=`, `GET /api/admin/users/:id`, `PATCH /api/admin/users/:id/status`
- `GET /api/admin/activity?from=&to=&type=`
- `GET /api/admin/groups`, `DELETE /api/admin/groups/:id`
- `GET /api/admin/posts`, `DELETE /api/admin/posts/:id`
- `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`

---

## 3. Manual Demo Script (Feature-by-Feature)

1. **Invite-Only Onboarding & Creative Story Registration (`/signup`, `/onboarding`):**
   - Open `/signup`, enter seeded invite code `FEELTOK-WELCOME-1` (or sign in as `maya@feeltok.app` / `FeelTokDemo123!`).
   - Complete the 3-step Story Wizard: pick Relationship Role (e.g., `Friend`), Hero Emotion (`Gratitude`), write `"My Story"`, and select 3+ feed vibes.
2. **Hi Six Foundation (`/`, `/create`):**
   - Open `/create`, pick both a Mood Tag (`Cozy`) and a Hi Six Emotion (`Appreciation`), publish post.
   - Return to `/` Home Feed and filter by Hi Six chips.
3. **Emotions Activities & Emotions Index (`/emotions`):**
   - Select `Gratitude`, pick `@leo_pulse`, send a Feel note, and inspect the updated 7-day trend chart & Hi Six breakdown.
4. **Emotions Block & Happiness Calendar (`/calendar`):**
   - Switch Daily/Weekly on Emotions Block to view streak and counts; tap a date on the monthly Happiness Calendar and log a check-in.
5. **Story Profile & Invite-a-Friend (`/u/maya_glow`, `/invites`):**
   - View `"My Story"`, relationship role, hero emotion, and Emotions Index on profile; visit `/invites` to generate and copy a friend invite link.
6. **Group Chat (`/messages`):**
   - Open `"Hi Six Circle"` or click **New Group**, send an encrypted group message, open **Members** to rename or add/remove members.
7. **Push & Notification Preferences (`/notifications`):**
   - View in-app Feel/invite/reaction alerts and toggle push notification & daily reminder preferences.
8. **Curated Stories & Spread Smiles (`/stories`, `/share/...`):**
   - Open `/stories` to read the Daily Featured Story, filter by Hi Six, and click **Spread Smile** to open `/share/story/:id` (copy link, download SVG Smile Card, or share to WhatsApp/X/LinkedIn).
9. **Super Admin Panel (`/admin`):**
   - Sign in as `admin@feeltok.app` / `FeelTokDemo123!` and open `/admin`: inspect DAU & Hi Six charts, search/suspend/unsuspend users, filter the Activity Monitor, moderate posts/groups/reports, and publish/unpublish Curated Stories.
