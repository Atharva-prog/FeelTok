import { prisma } from '../config/db.js';
import { getBlockedUserIds, isBlockedBetween } from '../middleware/blockCheck.js';
import { assertMember, assertNotBlockedInConversation } from '../services/conversation.service.js';
import { getEmotionsBlockForUser, getEmotionsIndexForUser } from '../services/emotions.service.js';
import { createNotification } from '../services/notification.service.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';

export async function createActivity(req, res, next) {
  try {
    const { emotion, recipientId, conversationId, message } = req.body;
    const cleanMessage = stripHtml(message || '');

    if (recipientId) {
      if (recipientId === req.user.id) {
        return next(createHttpError(400, 'Select another person or leave recipient blank for mindfulness', 'INVALID_RECIPIENT'));
      }
      const recipient = await prisma.user.findUnique({ where: { id: recipientId }, select: { id: true } });
      if (!recipient) {
        return next(createHttpError(404, 'Recipient not found', 'USER_NOT_FOUND'));
      }
      if (await isBlockedBetween(req.user.id, recipientId)) {
        return next(createHttpError(403, 'Action not allowed due to block settings', 'USER_BLOCKED'));
      }
    }

    if (conversationId) {
      await assertMember(req.user.id, conversationId);
      await assertNotBlockedInConversation(req.user.id, conversationId);
    }

    const activity = await prisma.emotionActivity.create({
      data: {
        senderId: req.user.id,
        recipientId: recipientId || null,
        conversationId: conversationId || null,
        emotion,
        message: cleanMessage
      },
      include: {
        sender: {
          select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
        },
        recipient: {
          select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
        }
      }
    });

    if (recipientId) {
      await createNotification({
        userId: recipientId,
        type: 'feel',
        actorId: req.user.id
      });
    }

    return res.status(201).json({ activity });
  } catch (err) {
    return next(err);
  }
}

export async function listActivities(req, res, next) {
  try {
    const blockedIds = await getBlockedUserIds(req.user.id);
    const items = await prisma.emotionActivity.findMany({
      where: {
        OR: [{ senderId: req.user.id }, { recipientId: req.user.id }],
        ...(blockedIds.length
          ? {
              AND: [
                { senderId: { notIn: blockedIds } },
                { OR: [{ recipientId: null }, { recipientId: { notIn: blockedIds } }] }
              ]
            }
          : {})
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        sender: {
          select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
        },
        recipient: {
          select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
        }
      }
    });

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
}

export async function getMyIndex(req, res, next) {
  try {
    const index = await getEmotionsIndexForUser(req.user.id, req.user.id);
    return res.json({ index });
  } catch (err) {
    return next(err);
  }
}

export async function getIndexByHandle(req, res, next) {
  try {
    const handle = req.params.handle.toLowerCase();
    const profile = await prisma.profile.findUnique({
      where: { handle },
      select: { userId: true, handle: true, displayName: true }
    });
    if (!profile) {
      return next(createHttpError(404, 'Profile not found', 'NOT_FOUND'));
    }

    const viewerId = req.user?.id || null;
    if (viewerId && (await isBlockedBetween(viewerId, profile.userId))) {
      return next(createHttpError(404, 'Profile not found', 'NOT_FOUND'));
    }

    const index = await getEmotionsIndexForUser(profile.userId, viewerId);
    return res.json({
      profile: {
        userId: profile.userId,
        handle: profile.handle,
        displayName: profile.displayName
      },
      index
    });
  } catch (err) {
    return next(err);
  }
}

export async function getEmotionsBlock(req, res, next) {
  try {
    const period = req.query.period === 'daily' ? 'daily' : 'weekly';
    const block = await getEmotionsBlockForUser(req.user.id, period);
    return res.json({ block });
  } catch (err) {
    return next(err);
  }
}
