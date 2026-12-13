import { prisma } from '../config/db.js';
import { createHttpError } from '../utils/sanitize.js';

/**
 * Returns all user IDs that cannot interact with `userId` (blocked by or blocking `userId`).
 */
export async function getBlockedUserIds(userId) {
  if (!userId) return [];
  const rows = await prisma.block.findMany({
    where: {
      OR: [{ blockerId: userId }, { blockedId: userId }]
    },
    select: {
      blockerId: true,
      blockedId: true
    }
  });

  const ids = new Set();
  for (const row of rows) {
    if (row.blockerId !== userId) ids.add(row.blockerId);
    if (row.blockedId !== userId) ids.add(row.blockedId);
  }
  return [...ids];
}

export async function isBlockedBetween(userA, userB) {
  if (!userA || !userB || userA === userB) return false;
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA }
      ]
    },
    select: { blockerId: true }
  });
  return Boolean(block);
}

/**
 * Middleware that stops interaction between blocked users when a target userId
 * is present in params (`userId` / `id`) or body (`recipientId`).
 */
export function blockCheck(paramKey = 'userId') {
  return async (req, _res, next) => {
    try {
      const actorId = req.user?.id;
      const targetId = req.params?.[paramKey] || req.body?.[paramKey];
      if (!actorId || !targetId) return next();

      if (await isBlockedBetween(actorId, targetId)) {
        return next(createHttpError(403, 'Action not allowed due to block settings', 'USER_BLOCKED'));
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
