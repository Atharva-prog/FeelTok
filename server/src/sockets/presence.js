import { prisma } from '../config/db.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';

// Map<userId, Set<socketId>>
const userSockets = new Map();

export function isUserOnline(userId) {
  const set = userSockets.get(userId);
  return Boolean(set && set.size > 0);
}

export function getOnlineUserIds() {
  return [...userSockets.keys()];
}

async function getPresenceAudience(userId) {
  const [followers, memberships, blockedIds] = await Promise.all([
    prisma.follow.findMany({
      where: { followeeId: userId },
      select: { followerId: true }
    }),
    prisma.conversationMember.findMany({
      where: { userId },
      select: {
        conversation: {
          select: {
            members: { select: { userId: true } }
          }
        }
      }
    }),
    getBlockedUserIds(userId)
  ]);

  const blockedSet = new Set(blockedIds);
  const audience = new Set();

  for (const f of followers) {
    if (!blockedSet.has(f.followerId) && f.followerId !== userId) {
      audience.add(f.followerId);
    }
  }
  for (const m of memberships) {
    for (const cm of m.conversation.members) {
      if (!blockedSet.has(cm.userId) && cm.userId !== userId) {
        audience.add(cm.userId);
      }
    }
  }

  return [...audience];
}

export async function registerPresence(io, socket) {
  const userId = socket.data.userId;
  let sockets = userSockets.get(userId);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    userSockets.set(userId, sockets);
  }
  sockets.add(socket.id);

  if (wasOffline) {
    try {
      const audience = await getPresenceAudience(userId);
      for (const peerId of audience) {
        io.to(`user:${peerId}`).emit('presence:update', { userId, online: true });
      }
    } catch {
      // Presence broadcast failure should never break socket connection
    }
  }

  socket.on('disconnect', async () => {
    const set = userSockets.get(userId);
    if (!set) return;
    set.delete(socket.id);
    if (set.size === 0) {
      userSockets.delete(userId);
      try {
        const audience = await getPresenceAudience(userId);
        for (const peerId of audience) {
          io.to(`user:${peerId}`).emit('presence:update', { userId, online: false });
        }
      } catch {
        // Ignore disconnect cleanup error
      }
    }
  });
}
