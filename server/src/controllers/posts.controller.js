import { prisma } from '../config/db.js';
import { isBlockedBetween } from '../middleware/blockCheck.js';
import { createNotification } from '../services/notification.service.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';

export function serializePost(post, viewerId = null) {
  const reactionCounts = {};
  let myReaction = null;

  for (const r of post.reactions || []) {
    reactionCounts[r.type] = (reactionCounts[r.type] || 0) + 1;
    if (viewerId && r.userId === viewerId) {
      myReaction = r.type;
    }
  }

  return {
    id: post.id,
    authorId: post.authorId,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    vibe: post.vibe,
    emotion: post.emotion || null,
    visibility: post.visibility,
    createdAt: post.createdAt,
    author: post.author?.profile
      ? {
          id: post.author.id,
          handle: post.author.profile.handle,
          displayName: post.author.profile.displayName,
          avatarUrl: post.author.profile.avatarUrl,
          currentVibe: post.author.profile.currentVibe
        }
      : { id: post.authorId, handle: 'user', displayName: 'FeelTok User', avatarUrl: '', currentVibe: 'calm' },
    reactionCounts,
    totalReactions: (post.reactions || []).length,
    myReaction,
    commentCount: post._count?.comments ?? (post.comments ? post.comments.length : 0)
  };
}

async function assertCanViewPost(post, viewerId) {
  if (!post || post.deletedAt) {
    throw createHttpError(404, 'Post not found', 'NOT_FOUND');
  }
  if (viewerId && (await isBlockedBetween(viewerId, post.authorId))) {
    throw createHttpError(404, 'Post not found', 'NOT_FOUND');
  }
  if (post.visibility === 'private' && post.authorId !== viewerId) {
    throw createHttpError(403, 'This post is private', 'FORBIDDEN');
  }
  if (post.visibility === 'followers' && post.authorId !== viewerId) {
    if (!viewerId) {
      throw createHttpError(403, 'Followers-only post', 'FORBIDDEN');
    }
    const follow = await prisma.follow.findUnique({
      where: {
        followerId_followeeId: { followerId: viewerId, followeeId: post.authorId }
      }
    });
    if (!follow) {
      throw createHttpError(403, 'Followers-only post', 'FORBIDDEN');
    }
  }
}

