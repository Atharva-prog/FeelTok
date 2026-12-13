import crypto from 'node:crypto';
import { prisma } from '../config/db.js';
import { decrypt, encrypt } from './crypto.service.js';
import { assertMember, assertNotBlockedInConversation } from './conversation.service.js';
import { createHttpError } from '../utils/sanitize.js';

function formatDecryptedMessage(row) {
  const body = decrypt({
    ct: row.ciphertext,
    iv: row.iv,
    tag: row.authTag
  });

  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    sender: row.sender?.profile
      ? {
          id: row.sender.id,
          handle: row.sender.profile.handle,
          displayName: row.sender.profile.displayName,
          avatarUrl: row.sender.profile.avatarUrl
        }
      : null,
    body,
    clientMessageId: row.clientMessageId,
    type: row.type,
    createdAt: row.createdAt,
    deliveredAt: row.deliveredAt
  };
}

export async function createEncryptedMessage(
  senderId,
  { conversationId, clientMessageId, body, type = 'text' }
) {
  await assertMember(senderId, conversationId);
  await assertNotBlockedInConversation(senderId, conversationId);

  // Idempotency via unique (senderId, clientMessageId)
  const existing = await prisma.message.findUnique({
    where: {
      senderId_clientMessageId: { senderId, clientMessageId }
    },
    include: {
      sender: {
        select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
      }
    }
  });
  if (existing) {
    return formatDecryptedMessage(existing);
  }

  const encrypted = encrypt(body);

  const created = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      ciphertext: encrypted.ct,
      iv: encrypted.iv,
      authTag: encrypted.tag,
      keyId: encrypted.keyId,
      clientMessageId,
      type
    },
    include: {
      sender: {
        select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
      }
    }
  });

  return formatDecryptedMessage(created);
}

export async function createSystemMessage(conversationId, actorId, body) {
  const clientMessageId = `sys-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const encrypted = encrypt(body);
  const created = await prisma.message.create({
    data: {
      conversationId,
      senderId: actorId,
      ciphertext: encrypted.ct,
      iv: encrypted.iv,
      authTag: encrypted.tag,
      keyId: encrypted.keyId,
      clientMessageId,
      type: 'system'
    },
    include: {
      sender: {
        select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
      }
    }
  });
  return formatDecryptedMessage(created);
}

export async function getMessagesForConversation(userId, conversationId, { cursor, limit = 30 } = {}) {
  await assertMember(userId, conversationId);
  await assertNotBlockedInConversation(userId, conversationId);

  const take = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const queryArgs = {
    where: {
      conversationId,
      deletedAt: null
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: take + 1,
    include: {
      sender: {
        select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
      }
    }
  };

  if (cursor) {
    queryArgs.cursor = { id: cursor };
    queryArgs.skip = 1;
  }

  const rows = await prisma.message.findMany(queryArgs);
  const hasMore = rows.length > take;
  const pageRows = hasMore ? rows.slice(0, take) : rows;
  const nextCursor = hasMore ? pageRows[pageRows.length - 1].id : null;

  const items = pageRows.map(formatDecryptedMessage).reverse();

  return {
    items,
    nextCursor,
    hasMore
  };
}

export async function markMessageDelivered(userId, messageId) {
  const msg = await prisma.message.findUnique({
    where: { id: messageId }
  });
  if (!msg) {
    throw createHttpError(404, 'Message not found', 'NOT_FOUND');
  }
  await assertMember(userId, msg.conversationId);
  if (msg.senderId === userId) {
    return msg;
  }
  if (msg.deliveredAt) {
    return msg;
  }
  return prisma.message.update({
    where: { id: messageId },
    data: { deliveredAt: new Date() }
  });
}

export async function markConversationRead(userId, conversationId, upToMessageId) {
  await assertMember(userId, conversationId);

  const msg = await prisma.message.findFirst({
    where: { id: upToMessageId, conversationId }
  });
  if (!msg) {
    throw createHttpError(404, 'Message not found in conversation', 'NOT_FOUND');
  }

  return prisma.conversationMember.update({
    where: {
      conversationId_userId: { conversationId, userId }
    },
    data: {
      lastReadMessageId: upToMessageId
    }
  });
}
