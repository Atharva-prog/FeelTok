import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { blockCheck } from '../middleware/blockCheck.js';
import { validate } from '../middleware/validate.js';
import {
  addGroupMembersSchema,
  createConversationSchema,
  createGroupSchema,
  renameGroupSchema
} from '../validators/index.js';
import {
  addGroupMembers,
  createGroupConversation,
  findOrCreateDirectConversation,
  formatConversationSummary,
  leaveGroupConversation,
  listConversationsForUser,
  removeGroupMember,
  renameGroupConversation
} from '../services/conversation.service.js';
import { createSystemMessage, getMessagesForConversation } from '../services/message.service.js';
import { getIo } from '../sockets/index.js';

const router = Router();

async function emitSystemEvent(conversationId, actorId, text, memberUserIds = []) {
  const sysMsg = await createSystemMessage(conversationId, actorId, text);
  const io = getIo();
  if (io) {
    io.to(`conv:${conversationId}`).emit('message:new', sysMsg);
    for (const uid of memberUserIds) {
      io.in(`user:${uid}`).socketsJoin(`conv:${conversationId}`);
      io.to(`user:${uid}`).emit('conversation:updated', { conversationId, lastMessage: sysMsg });
    }
  }
  return sysMsg;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const items = await listConversationsForUser(req.user.id);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/',
  requireAuth,
  validate(createConversationSchema),
  blockCheck('recipientId'),
  async (req, res, next) => {
    try {
      const conv = await findOrCreateDirectConversation(req.user.id, req.body.recipientId);
      return res.status(201).json({
        conversation: formatConversationSummary(conv, req.user.id)
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/groups', requireAuth, validate(createGroupSchema), async (req, res, next) => {
  try {
    const conv = await createGroupConversation(req.user.id, req.body);
    const actor = await prisma.profile.findUnique({
      where: { userId: req.user.id },
      select: { handle: true }
    });
    const memberIds = conv.members.map((m) => m.userId);
    await emitSystemEvent(
      conv.id,
      req.user.id,
      `@${actor?.handle || 'user'} created group "${conv.name}"`,
      memberIds
    );
    return res.status(201).json({
      conversation: formatConversationSummary(conv, req.user.id)
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAuth, validate(renameGroupSchema), async (req, res, next) => {
  try {
    const conv = await renameGroupConversation(req.user.id, req.params.id, req.body.name);
    await emitSystemEvent(
      conv.id,
      req.user.id,
      `Group renamed to "${conv.name}"`,
      conv.members.map((m) => m.userId)
    );
    return res.json({ conversation: formatConversationSummary(conv, req.user.id) });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/members', requireAuth, validate(addGroupMembersSchema), async (req, res, next) => {
  try {
    const { conversation, addedUserIds } = await addGroupMembers(
      req.user.id,
      req.params.id,
      req.body.memberIds
    );
    const addedProfiles = await prisma.profile.findMany({
      where: { userId: { in: addedUserIds } },
      select: { handle: true }
    });
    const handles = addedProfiles.map((p) => `@${p.handle}`).join(', ');
    await emitSystemEvent(
      conversation.id,
      req.user.id,
      `${handles || 'New member'} joined the group`,
      conversation.members.map((m) => m.userId)
    );
    return res.status(201).json({ conversation: formatConversationSummary(conversation, req.user.id) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id/members/:userId', requireAuth, async (req, res, next) => {
  try {
    const targetProfile = await prisma.profile.findUnique({
      where: { userId: req.params.userId },
      select: { handle: true }
    });
    const conv = await removeGroupMember(req.user.id, req.params.id, req.params.userId);
    await emitSystemEvent(
      conv.id,
      req.user.id,
      `@${targetProfile?.handle || 'member'} was removed from the group`,
      conv.members.map((m) => m.userId)
    );
    return res.json({ conversation: formatConversationSummary(conv, req.user.id) });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/leave', requireAuth, async (req, res, next) => {
  try {
    const actor = await prisma.profile.findUnique({
      where: { userId: req.user.id },
      select: { handle: true }
    });
    const result = await leaveGroupConversation(req.user.id, req.params.id);
    if (result.remainingUserIds.length > 0) {
      // System message attributed to first remaining owner/member since actor left
      await emitSystemEvent(
        req.params.id,
        result.remainingUserIds[0],
        `@${actor?.handle || 'member'} left the group`,
        result.remainingUserIds
      );
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const result = await getMessagesForConversation(req.user.id, req.params.id, {
      cursor: req.query.cursor,
      limit: req.query.limit
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
