import { prisma } from '../config/db.js';
import { getBlockedUserIds } from '../middleware/blockCheck.js';
import { createNotification } from '../services/notification.service.js';
import { createHttpError } from '../utils/sanitize.js';

export async function followUser(req, res, next) {
  try {
    const followerId = req.user.id;
    const followeeId = req.params.userId;

    if (followerId === followeeId) {
      return next(createHttpError(400, 'Cannot follow yourself', 'CANNOT_FOLLOW_SELF'));
    }

    const target = await prisma.user.findUnique({ where: { id: followeeId }, select: { id: true } });
    if (!target) {
      return next(createHttpError(404, 'User not found', 'NOT_FOUND'));
    }

    await prisma.follow.upsert({
      where: {
        followerId_followeeId: { followerId, followeeId }
      },
      create: { followerId, followeeId },
      update: {}
    });

    await createNotification({
      userId: followeeId,
      type: 'follow',
      actorId: followerId
    });

    const followersCount = await prisma.follow.count({ where: { followeeId } });
    return res.status(201).json({ following: true, followersCount });
  } catch (err) {
    return next(err);
  }
}

export async function unfollowUser(req, res, next) {
  try {
    const followerId = req.user.id;
    const followeeId = req.params.userId;

    await prisma.follow.deleteMany({
      where: { followerId, followeeId }
    });

    const followersCount = await prisma.follow.count({ where: { followeeId } });
    return res.json({ following: false, followersCount });
  } catch (err) {
    return next(err);
  }
}

export async function getFollowers(req, res, next) {
  try {
    const targetId = req.params.id;
    const blockedIds = req.user?.id ? await getBlockedUserIds(req.user.id) : [];

    const rows = await prisma.follow.findMany({
      where: {
        followeeId: targetId,
        followerId: blockedIds.length ? { notIn: blockedIds } : undefined
      },
      include: {
        follower: {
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
      items: rows.map((r) => ({
        userId: r.follower.id,
        handle: r.follower.profile?.handle,
        displayName: r.follower.profile?.displayName,
        avatarUrl: r.follower.profile?.avatarUrl,
        currentVibe: r.follower.profile?.currentVibe
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function getFollowing(req, res, next) {
  try {
    const targetId = req.params.id;
    const blockedIds = req.user?.id ? await getBlockedUserIds(req.user.id) : [];

    const rows = await prisma.follow.findMany({
      where: {
        followerId: targetId,
        followeeId: blockedIds.length ? { notIn: blockedIds } : undefined
      },
      include: {
        followee: {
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
      items: rows.map((r) => ({
        userId: r.followee.id,
        handle: r.followee.profile?.handle,
        displayName: r.followee.profile?.displayName,
        avatarUrl: r.followee.profile?.avatarUrl,
        currentVibe: r.followee.profile?.currentVibe
      }))
    });
  } catch (err) {
    return next(err);
  }
}
