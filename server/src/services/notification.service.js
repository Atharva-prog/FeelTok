import { prisma } from '../config/db.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';

let ioInstance = null;

export function setNotificationIo(io) {
  ioInstance = io;
}

export async function createNotification({ userId, type, actorId, postId = null }) {
  if (!userId || !actorId || userId === actorId) {
    return null;
  }
  if (await isBlockedBetween(userId, actorId)) {
    return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      actorId,
      postId
    },
    include: {
      actor: {
        select: {
          id: true,
          profile: {
            select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
          }
        }
      },
      post: {
        select: { id: true, caption: true, vibe: true }
      }
    }
  });

  if (ioInstance) {
    ioInstance.to(`user:${userId}`).emit('notification:new', {
      id: notification.id,
      type: notification.type,
      actorId: notification.actorId,
      postId: notification.postId,
      createdAt: notification.createdAt,
      actor: notification.actor
    });
  }

  return notification;
}
