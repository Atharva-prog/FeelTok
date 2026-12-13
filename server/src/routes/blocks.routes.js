import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { createHttpError } from '../utils/sanitize.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const blocks = await prisma.block.findMany({
      where: { blockerId: req.user.id },
      include: {
        blocked: {
          select: {
            id: true,
            profile: {
              select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return res.json({
      items: blocks.map((b) => ({
        userId: b.blocked.id,
        handle: b.blocked.profile?.handle,
        displayName: b.blocked.profile?.displayName,
        avatarUrl: b.blocked.profile?.avatarUrl,
        createdAt: b.createdAt
      }))
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:userId', requireAuth, async (req, res, next) => {
  try {
    const blockerId = req.user.id;
    const blockedId = req.params.userId;

    if (blockerId === blockedId) {
      return next(createHttpError(400, 'Cannot block yourself', 'CANNOT_BLOCK_SELF'));
    }

    const target = await prisma.user.findUnique({ where: { id: blockedId }, select: { id: true } });
    if (!target) {
      return next(createHttpError(404, 'User not found', 'NOT_FOUND'));
    }

    await prisma.$transaction([
      prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        create: { blockerId, blockedId },
        update: {}
      }),
      // Remove any follow edges in either direction when blocking
      prisma.follow.deleteMany({
        where: {
          OR: [
            { followerId: blockerId, followeeId: blockedId },
            { followerId: blockedId, followeeId: blockerId }
          ]
        }
      })
    ]);

    return res.status(201).json({ blocked: true, userId: blockedId });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:userId', requireAuth, async (req, res, next) => {
  try {
    await prisma.block.deleteMany({
      where: {
        blockerId: req.user.id,
        blockedId: req.params.userId
      }
    });
    return res.json({ blocked: false, userId: req.params.userId });
  } catch (err) {
    return next(err);
  }
});

export default router;
