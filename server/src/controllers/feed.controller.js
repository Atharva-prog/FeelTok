import { prisma } from '../config/db.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';
import { serializePost } from './posts.controller.js';

export async function getFeed(req, res, next) {
  try {
    const viewerId = req.user?.id || null;
    const { filter, vibe, emotion, cursor, limit } = req.query;
    const take = Math.min(Math.max(Number(limit) || 20, 1), 50);

    const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

    let followingIds = [];
    if (viewerId) {
      const follows = await prisma.follow.findMany({
        where: { followerId: viewerId },
        select: { followeeId: true }
      });
      followingIds = follows.map((f) => f.followeeId);
    }

    const where = {
      deletedAt: null,
      authorId: blockedIds.length ? { notIn: blockedIds } : undefined
    };

    if (vibe) {
      where.vibe = vibe;
    }
    if (emotion) {
      where.emotion = emotion;
    }

    if (filter === 'following' && viewerId) {
      const allowedAuthors = [viewerId, ...followingIds].filter((id) => !blockedIds.includes(id));
      where.authorId = { in: allowedAuthors };
      where.OR = [
        { visibility: 'public' },
        { visibility: 'followers' },
        { authorId: viewerId }
      ];
    } else if (viewerId) {
      where.OR = [
        { visibility: 'public' },
        ...(followingIds.length
          ? [{ visibility: 'followers', authorId: { in: followingIds } }]
          : []),
        { authorId: viewerId }
      ];
    } else {
      where.visibility = 'public';
    }

    const queryArgs = {
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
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
    };

    if (cursor) {
      queryArgs.cursor = { id: cursor };
      queryArgs.skip = 1;
    }

    const rows = await prisma.post.findMany(queryArgs);
    const hasMore = rows.length > take;
    const pageRows = hasMore ? rows.slice(0, take) : rows;
    const nextCursor = hasMore ? pageRows[pageRows.length - 1].id : null;

    return res.json({
      items: pageRows.map((p) => serializePost(p, viewerId)),
      nextCursor,
      hasMore
    });
  } catch (err) {
    return next(err);
  }
}
