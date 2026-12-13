import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';
import { validate } from '../middleware/validate.js';
import {
  getOrCreatePreferences,
  runDailyCheckinReminders
} from '../services/notification.service.js';
import {
  notificationsReadSchema,
  registerDeviceTokenSchema,
  updateNotificationPreferencesSchema
} from '../validators/index.js';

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

router.post('/devices', requireAuth, validate(registerDeviceTokenSchema), async (req, res, next) => {
  try {
    const device = await prisma.deviceToken.upsert({
      where: { token: req.body.token },
      create: {
        userId: req.user.id,
        token: req.body.token,
        platform: req.body.platform,
        enabled: true
      },
      update: {
        userId: req.user.id,
        platform: req.body.platform,
        enabled: true
      }
    });
    return res.status(201).json({ device });
  } catch (err) {
    return next(err);
  }
});

router.delete('/devices', requireAuth, async (req, res, next) => {
  try {
    const token = req.body?.token;
    if (token) {
      await prisma.deviceToken.updateMany({
        where: { userId: req.user.id, token: String(token) },
        data: { enabled: false }
      });
    } else {
      await prisma.deviceToken.updateMany({
        where: { userId: req.user.id },
        data: { enabled: false }
      });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/preferences', requireAuth, async (req, res, next) => {
  try {
    const preferences = await getOrCreatePreferences(req.user.id);
    return res.json({ preferences });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/preferences',
  requireAuth,
  validate(updateNotificationPreferencesSchema),
  async (req, res, next) => {
    try {
      await getOrCreatePreferences(req.user.id);
      const preferences = await prisma.notificationPreference.update({
        where: { userId: req.user.id },
        data: req.body
      });
      return res.json({ preferences });
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/reminders/run', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const result = await runDailyCheckinReminders();
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