export async function createPost(req, res, next) {
  try {
    const { caption, vibe, emotion, visibility, mediaUrl } = req.body;
    const cleanCaption = stripHtml(caption);
    if (!cleanCaption) {
      return next(createHttpError(400, 'Caption cannot be empty', 'VALIDATION_ERROR'));
    }

    const post = await prisma.post.create({
      data: {
        authorId: req.user.id,
        caption: cleanCaption,
        vibe,
        emotion: emotion || null,
        visibility: visibility || 'public',
        mediaUrl: mediaUrl || null
      },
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

    return res.status(201).json({ post: serializePost(post, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

export async function getPost(req, res, next) {
  try {
    const viewerId = req.user?.id || null;
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: {
        author: {
          select: {
            id: true,
            profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
          }
        },
        reactions: true,
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: {
              select: {
                id: true,
                profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
              }
            }
          }
        },
        _count: { select: { comments: true } }
      }
    });

    await assertCanViewPost(post, viewerId);

    const visibleComments = [];
    for (const c of post.comments) {
      if (viewerId && (await isBlockedBetween(viewerId, c.authorId))) {
        continue;
      }
      visibleComments.push({
        id: c.id,
        postId: c.postId,
        authorId: c.authorId,
        body: c.body,
        createdAt: c.createdAt,
        author: c.author?.profile
          ? { id: c.author.id, ...c.author.profile }
          : { id: c.authorId, handle: 'user', displayName: 'FeelTok User' }
      });
    }

    return res.json({
      post: serializePost(post, viewerId),
      comments: visibleComments
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePost(req, res, next) {
  try {
    const existing = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.deletedAt) {
      return next(createHttpError(404, 'Post not found', 'NOT_FOUND'));
    }
    if (existing.authorId !== req.user.id) {
      return next(createHttpError(403, 'You can only edit your own posts', 'FORBIDDEN'));
    }

    const data = {};
    if (req.body.caption !== undefined) {
      const clean = stripHtml(req.body.caption);
      if (!clean) {
        return next(createHttpError(400, 'Caption cannot be empty', 'VALIDATION_ERROR'));
      }
      data.caption = clean;
    }
    if (req.body.vibe !== undefined) data.vibe = req.body.vibe;
    if (req.body.emotion !== undefined) data.emotion = req.body.emotion || null;
    if (req.body.visibility !== undefined) data.visibility = req.body.visibility;

    const updated = await prisma.post.update({
      where: { id: existing.id },
      data,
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

    return res.json({ post: serializePost(updated, req.user.id) });
  } catch (err) {
    return next(err);
  }
}

export async function deletePost(req, res, next) {
  try {
    const existing = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.deletedAt) {
      return next(createHttpError(404, 'Post not found', 'NOT_FOUND'));
    }
    if (existing.authorId !== req.user.id && req.user.role !== 'admin') {
      return next(createHttpError(403, 'You can only delete your own posts', 'FORBIDDEN'));
    }

    await prisma.post.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() }
    });

    return res.json({ deleted: true, id: existing.id });
  } catch (err) {
    return next(err);
  }
}

export async function setReaction(req, res, next) {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    await assertCanViewPost(post, req.user.id);

    await prisma.reaction.upsert({
      where: {
        postId_userId: { postId: post.id, userId: req.user.id }
      },
      create: {
        postId: post.id,
        userId: req.user.id,
        type: req.body.type
      },
      update: {
        type: req.body.type
      }
    });

    await createNotification({
      userId: post.authorId,
      type: 'reaction',
      actorId: req.user.id,
      postId: post.id
    });

    const reactions = await prisma.reaction.findMany({ where: { postId: post.id } });
    const reactionCounts = reactions.reduce((acc, r) => {
      acc[r.type] = (acc[r.type] || 0) + 1;
      return acc;
    }, {});

    return res.json({
      postId: post.id,
      myReaction: req.body.type,
      reactionCounts,
      totalReactions: reactions.length
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeReaction(req, res, next) {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post || post.deletedAt) {
      return next(createHttpError(404, 'Post not found', 'NOT_FOUND'));
    }

    await prisma.reaction.deleteMany({
      where: { postId: post.id, userId: req.user.id }
    });

    const reactions = await prisma.reaction.findMany({ where: { postId: post.id } });
    const reactionCounts = reactions.reduce((acc, r) => {
      acc[r.type] = (acc[r.type] || 0) + 1;
      return acc;
    }, {});

    return res.json({
      postId: post.id,
      myReaction: null,
      reactionCounts,
      totalReactions: reactions.length
    });
  } catch (err) {
    return next(err);
  }
}

export async function addComment(req, res, next) {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    await assertCanViewPost(post, req.user.id);

    const cleanBody = stripHtml(req.body.body);
    if (!cleanBody) {
      return next(createHttpError(400, 'Comment cannot be empty', 'VALIDATION_ERROR'));
    }

    const comment = await prisma.comment.create({
      data: {
        postId: post.id,
        authorId: req.user.id,
        body: cleanBody
      },
      include: {
        author: {
          select: {
            id: true,
            profile: { select: { handle: true, displayName: true, avatarUrl: true, currentVibe: true } }
          }
        }
      }
    });

    await createNotification({
      userId: post.authorId,
      type: 'comment',
      actorId: req.user.id,
      postId: post.id
    });

    return res.status(201).json({
      comment: {
        id: comment.id,
        postId: comment.postId,
        authorId: comment.authorId,
        body: comment.body,
        createdAt: comment.createdAt,
        author: comment.author?.profile
          ? { id: comment.author.id, ...comment.author.profile }
          : { id: comment.authorId, handle: 'user', displayName: 'FeelTok User' }
      }
    });
  } catch (err) {
    return next(err);
  }
}
