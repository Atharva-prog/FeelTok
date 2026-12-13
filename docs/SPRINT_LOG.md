# FeelTok — Agile Sprint Log (`FT-HS-01` – `FT-HS-10`)

This log records each implemented vertical slice, tests added, and engineering decisions for portfolio and assessment evidence.

---

## FT-HS-01: Hi Six Emotions Foundation
- **What was done:**
  - Added `HI_SIX`, `HI_SIX_IDS`, and `HI_SIX_MAP` (`love`, `gratitude`, `apology`, `appreciation`, `mindfulness`, `thank_you`) to `packages/shared/src/constants.js` alongside the existing 12 `VIBES`.
  - Updated `createPostSchema` and `updatePostSchema` in `packages/shared/src/schemas.js` with optional `emotion`.
  - Added nullable `emotion` column and index to `Post` in `server/prisma/schema.prisma`, updated `server/tests/setupTestDb.js`, updated `posts.controller.js`, `feed.controller.js`, `validators/index.js`, and `seed.js`.
  - Added minimal `apps/web/index.html` mounting `#root` + `/src/main.jsx` so Vite production builds succeed, and added Hi Six selector/filter/badge UI to `CreatePostPage.jsx`, `FeedPage.jsx`, `PostCard.jsx`, `CreatePostScreen.js`, and `FeedScreen.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `HI_SIX` & `createPostSchema` emotion validation.
  - `server/tests/posts_feed.test.js`: creating posts with `emotion` and filtering `/api/feed?emotion=gratitude`.
  - `apps/web/tests/theme.test.js`: `HI_SIX` constant verification.
- **Decisions:** Kept `Post.emotion` optional/additive alongside `Post.vibe` so all existing posts, feeds, and the 18 baseline tests remain 100% backward-compatible without altering FeelTok's core app design.

---

## FT-HS-02: Emotions-Based Activities & Emotions Index
- **What was done:**
  - Added `EmotionActivity` Prisma model (`senderId`, `recipientId?`, `conversationId?`, `emotion`, `message`, `createdAt`) in `server/prisma/schema.prisma` and `server/tests/setupTestDb.js`.
  - Added `createEmotionActivitySchema` and API methods (`sendFeel`, `getFeelActivities`, `getMyEmotionIndex`, `getEmotionIndexByHandle`) in `@feeltok/shared`.
  - Implemented `server/src/services/emotions.service.js`, `server/src/controllers/emotions.controller.js`, `server/src/routes/emotions.routes.js` (`/api/emotions/activities`, `/api/emotions/index`, `/api/emotions/index/:handle`), mounted in `server/src/app.js`, and seeded sample Feel activities in `seed.js`.
  - Built `apps/web/src/pages/EmotionsPage.jsx` ("Send a Feel" + weighted Emotions Index dashboard with 7-day bar chart and Hi Six breakdown), linked in `Layout.jsx` + `App.jsx` + `ProfilePage.jsx`, and `apps/mobile/src/screens/EmotionsScreen.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `createEmotionActivitySchema` validation.
  - `server/tests/emotions.test.js`: directed & mindfulness Feels, XSS stripping, weighted 7d/30d index + breakdown, notifications, and block enforcement.
  - `apps/web/tests/components.test.jsx`: SSR React tests for `PostCard` (Vibe + Hi Six) and `EmotionsPage`.
- **Decisions:** Used lightweight CSS/flex bar charts matching FeelTok's purple/gold theme instead of adding heavy external charting libraries.

---

## FT-HS-03: Emotions Block & Happiness Calendar
- **What was done:**
  - Added `DailyCheckin` Prisma model (`userId`, `date`, `emotion`, `note`, unique `(userId, date)`) in `schema.prisma` and `setupTestDb.js`.
  - Added `dailyCheckinSchema` and API methods (`getEmotionsBlock`, `getCalendar`, `saveDailyCheckin`) in `@feeltok/shared`.
  - Implemented `getEmotionsBlockForUser` (daily/weekly given & received counts + streak) and `getHappinessCalendar` (monthly grid with dominant Hi Six emotion/color & per-day activities) plus `server/src/routes/calendar.routes.js` (`/api/calendar`, `/api/calendar/checkin`) and `GET /api/emotions/block`.
  - Built `apps/web/src/pages/CalendarPage.jsx` (`/calendar` route in `App.jsx` & `Layout.jsx`), extended `apps/mobile/src/screens/EmotionsScreen.js`, and seeded sample check-ins in `seed.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `dailyCheckinSchema` validation.
  - `server/tests/calendar.test.js`: check-in upsert, XSS note stripping, Emotions Block streak, and Happiness Calendar dominant color & activities.
  - `apps/web/tests/components.test.jsx`: `CalendarPage` SSR render check.
- **Decisions:** Stored `DailyCheckin.date` as `YYYY-MM-DD` strings so day lookup and unique constraints stay deterministic across timezones.

---

## FT-HS-04: Invite-Only Onboarding & Invite-a-Friend
- **What was done:**
  - Added `Invite` Prisma model (`code` unique, `inviterId`, `email?`, `phone?`, `status`, `expiresAt`, `acceptedById?`) in `schema.prisma` and `setupTestDb.js`.
  - Added `INVITE_ONLY` support in `server/src/config/env.js` and `.env.example`, `inviteRateLimiter` in `rateLimit.js`, and `inviteCode` validation + first-admin bootstrap + `invite_accepted` notification in `auth.controller.js`.
  - Implemented `server/src/routes/invites.routes.js` (`/api/invites/config`, `/api/invites/validate/:code`, `GET/POST /api/invites` with 10-invite quota) and seeded `FEELTOK-WELCOME-1` in `seed.js`.
  - Added invite code signup input in `AuthPage.jsx` & `AuthScreen.js`, built `InvitesPage.jsx` (`/invites`), and added "Invite a Friend" in mobile `ProfileScreen.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `createInviteSchema`.
  - `server/tests/invites.test.js`: admin bootstrap, `INVITE_ONLY=true` enforcement, email-targeted invites, invite reuse rejection, notifications, and 10-invite quota.
  - `apps/web/tests/components.test.jsx`: `InvitesPage` SSR render check.
