import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';
import { validate } from '../middleware/validate.js';
import { notificationsReadSchema } from '../validators/index.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const blockedIds = await getBlockedUserIds(req.user.id);
    const items = await prisma.notification.findMany({
      where: {
        userId: req.user.id,
        actorId: blockedIds.length ? { notIn: blockedIds } : undefined
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        actor: {
          select: {
            id: true,
            profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
          }
        },
        post: {
          select: { id: true, caption: true, vibe: true }
        }
      }
    });

    const unreadCount = items.filter((n) => !n.readAt).length;
    return res.json({ items, unreadCount });
  } catch (err) {
    return next(err);
  }
});

router.post('/read', requireAuth, validate(notificationsReadSchema), async (req, res, next) => {
  try {
    const { ids } = req.body;
    await prisma.notification.updateMany({
      where: {
        userId: req.user.id,
        readAt: null,
        ...(ids && ids.length > 0 ? { id: { in: ids } } : {})
      },
      data: { readAt: new Date() }
    });

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
