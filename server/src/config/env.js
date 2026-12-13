import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: new URL('../../../.env', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://feeltok:feeltok_dev_password@localhost:5432/feeltok?schema=public'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-only-access-secret-replace-in-production-32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-only-refresh-secret-replace-in-production-32chars'),
  MESSAGE_ENC_KEY: z
    .string()
    .default('MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=')
    .refine((val) => {
      try {
        return Buffer.from(val, 'base64').length === 32;
      } catch {
        return false;
      }
    }, 'MESSAGE_ENC_KEY must be a base64-encoded 32-byte key'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173,http://localhost:8000,http://localhost:8081'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z.string().optional().default('http://localhost:4000/api/auth/google/callback'),
  CLOUDINARY_URL: z.string().optional().default(''),
  REDIS_URL: z.string().optional().default(''),
  INVITE_ONLY: z.string().optional()
});

export function loadEnv(overrides = {}) {
  const merged = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(merged);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();

export function getAllowedOrigins() {
  return env.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function isInviteOnly() {
  const raw = process.env.INVITE_ONLY;
  if (raw !== undefined) {
    return raw === 'true' || raw === '1';
  }
  return process.env.NODE_ENV !== 'test';
}
