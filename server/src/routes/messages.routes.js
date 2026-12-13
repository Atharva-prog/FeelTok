import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { blockCheck } from '../middleware/blockCheck.js';
import { validate } from '../middleware/validate.js';
import { createConversationSchema } from '../validators/index.js';
import {
  findOrCreateDirectConversation,
  listConversationsForUser
} from '../services/conversation.service.js';
import { getMessagesForConversation } from '../services/message.service.js';

const router = Router();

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
      const otherMembers = conv.members.filter((m) => m.userId !== req.user.id);
      return res.status(201).json({
        conversation: {
          id: conv.id,
          type: conv.type,
          createdAt: conv.createdAt,
          participants: otherMembers.map((m) => ({
            id: m.user.id,
            handle: m.user.profile?.handle || 'user',
            displayName: m.user.profile?.displayName || 'FeelTok User',
            avatarUrl: m.user.profile?.avatarUrl || '',
            currentVibe: m.user.profile?.currentVibe || 'calm'
          }))
        }
      });
    } catch (err) {
      return next(err);
    }
  }
);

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
