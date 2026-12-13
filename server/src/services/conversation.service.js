import { prisma } from '../config/db.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';
import { decrypt } from './crypto.service.js';
import { createHttpError } from '../utils/sanitize.js';

export async function assertMember(userId, conversationId) {
  const member = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId, userId }
    }
  });
  if (!member) {
    throw createHttpError(403, 'Not a member of this conversation', 'NOT_A_MEMBER');
  }
  return member;
}

export async function getOtherMemberIds(userId, conversationId) {
  const members = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true }
  });
  return members.map((m) => m.userId).filter((id) => id !== userId);
}

export async function assertNotBlockedInConversation(userId, conversationId) {
  const otherIds = await getOtherMemberIds(userId, conversationId);
  for (const otherId of otherIds) {
    if (await isBlockedBetween(userId, otherId)) {
      throw createHttpError(403, 'Messaging blocked between users', 'USER_BLOCKED');
    }
  }
}

export async function findOrCreateDirectConversation(userId, recipientId) {
  if (userId === recipientId) {
    throw createHttpError(400, 'Cannot start a conversation with yourself', 'INVALID_RECIPIENT');
  }

  const recipient = await prisma.user.findUnique({
    where: { id: recipientId },
    select: { id: true }
  });
  if (!recipient) {
    throw createHttpError(404, 'Recipient user not found', 'USER_NOT_FOUND');
  }

  if (await isBlockedBetween(userId, recipientId)) {
    throw createHttpError(403, 'Cannot message a blocked user', 'USER_BLOCKED');
  }

  // Find existing direct conversation containing both users
  const existing = await prisma.conversation.findFirst({
    where: {
      type: 'direct',
      AND: [
        { members: { some: { userId } } },
        { members: { some: { userId: recipientId } } }
      ]
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              profile: {
                select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
              }
            }
          }
        }
      }
    }
  });

  if (existing) {
    return existing;
  }

  return prisma.conversation.create({
    data: {
      type: 'direct',
      members: {
        create: [{ userId }, { userId: recipientId }]
      }
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              profile: {
                select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
              }
            }
          }
        }
      }
    }
  });
}

export async function listConversationsForUser(userId) {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  profile: {
                    select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
                  }
                }
              }
            }
          },
          messages: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 1
          }
        }
      }
    }
  });

  const results = [];
  for (const membership of memberships) {
    const conv = membership.conversation;
    const otherMembers = conv.members.filter((m) => m.userId !== userId);
    let blocked = false;
    for (const om of otherMembers) {
      if (await isBlockedBetween(userId, om.userId)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const lastMsg = conv.messages[0] || null;
    let lastMessage = null;
    if (lastMsg) {
      let body = '';
      try {
        body = decrypt({ ct: lastMsg.ciphertext, iv: lastMsg.iv, tag: lastMsg.authTag });
      } catch {
        body = '[Encrypted message]';
      }
      lastMessage = {
        id: lastMsg.id,
        senderId: lastMsg.senderId,
        body,
        createdAt: lastMsg.createdAt,
        deliveredAt: lastMsg.deliveredAt
      };
    }

    // Calculate unread count relative to lastReadMessageId
    let unreadCount = 0;
    if (membership.lastReadMessageId) {
      const readMsg = await prisma.message.findUnique({
        where: { id: membership.lastReadMessageId },
        select: { createdAt: true }
      });
      if (readMsg) {
        unreadCount = await prisma.message.count({
          where: {
            conversationId: conv.id,
            senderId: { not: userId },
            createdAt: { gt: readMsg.createdAt },
            deletedAt: null
          }
        });
      }
    } else {
      unreadCount = await prisma.message.count({
        where: {
          conversationId: conv.id,
          senderId: { not: userId },
          deletedAt: null
        }
      });
    }

    results.push({
      id: conv.id,
      type: conv.type,
      createdAt: conv.createdAt,
      participants: otherMembers.map((m) => ({
        id: m.user.id,
        handle: m.user.profile?.handle || 'user',
        displayName: m.user.profile?.displayName || 'FeelTok User',
        avatarUrl: m.user.profile?.avatarUrl || '',
        currentVibe: m.user.profile?.currentVibe || 'calm',
        lastReadMessageId: m.lastReadMessageId
      })),
      myLastReadMessageId: membership.lastReadMessageId,
      lastMessage,
      unreadCount
    });
  }

  results.sort((a, b) => {
    const tA = new Date(a.lastMessage?.createdAt || a.createdAt).getTime();
    const tB = new Date(b.lastMessage?.createdAt || b.createdAt).getTime();
    return tB - tA;
  });

  return results;
}
