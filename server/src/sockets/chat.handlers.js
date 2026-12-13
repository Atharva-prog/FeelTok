import { RateLimiterMemory } from 'rate-limiter-flexible';
import {
  deliveredMessageSchema,
  readMessagesSchema,
  sendMessageSchema,
  typingSchema
} from '../validators/index.js';
import {
  assertMember,
  assertNotBlockedInConversation,
  getOtherMemberIds
} from '../services/conversation.service.js';
import {
  createEncryptedMessage,
  markConversationRead,
  markMessageDelivered
} from '../services/message.service.js';
import { notifyOfflineMessage } from '../services/notification.service.js';

// Section 7.2: 20 messages per 10 seconds per user
const messageLimiter = new RateLimiterMemory({
  points: 20,
  duration: 10
});

export function registerChatHandlers(io, socket) {
  const userId = socket.data.userId;

  socket.on('join', async (payload, ack) => {
    try {
      const conversationId = payload?.conversationId;
      if (!conversationId || typeof conversationId !== 'string') {
        ack?.({ ok: false, error: 'INVALID_CONVERSATION' });
        return;
      }
      await assertMember(userId, conversationId);
      await assertNotBlockedInConversation(userId, conversationId);
      await socket.join(`conv:${conversationId}`);
      ack?.({ ok: true, conversationId });
    } catch (err) {
      ack?.({ ok: false, error: err?.code || 'JOIN_FAILED' });
    }
  });

  socket.on('message:send', async (payload, ack) => {
    try {
      const data = sendMessageSchema.parse(payload);
      await assertMember(userId, data.conversationId);
      await assertNotBlockedInConversation(userId, data.conversationId);
      await messageLimiter.consume(userId);

      const msg = await createEncryptedMessage(userId, data);

      // Ensure sender is in room and broadcast decrypted message to members in room
      await socket.join(`conv:${data.conversationId}`);
      io.to(`conv:${data.conversationId}`).emit('message:new', msg);

      // Also notify recipients via their personal user room for unread badge updates
      const recipientIds = await getOtherMemberIds(userId, data.conversationId);
      for (const recipientId of recipientIds) {
        io.to(`user:${recipientId}`).emit('conversation:updated', {
          conversationId: data.conversationId,
          lastMessage: msg
        });
      }

      await notifyOfflineMessage({
        conversationId: data.conversationId,
        senderId: userId,
        recipientIds
      });

      ack?.({ ok: true, id: msg.id, message: msg });
    } catch (err) {
      const code =
        err?.remainingPoints === 0
          ? 'RATE_LIMITED'
          : err?.code || 'SEND_FAILED';
      ack?.({ ok: false, error: code });
    }
  });

  socket.on('message:delivered', async (payload, ack) => {
    try {
      const data = deliveredMessageSchema.parse(payload);
      const updated = await markMessageDelivered(userId, data.messageId);
      io.to(`conv:${updated.conversationId}`).emit('message:status', {
        messageId: updated.id,
        conversationId: updated.conversationId,
        deliveredAt: updated.deliveredAt
      });
      ack?.({ ok: true });
    } catch {
      ack?.({ ok: false, error: 'DELIVERED_FAILED' });
    }
  });

  socket.on('message:read', async (payload, ack) => {
    try {
      const data = readMessagesSchema.parse(payload);
      await markConversationRead(userId, data.conversationId, data.upToMessageId);
      io.to(`conv:${data.conversationId}`).emit('message:read', {
        conversationId: data.conversationId,
        userId,
        upToMessageId: data.upToMessageId
      });
      ack?.({ ok: true });
    } catch {
      ack?.({ ok: false, error: 'READ_FAILED' });
    }
  });

  socket.on('typing:start', async (payload) => {
    try {
      const data = typingSchema.parse(payload);
      await assertMember(userId, data.conversationId);
      socket.to(`conv:${data.conversationId}`).emit('typing:start', {
        conversationId: data.conversationId,
        userId
      });
    } catch {
      // Ignore unauthorized typing events
    }
  });

  socket.on('typing:stop', async (payload) => {
    try {
      const data = typingSchema.parse(payload);
      await assertMember(userId, data.conversationId);
      socket.to(`conv:${data.conversationId}`).emit('typing:stop', {
        conversationId: data.conversationId,
        userId
      });
    } catch {
      // Ignore unauthorized typing events
    }
  });
}