- **Decisions:** Defaulted `INVITE_ONLY` to `true` in `.env.example`/non-test environments and `false` in `NODE_ENV=test` unless explicitly toggled so all 18 baseline tests continue passing while `INVITE_ONLY=true` is thoroughly tested.

---

## FT-HS-05: Story-Based Profiles & Creative Registration
- **What was done:**
  - Extended `Profile` in `schema.prisma` and `setupTestDb.js` with `story`, `relationshipRole`, and `heroEmotion`.
  - Added `RELATIONSHIP_ROLES` and `MAX_STORY_LENGTH` (500) to `@feeltok/shared`, updated `updateProfileSchema`, and added `stripHtml` sanitization in `users.controller.js`.
  - Upgraded `OnboardingPage.jsx` into a 3-step creative story wizard (Relationship Role + Hero Hi Six Emotion → My Story + Current Vibe → 3+ Feed Vibes) and updated `OnboardingScreen.js`, `ProfilePage.jsx`, `ProfileScreen.js`, and `seed.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `updateProfileSchema` story/role/heroEmotion validation.
  - `server/tests/auth_social.test.js`: `PATCH /api/users/me` story XSS sanitization & role/heroEmotion persistence.
  - `apps/web/tests/components.test.jsx`: `OnboardingPage` wizard SSR render check.
- **Decisions:** Kept the mandatory 3+ vibes interest step as Step 3 of the creative wizard so existing onboarding redirects and constraints remain intact.

---

## FT-HS-06: Group Creation & Real-Time Group Chat
- **What was done:**
  - Extended `Conversation` (`name`, `avatarUrl`, `createdById`) and `ConversationMember` (`role`: `owner`/`member`) in `schema.prisma` and `setupTestDb.js`.
  - Added `createGroupSchema`, `renameGroupSchema`, `addGroupMembersSchema` and client methods in `@feeltok/shared`.
  - Implemented group creation, rename, add/remove members, leave group (with automatic owner transfer), AES-256-GCM encrypted system join/leave/rename messages, and Socket.IO room broadcasts in `conversation.service.js`, `message.service.js`, `messages.routes.js`, and `sockets/index.js`.
  - Updated `ConversationList.jsx`, `ChatWindow.jsx`, `MessageBubble.jsx`, `MessagesPage.jsx`, `MessagesScreen.js`, `ChatScreen.js`, and `seed.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `createGroupSchema` & `addGroupMembersSchema`.
  - `server/tests/group_chat.test.js`: real-time 2-member + outsider Socket.IO broadcast, encrypted system messages at rest, owner-only rename/add, leave + ownership transfer, and blocked-user exclusion.
  - `apps/web/tests/components.test.jsx`: group `ChatWindow` & system `MessageBubble` render checks.
- **Decisions:** Encrypted system events (`type: 'system'`) with the same AES-256-GCM pipeline so zero plaintext message bodies are ever stored in the `messages` table.

---

## FT-HS-07: Push Notifications & Preferences
- **What was done:**
  - Added `DeviceToken` and `NotificationPreference` Prisma models in `schema.prisma` and `setupTestDb.js`.
  - Added `registerDeviceTokenSchema`, `updateNotificationPreferencesSchema`, and shared API client methods in `@feeltok/shared`.
  - Implemented Expo Push dispatch (`sendExpoPush`), preference & opt-out checks, offline chat push (`notifyOfflineMessage`), and daily happiness reminder job (`runDailyCheckinReminders` + `startDailyReminderJob`) in `notification.service.js`, `notifications.routes.js`, `chat.handlers.js`, and `server.js`.
  - Updated `NotificationsPage.jsx` and `NotificationsScreen.js` with push preference toggles and device registration.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: device token & preference schemas.
  - `server/tests/notifications_push.test.js`: device registration, Feel push, offline message push, daily reminder job, and `pushOptOut` enforcement.
  - `apps/web/tests/components.test.jsx`: `NotificationsPage` preferences render check.
