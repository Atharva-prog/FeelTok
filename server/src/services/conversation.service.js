import { prisma } from '../config/db.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';
import { decrypt } from './crypto.service.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';

const MEMBER_USER_SELECT = {
  id: true,
  profile: {
    select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
  }
};

export function formatConversationSummary(conv, userId, { lastMessage = null, unreadCount = 0 } = {}) {
  const myMembership = conv.members.find((m) => m.userId === userId);
  const otherMembers = conv.members.filter((m) => m.userId !== userId);
  return {
    id: conv.id,
    type: conv.type,
    name: conv.name || null,
    avatarUrl: conv.avatarUrl || '',
    createdById: conv.createdById || null,
    createdAt: conv.createdAt,
    myRole: myMembership?.role || 'member',
    participants: otherMembers.map((m) => ({
      id: m.user.id,
      handle: m.user.profile?.handle || 'user',
      displayName: m.user.profile?.displayName || 'FeelTok User',
      avatarUrl: m.user.profile?.avatarUrl || '',
      currentVibe: m.user.profile?.currentVibe || 'calm',
      role: m.role,
      lastReadMessageId: m.lastReadMessageId
    })),
    members: conv.members.map((m) => ({
      id: m.user.id,
      handle: m.user.profile?.handle || 'user',
      displayName: m.user.profile?.displayName || 'FeelTok User',
      avatarUrl: m.user.profile?.avatarUrl || '',
      currentVibe: m.user.profile?.currentVibe || 'calm',
      role: m.role,
      lastReadMessageId: m.lastReadMessageId
    })),
    myLastReadMessageId: myMembership?.lastReadMessageId || null,
    lastMessage,
    unreadCount
  };
}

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

    results.push(
      formatConversationSummary(conv, userId, { lastMessage, unreadCount })
    );
  }

  results.sort((a, b) => {
    const tA = new Date(a.lastMessage?.createdAt || a.createdAt).getTime();
    const tB = new Date(b.lastMessage?.createdAt || b.createdAt).getTime();
    return tB - tA;
  });

  return results;
}

export async function createGroupConversation(ownerId, { name, memberIds, avatarUrl }) {
  const cleanName = stripHtml(name);
  if (!cleanName) {
    throw createHttpError(400, 'Group name cannot be empty', 'VALIDATION_ERROR');
  }

  const uniqueMemberIds = [...new Set(memberIds.filter((id) => id && id !== ownerId))];
  if (uniqueMemberIds.length === 0) {
    throw createHttpError(400, 'Select at least one other member', 'VALIDATION_ERROR');
  }

  const users = await prisma.user.findMany({
    where: { id: { in: uniqueMemberIds } },
    select: { id: true }
  });
  if (users.length !== uniqueMemberIds.length) {
    throw createHttpError(404, 'One or more selected users were not found', 'USER_NOT_FOUND');
  }

  for (const uid of uniqueMemberIds) {
    if (await isBlockedBetween(ownerId, uid)) {
      throw createHttpError(403, 'Cannot add a blocked user to a group', 'USER_BLOCKED');
    }
  }

  return prisma.conversation.create({
    data: {
      type: 'group',
      name: cleanName,
      avatarUrl: avatarUrl || null,
      createdById: ownerId,
      members: {
        create: [
          { userId: ownerId, role: 'owner' },
          ...uniqueMemberIds.map((uid) => ({ userId: uid, role: 'member' }))
        ]
      }
    },
    include: {
      members: {
        include: {
          user: { select: MEMBER_USER_SELECT }
        }
      }
    }
  });
}

async function assertGroupOwner(userId, conversationId) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, type: true }
  });
  if (!conv || conv.type !== 'group') {
    throw createHttpError(404, 'Group conversation not found', 'NOT_FOUND');
  }
  const membership = await assertMember(userId, conversationId);
  if (membership.role !== 'owner') {
    throw createHttpError(403, 'Only group owners can perform this action', 'FORBIDDEN');
  }
  return conv;
}

export async function renameGroupConversation(userId, conversationId, name) {
  await assertGroupOwner(userId, conversationId);
  const cleanName = stripHtml(name);
  if (!cleanName) {
    throw createHttpError(400, 'Group name cannot be empty', 'VALIDATION_ERROR');
  }
  return prisma.conversation.update({
    where: { id: conversationId },
    data: { name: cleanName },
    include: { members: { include: { user: { select: MEMBER_USER_SELECT } } } }
  });
}

export async function addGroupMembers(ownerId, conversationId, memberIds) {
  await assertGroupOwner(ownerId, conversationId);
  const existing = await prisma.conversationMember.findMany({
    where: { conversationId },
    select: { userId: true }
  });
  const existingSet = new Set(existing.map((m) => m.userId));
  const toAdd = [...new Set(memberIds.filter((id) => id && !existingSet.has(id)))];
  if (toAdd.length === 0) {
    throw createHttpError(400, 'No new members to add', 'VALIDATION_ERROR');
  }

  for (const newId of toAdd) {
    const user = await prisma.user.findUnique({ where: { id: newId }, select: { id: true } });
    if (!user) throw createHttpError(404, 'User not found', 'USER_NOT_FOUND');
    for (const memberId of existingSet) {
      if (await isBlockedBetween(newId, memberId)) {
        throw createHttpError(403, 'Cannot add blocked user to group', 'USER_BLOCKED');
      }
    }
  }

  await prisma.conversationMember.createMany({
    data: toAdd.map((userId) => ({ conversationId, userId, role: 'member' }))
  });

  const updated = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { include: { user: { select: MEMBER_USER_SELECT } } } }
  });
  return { conversation: updated, addedUserIds: toAdd };
}

export async function removeGroupMember(ownerId, conversationId, targetUserId) {
  await assertGroupOwner(ownerId, conversationId);
  if (ownerId === targetUserId) {
    throw createHttpError(400, 'Use leave group instead of removing yourself', 'INVALID_ACTION');
  }
  await assertMember(targetUserId, conversationId);
  await prisma.conversationMember.delete({
    where: { conversationId_userId: { conversationId, userId: targetUserId } }
  });
  return prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { include: { user: { select: MEMBER_USER_SELECT } } } }
  });
}

export async function leaveGroupConversation(userId, conversationId) {
  const conv = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: true }
  });
  if (!conv || conv.type !== 'group') {
    throw createHttpError(404, 'Group conversation not found', 'NOT_FOUND');
  }
  const me = await assertMember(userId, conversationId);
  await prisma.conversationMember.delete({
    where: { conversationId_userId: { conversationId, userId } }
  });

  const remaining = conv.members.filter((m) => m.userId !== userId);
  if (me.role === 'owner' && remaining.length > 0 && !remaining.some((m) => m.role === 'owner')) {
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: remaining[0].userId } },
      data: { role: 'owner' }
    });
  }
  return { left: true, remainingUserIds: remaining.map((m) => m.userId) };
}
