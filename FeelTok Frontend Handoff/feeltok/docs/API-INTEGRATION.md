# Backend integration notes (Aligned with FeelTok Server)

Backend runtime: Node.js 20+ (Express + Socket.IO). Database: PostgreSQL via Prisma ORM.

## Confirmed Integration & Name Mapping

The frontend handoff files in `FeelTok Frontend Handoff/feeltok` have been aligned to match `@feeltok/shared` and `server/prisma/schema.prisma`:

- **Profile fields**: `{ userId, handle, displayName, bio, avatarUrl, currentVibe }` (previously `{ name, handle, bio, vibe, photo }`).
- **Post fields**: `{ id, authorId, author: { id, handle, displayName, avatarUrl, currentVibe }, caption, mediaUrl, vibe, visibility, myReaction, reactionCounts, totalReactions, commentCount, createdAt }`.
- **Visibility values**: `'public' | 'followers' | 'private'` (previously `'Everyone' | 'Followers' | 'Only me'`).
- **Vibe IDs**: `'calm' | 'energetic' | 'happy' | 'cozy' | 'inspired' | 'focused' | 'melancholy' | 'hype' | 'grateful' | 'nostalgic' | 'chill' | 'anxious'`.
- **Reaction types**: `'heart' | 'sparkle' | 'fire' | 'hug' | 'mindblown'`.
- **Comment fields**: `{ id, postId, authorId, body, createdAt, author }`.
- **Report fields**: `{ id, targetType, targetId, reason, status, reporter, createdAt }`.

## Confirmed Endpoints (`js/services/http-client.js`)

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh` (with `X-CSRF-Token: feeltok-refresh` header), `POST /api/auth/logout`, `GET /api/auth/google`
- Users & Interests: `GET/PATCH /api/users/me`, `PUT /api/users/me/interests`, `GET /api/users/:handle`
- Posts & Uploads: `POST /api/uploads/sign`, `POST /api/posts`, `GET/PATCH/DELETE /api/posts/:id`
- Feed & Search: `GET /api/feed?filter=following&vibe=calm&cursor=`, `GET /api/search?q=&type=people|hashtags|vibes`
- Engagement: `PUT/DELETE /api/posts/:id/reaction`, `POST /api/posts/:id/comments`
- Follows: `POST/DELETE /api/follows/:userId`, `GET /api/users/:id/followers`, `GET /api/users/:id/following`
- Messaging: `GET/POST /api/conversations`, `GET /api/conversations/:id/messages`
- Notifications: `GET /api/notifications`, `POST /api/notifications/read`
- Safety & Admin: `GET/POST/DELETE /api/blocks/:userId`, `POST /api/reports`, `GET /api/admin/stats`, `GET/PATCH /api/admin/reports`
