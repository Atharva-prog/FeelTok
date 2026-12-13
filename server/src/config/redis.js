import Redis from 'ioredis';
import { env } from './env.js';

let redisClient = null;

export function getRedis() {
  if (!env.REDIS_URL || env.NODE_ENV === 'test') {
    return null;
  }
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null
    });
    redisClient.on('error', () => {
      // Graceful fallback when Redis is unavailable locally
    });
  }
  return redisClient;
}

export async function closeRedis() {
  if (redisClient) {
    await redisClient.quit().catch(() => {});
    redisClient = null;
  }
}
