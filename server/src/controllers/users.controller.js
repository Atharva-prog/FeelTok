import { prisma } from '../config/db.js';
import { getBlockedUserIds, isBlockedBetween } from '../middleware/blockCheck.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';
import { VIBES } from '@feeltok/shared/constants';

export async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        profile: true,
        interests: true,
        _count: {
          select: {
            followers: true,
            following: true,
            posts: { where: { deletedAt: null } }
          }
        }
      }
    });

    if (!user) {
      return next(createHttpError(404, 'User not found', 'NOT_FOUND'));
    }

    return res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      profile: user.profile,
      interests: user.interests.map((i) => i.vibe),
      counts: {
        followers: user._count.followers,
        following: user._count.following,
        posts: user._count.posts
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const { displayName, bio, avatarUrl, currentVibe, story, relationshipRole, heroEmotion } = req.body;
    const data = {};
    if (displayName !== undefined) data.displayName = stripHtml(displayName);
    if (bio !== undefined) data.bio = stripHtml(bio);
    if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;
    if (currentVibe !== undefined) data.currentVibe = currentVibe;
    if (story !== undefined) data.story = stripHtml(story);
    if (relationshipRole !== undefined) data.relationshipRole = stripHtml(relationshipRole);
    if (heroEmotion !== undefined) data.heroEmotion = heroEmotion || null;

    const profile = await prisma.profile.update({
      where: { userId: req.user.id },
      data
    });

    return res.json({ profile });
  } catch (err) {
    return next(err);
  }
}

export async function saveInterests(req, res, next) {
  try {
    const { vibes } = req.body;
    await prisma.$transaction([
      prisma.userInterest.deleteMany({ where: { userId: req.user.id } }),
      prisma.userInterest.createMany({
        data: vibes.map((vibe) => ({ userId: req.user.id, vibe }))
      })
    ]);

    return res.json({ interests: vibes });
  } catch (err) {
    return next(err);
  }
}

export async function getProfileByHandle(req, res, next) {
  try {
    const handle = req.params.handle.toLowerCase();
    const profile = await prisma.profile.findUnique({
      where: { handle },
      include: {
        user: {
          select: {
            id: true,
            createdAt: true,
            interests: true,
            _count: {
              select: {
                followers: true,
                following: true,
                posts: { where: { deletedAt: null } }
              }
            }
          }
        }
      }
    });

    if (!profile) {
      return next(createHttpError(404, 'Profile not found', 'NOT_FOUND'));
    }

    const viewerId = req.user?.id;
    if (viewerId && (await isBlockedBetween(viewerId, profile.userId))) {
      return next(createHttpError(404, 'Profile not found', 'NOT_FOUND'));
    }

    let isFollowing = false;
    if (viewerId && viewerId !== profile.userId) {
      const follow = await prisma.follow.findUnique({
        where: {
          followerId_followeeId: {
            followerId: viewerId,
            followeeId: profile.userId
          }
        }
      });
      isFollowing = Boolean(follow);
    }

    const visibilityFilter =
      viewerId === profile.userId
        ? ['public', 'followers', 'private']
        : isFollowing
          ? ['public', 'followers']
          : ['public'];

    const posts = await prisma.post.findMany({
      where: {
        authorId: profile.userId,
        deletedAt: null,
        visibility: { in: visibilityFilter }
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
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
      userId: profile.userId,
      handle: profile.handle,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      currentVibe: profile.currentVibe,
      interests: profile.user.interests.map((i) => i.vibe),
      isFollowing,
      isOwnProfile: viewerId === profile.userId,
      counts: {
        followers: profile.user._count.followers,
        following: profile.user._count.following,
        posts: profile.user._count.posts
      },
      posts: posts.map((p) => ({
        id: p.id,
        authorId: p.authorId,
        caption: p.caption,
        mediaUrl: p.mediaUrl,
        vibe: p.vibe,
        visibility: p.visibility,
        createdAt: p.createdAt,
        author: p.author.profile
          ? { id: p.author.id, ...p.author.profile }
          : { id: p.author.id, handle: profile.handle, displayName: profile.displayName },
        reactionCounts: p.reactions.reduce((acc, r) => {
          acc[r.type] = (acc[r.type] || 0) + 1;
          return acc;
        }, {}),
        totalReactions: p.reactions.length,
        myReaction: viewerId ? p.reactions.find((r) => r.userId === viewerId)?.type || null : null,
        commentCount: p._count.comments
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function getSuggestions(req, res, next) {
  try {
    const userId = req.user.id;
    const blockedIds = await getBlockedUserIds(userId);
    const followingRows = await prisma.follow.findMany({
      where: { followerId: userId },
      select: { followeeId: true }
    });
    const excludeIds = new Set([userId, ...blockedIds, ...followingRows.map((f) => f.followeeId)]);

    const profiles = await prisma.profile.findMany({
      where: {
        userId: { notIn: [...excludeIds] },
        user: { role: 'user', status: 'active' }
      },
      take: 5,
      include: {
        user: {
          select: {
            id: true,
            _count: { select: { followers: true } }
          }
        }
      }
    });

    const recentVibeCounts = await prisma.post.groupBy({
      by: ['vibe'],
      where: { deletedAt: null, visibility: 'public' },
      _count: { vibe: true },
      orderBy: { _count: { vibe: 'desc' } },
      take: 6
    });

    const trendingVibes =
      recentVibeCounts.length > 0
        ? recentVibeCounts.map((row) => ({
            vibe: row.vibe,
            count: row._count.vibe,
            meta: VIBES.find((v) => v.id === row.vibe)
          }))
        : VIBES.slice(0, 5).map((v) => ({ vibe: v.id, count: 0, meta: v }));

    return res.json({
      suggestedPeople: profiles.map((p) => ({
        userId: p.userId,
        handle: p.handle,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        currentVibe: p.currentVibe,
        followersCount: p.user._count.followers
      })),
      trendingVibes
    });
  } catch (err) {
    return next(err);
  }
}
