import { PGlite } from '@electric-sql/pglite';
import { PrismaPGlite } from 'pglite-prisma-adapter';
import { PrismaClient } from '@prisma/client';
import { setPrismaForTest } from '../src/config/db.js';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT,
  "role" TEXT NOT NULL DEFAULT 'user',
  "status" TEXT NOT NULL DEFAULT 'active',
  "suspended_until" TIMESTAMP(3),
  "ban_reason" TEXT,
  "google_id" TEXT UNIQUE,
  "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "profiles" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "handle" TEXT NOT NULL UNIQUE,
  "display_name" TEXT NOT NULL,
  "bio" TEXT NOT NULL DEFAULT '',
  "avatar_url" TEXT NOT NULL DEFAULT '',
  "current_vibe" TEXT NOT NULL DEFAULT 'calm',
  "story" TEXT NOT NULL DEFAULT '',
  "relationship_role" TEXT NOT NULL DEFAULT '',
  "hero_emotion" TEXT
);

CREATE TABLE IF NOT EXISTS "user_interests" (
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "vibe" TEXT NOT NULL,
  PRIMARY KEY ("user_id", "vibe")
);

CREATE TABLE IF NOT EXISTS "refresh_tokens" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token_hash" TEXT NOT NULL UNIQUE,
  "family_id" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "replaced_by" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "posts" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "author_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "caption" TEXT NOT NULL,
  "media_url" TEXT,
  "vibe" TEXT NOT NULL,
  "emotion" TEXT,
  "visibility" TEXT NOT NULL DEFAULT 'public',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3)
);

CREATE TABLE IF NOT EXISTS "reactions" (
  "post_id" TEXT NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("post_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "comments" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "post_id" TEXT NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "author_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "follows" (
  "follower_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "followee_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("follower_id", "followee_id")
);

CREATE TABLE IF NOT EXISTS "blocks" (
  "blocker_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "blocked_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("blocker_id", "blocked_id")
);

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "type" TEXT NOT NULL DEFAULT 'direct',
  "name" TEXT,
  "avatar_url" TEXT,
  "created_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "conversation_members" (
  "conversation_id" TEXT NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL DEFAULT 'member',
  "last_read_message_id" TEXT,
  PRIMARY KEY ("conversation_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "messages" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conversation_id" TEXT NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "sender_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "ciphertext" TEXT NOT NULL,
  "iv" TEXT NOT NULL,
  "auth_tag" TEXT NOT NULL,
  "key_id" TEXT NOT NULL DEFAULT 'v1',
  "client_message_id" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'text',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "delivered_at" TIMESTAMP(3),
  "deleted_at" TIMESTAMP(3),
  UNIQUE ("sender_id", "client_message_id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "post_id" TEXT REFERENCES "posts"("id") ON DELETE CASCADE,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "reports" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "reporter_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "target_type" TEXT NOT NULL,
  "target_id" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "actor_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
  "action" TEXT NOT NULL,
  "meta" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "emotion_activities" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sender_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "recipient_id" TEXT REFERENCES "users"("id") ON DELETE CASCADE,
  "conversation_id" TEXT REFERENCES "conversations"("id") ON DELETE CASCADE,
  "emotion" TEXT NOT NULL,
  "message" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "daily_checkins" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "date" TEXT NOT NULL,
  "emotion" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("user_id", "date")
);

CREATE TABLE IF NOT EXISTS "invites" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "inviter_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "email" TEXT,
  "phone" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "expires_at" TIMESTAMP(3) NOT NULL,
  "accepted_by_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
  "accepted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "device_tokens" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token" TEXT NOT NULL UNIQUE,
  "platform" TEXT NOT NULL DEFAULT 'android',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "notification_preferences" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "feels_enabled" BOOLEAN NOT NULL DEFAULT true,
  "messages_enabled" BOOLEAN NOT NULL DEFAULT true,
  "invites_enabled" BOOLEAN NOT NULL DEFAULT true,
  "daily_reminder_enabled" BOOLEAN NOT NULL DEFAULT true,
  "reminder_hour" INTEGER NOT NULL DEFAULT 20,
  "push_opt_out" BOOLEAN NOT NULL DEFAULT false,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "stories" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "emotion" TEXT NOT NULL,
  "cover_url" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "published_at" TIMESTAMP(3),
  "author_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

export async function startTestDatabase() {
  process.env.NODE_ENV = 'test';
  process.env.INVITE_ONLY = 'false';
  const db = new PGlite();
  await db.exec(SCHEMA_SQL);

  const rawAdapter = new PrismaPGlite(db);
  const adapter = {
    provider: rawAdapter.provider,
    adapterName: rawAdapter.adapterName,
    async connect() {
      const conn = await rawAdapter.connect();
      const origGetInfo = conn.getConnectionInfo?.bind(conn);
      conn.getConnectionInfo = () => ({
        ...(origGetInfo ? origGetInfo() : {}),
        supportsRelationJoins: false
      });
      return conn;
    }
  };
  const prisma = new PrismaClient({ adapter });
  await prisma.$connect();
  setPrismaForTest(prisma);

  return {
    prisma,
    async reset() {
      await db.exec(`
        TRUNCATE TABLE
          "stories", "notification_preferences", "device_tokens", "invites", "daily_checkins", "emotion_activities", "audit_logs", "reports", "notifications", "messages",
          "conversation_members", "conversations", "blocks", "follows",
          "comments", "reactions", "posts", "refresh_tokens",
          "user_interests", "profiles", "users"
        CASCADE;
      `);
    },
    async close() {
      await prisma.$disconnect();
      await db.close();
    }
  };
}