- **Decisions:** Injected a testable push transport in `notification.service.js` so push triggers are verified deterministically offline during Vitest runs without leaking network calls.

---

## FT-HS-08: Curated Stories Feed Aligned with Hi Six
- **What was done:**
  - Added `Story` Prisma model (`title`, `body`, `emotion`, `coverUrl`, `status`, `publishedAt`, `authorId`) in `schema.prisma` and `setupTestDb.js`.
  - Added `createStorySchema`, `updateStorySchema`, and story API client helpers in `@feeltok/shared`.
  - Implemented `server/src/routes/stories.routes.js` (`GET /api/stories` with cursor pagination + emotion filter, `GET /api/stories/daily`, `GET /api/stories/:id`, admin CRUD + publish/unpublish + `AuditLog`), seeded 6 Hi Six stories in `seed.js`.
  - Built `apps/web/src/pages/StoriesPage.jsx` (`/stories`), added Curated Story publishing controls to `AdminPage.jsx`, and built `apps/mobile/src/screens/StoriesScreen.js`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `createStorySchema`.
  - `server/tests/stories.test.js`: admin RBAC, XSS stripping, draft visibility, publish/unpublish, emotion filter, `/api/stories/daily`, and `AuditLog` entries.
  - `apps/web/tests/components.test.jsx`: `StoriesPage` SSR render check.
- **Decisions:** Derived the daily featured story deterministically by UTC day index over published stories so it works reliably without extra cron state.

---

## FT-HS-09: Super Admin Panel & Enforcement
- **What was done:**
  - Added `super_admin` role in `USER_ROLES` and `User` suspension/ban fields (`status`, `suspendedUntil`, `banReason`) in `schema.prisma` and `setupTestDb.js`.
  - Enforced suspension/ban across `login`, `refresh`, `requireAuth` (`assertAccountActive`), and `socketAuth` (`sockets/socketAuth.js`).
  - Expanded `server/src/routes/admin.routes.js` with `/stats` (7-day DAU/signups & Hi Six emotions distribution), `/users`, `/users/:id` (Emotions Index + reports), `/users/:id/status` (suspend/unsuspend/ban + token revocation + `AuditLog`), `/activity` (date-filtered monitor), `/groups` & `/posts` moderation.
  - Upgraded `apps/web/src/pages/AdminPage.jsx` with tabbed Overview & Charts, Users, Activity Monitor, and Moderation & Stories views.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `adminUserStatusSchema`.
  - `server/tests/super_admin.test.js`: user search/detail, suspend enforcement on REST/login/Socket.IO, unsuspend, stats/charts, activity monitor, and post/group moderation + `AuditLog`.
  - `apps/web/tests/components.test.jsx`: `AdminPage` Super Admin tabs render check.
- **Decisions:** Verified `User.status` inside `requireAuth` and `socketAuth` directly from DB so an admin suspension/ban takes effect immediately without waiting for 15-minute JWT expiry.

---

## FT-HS-10: Platforms to Spread Smiles & Mobile Test Suite
- **What was done:**
  - Added `buildSmileShareLinks` in `packages/shared/src/constants.js` and `getShareCard` in `packages/shared/src/apiClient.js`.
  - Created `server/src/routes/share.routes.js` (`GET /api/share/:type/:id`) serving public `post` and `published` `story` cards and participant-only `feel` cards without leaking private data.
  - Built `apps/web/src/pages/ShareCardPage.jsx` (`/share/:type/:id`) with Copy Link, downloadable SVG Smile Card, and WhatsApp/X/LinkedIn sharing; linked from `PostCard.jsx` and `StoriesPage.jsx`; added native `Share.share` on `apps/mobile/src/screens/StoriesScreen.js`.
  - Added mobile unit/logic test suite (`apps/mobile/tests/mobile.test.js`) + `test:mobile` workspace script, and updated `README.md` + `docs/API_ENDPOINTS.md`.
- **Tests added:**
  - `packages/shared/tests/schemas.test.js`: `buildSmileShareLinks` URL formatting.
  - `server/tests/share.test.js`: public vs private/draft share card access control.
  - `apps/web/tests/components.test.jsx`: `ShareCardPage` render check.
  - `apps/mobile/tests/mobile.test.js`: `SecureStore` session persistence & mobile story onboarding/share logic.
- **Decisions:** Used dependency-free SVG Smile Card generation and standard Web Share / deep-link URLs to avoid bloated image-rendering packages.









