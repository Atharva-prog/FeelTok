import { Router } from 'express';
import { HI_SIX_MAP } from '@feeltok/shared/constants';
import { prisma } from '../config/db.js';
import { optionalAuth } from '../middleware/auth.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';
import { createHttpError } from '../utils/sanitize.js';

const router = Router();

router.get('/:type/:id', optionalAuth, async (req, res, next) => {
  try {
    const { type, id } = req.params;
    const viewerId = req.user?.id || null;

    if (type === 'post') {
      const post = await prisma.post.findUnique({
        where: { id },
        include: {
          author: { select: { id: true, profile: { select: { handle: true, displayName: true } } } }
        }
      });
      if (!post || post.deletedAt || post.visibility !== 'public') {
        return next(createHttpError(404, 'Shareable post card not found', 'NOT_FOUND'));
      }
      if (viewerId && (await isBlockedBetween(viewerId, post.authorId))) {
        return next(createHttpError(404, 'Shareable post card not found', 'NOT_FOUND'));
      }
      return res.json({
        card: {
          type: 'post',
          id: post.id,
          title: `@${post.author?.profile?.handle || 'user'} on FeelTok`,
          body: post.caption,
          emotion: post.emotion || null,
          emotionMeta: post.emotion ? HI_SIX_MAP[post.emotion] || null : null,
          vibe: post.vibe,
          createdAt: post.createdAt
        }
      });
    }

    if (type === 'story') {
      const story = await prisma.story.findUnique({ where: { id } });
      if (!story || story.status !== 'published') {
        return next(createHttpError(404, 'Shareable story card not found', 'NOT_FOUND'));
      }
      return res.json({
        card: {
          type: 'story',
          id: story.id,
          title: story.title,
          body: story.body.slice(0, 280),
          emotion: story.emotion,
          emotionMeta: HI_SIX_MAP[story.emotion] || null,
          createdAt: story.publishedAt || story.createdAt
        }
      });
    }

    if (type === 'feel') {
      const activity = await prisma.emotionActivity.findUnique({
        where: { id },
        include: {
          sender: { select: { id: true, profile: { select: { handle: true, displayName: true } } } }
        }
      });
      const isParticipant =
        viewerId && (activity?.senderId === viewerId || activity?.recipientId === viewerId);
      if (!activity || !isParticipant) {
        return next(createHttpError(404, 'Shareable Feel card not found', 'NOT_FOUND'));
      }
      return res.json({
        card: {
          type: 'feel',
          id: activity.id,
          title: `${HI_SIX_MAP[activity.emotion]?.label || activity.emotion} from @${activity.sender?.profile?.handle || 'user'}`,
          body: activity.message || 'Sending positive Hi Six vibes your way!',
          emotion: activity.emotion,
          emotionMeta: HI_SIX_MAP[activity.emotion] || null,
          createdAt: activity.createdAt
        }
      });
    }

    return next(createHttpError(400, 'Unsupported share card type', 'VALIDATION_ERROR'));
  } catch (err) {
    return next(err);
  }
});

export default router;
