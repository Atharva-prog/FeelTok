import { Router } from 'express';
import { prisma } from '../config/db.js';
import { optionalAuth } from '../middleware/auth.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';
import { validate } from '../middleware/validate.js';
import { searchQuerySchema } from '../validators/index.js';
import { serializePost } from '../controllers/posts.controller.js';
import { VIBES } from '@feeltok/shared/constants';

const router = Router();

router.get('/', optionalAuth, validate(searchQuerySchema, 'query'), async (req, res, next) => {
  try {
    const viewerId = req.user?.id || null;
    const { q, type } = req.query;
    const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

    if (type === 'people') {
      const profiles = await prisma.profile.findMany({
        where: {
          userId: blockedIds.length ? { notIn: blockedIds } : undefined,
          ...(q
            ? {
                OR: [
                  { handle: { contains: q, mode: 'insensitive' } },
                  { displayName: { contains: q, mode: 'insensitive' } }
                ]
              }
            : {})
        },
        take: 20,
        include: {
          user: {
            select: {
              id: true,
              _count: { select: { followers: true } }
            }
          }
        }
      });

      return res.json({
        type: 'people',
        items: profiles.map((p) => ({
          userId: p.userId,
          handle: p.handle,
          displayName: p.displayName,
          bio: p.bio,
          avatarUrl: p.avatarUrl,
          currentVibe: p.currentVibe,
          followersCount: p.user._count.followers
        }))
      });
    }

    if (type === 'vibes') {
      const term = q.toLowerCase();
      const matchingVibes = VIBES.filter(
        (v) => !term || v.id.includes(term) || v.label.toLowerCase().includes(term)
      );
      const vibeIds = matchingVibes.map((v) => v.id);

      const posts = await prisma.post.findMany({
        where: {
          deletedAt: null,
          visibility: 'public',
          authorId: blockedIds.length ? { notIn: blockedIds } : undefined,
          vibe: vibeIds.length ? { in: vibeIds } : undefined
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          author: {
            select: {
              id: true,
              profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
            }
          },
          reactions: true,
          _count: { select: { comments: true } }
        }
      });

      return res.json({
        type: 'vibes',
        vibes: matchingVibes,
        items: posts.map((p) => serializePost(p, viewerId))
      });
    }

    // type === 'hashtags'
    const tagTerm = q.startsWith('#') ? q : q ? `#${q}` : '#';
    const posts = await prisma.post.findMany({
      where: {
        deletedAt: null,
        visibility: 'public',
        authorId: blockedIds.length ? { notIn: blockedIds } : undefined,
        OR: [
          { caption: { contains: tagTerm, mode: 'insensitive' } },
          ...(q ? [{ caption: { contains: q, mode: 'insensitive' } }] : [])
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        author: {
          select: {
            id: true,
            profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
          }
        },
        reactions: true,
        _count: { select: { comments: true } }
      }
    });

    return res.json({
      type: 'hashtags',
      items: posts.map((p) => serializePost(p, viewerId))
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
