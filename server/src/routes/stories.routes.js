import { Router } from 'express';
import { HI_SIX_IDS } from '@feeltok/shared/constants';
import { prisma } from '../config/db.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';
import { createStorySchema, updateStorySchema } from '../validators/index.js';

const router = Router();

const STORY_INCLUDE = {
  author: {
    select: {
      id: true,
      profile: { select: { handle: true, displayName: true, avatarUrl: true } }
    }
  }
};

router.get('/daily', async (_req, res, next) => {
  try {
    const published = await prisma.story.findMany({
      where: { status: 'published' },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: 30,
      include: STORY_INCLUDE
    });
    if (published.length === 0) {
      return res.json({ story: null });
    }
    const dayIndex = Math.floor(Date.now() / 86400000) % published.length;
    return res.json({ story: published[dayIndex] });
  } catch (err) {
    return next(err);
  }
});

router.get('/admin/all', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const items = await prisma.story.findMany({
      orderBy: [{ updatedAt: 'desc' }],
      take: 100,
      include: STORY_INCLUDE
    });
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { emotion, cursor, limit } = req.query;
    const take = Math.min(Math.max(Number(limit) || 12, 1), 50);

    const where = { status: 'published' };
    if (emotion && HI_SIX_IDS.includes(String(emotion))) {
      where.emotion = String(emotion);
    }

    const queryArgs = {
      where,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      include: STORY_INCLUDE
    };
    if (cursor) {
      queryArgs.cursor = { id: String(cursor) };
      queryArgs.skip = 1;
    }

    const rows = await prisma.story.findMany(queryArgs);
    const hasMore = rows.length > take;
    const items = hasMore ? rows.slice(0, take) : rows;
    const nextCursor = hasMore ? items[items.length - 1].id : null;

    return res.json({ items, nextCursor, hasMore });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const story = await prisma.story.findUnique({
      where: { id: req.params.id },
      include: STORY_INCLUDE
    });
    const isAdmin = req.user?.role === 'admin' || req.user?.role === 'super_admin';
    if (!story || (story.status !== 'published' && !isAdmin)) {
      return next(createHttpError(404, 'Story not found', 'NOT_FOUND'));
    }
    return res.json({ story });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireAdmin, validate(createStorySchema), async (req, res, next) => {
  try {
    const title = stripHtml(req.body.title);
    const body = stripHtml(req.body.body);
    if (!title || !body) {
      return next(createHttpError(400, 'Title and body are required', 'VALIDATION_ERROR'));
    }

    const status = req.body.status || 'draft';
    const story = await prisma.story.create({
      data: {
        title,
        body,
        emotion: req.body.emotion,
        coverUrl: req.body.coverUrl || null,
        status,
        publishedAt: status === 'published' ? new Date() : null,
        authorId: req.user.id
      },
      include: STORY_INCLUDE
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'ADMIN_STORY_CREATE',
        meta: { storyId: story.id, status: story.status, emotion: story.emotion }
      }
    });

    return res.status(201).json({ story });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, validate(updateStorySchema), async (req, res, next) => {
  try {
    const existing = await prisma.story.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return next(createHttpError(404, 'Story not found', 'NOT_FOUND'));
    }

    const data = {};
    if (req.body.title !== undefined) data.title = stripHtml(req.body.title);
    if (req.body.body !== undefined) data.body = stripHtml(req.body.body);
    if (req.body.emotion !== undefined) data.emotion = req.body.emotion;
    if (req.body.coverUrl !== undefined) data.coverUrl = req.body.coverUrl || null;
    if (req.body.status !== undefined) {
      data.status = req.body.status;
      data.publishedAt = req.body.status === 'published' ? existing.publishedAt || new Date() : null;
    }

    const story = await prisma.story.update({
      where: { id: existing.id },
      data,
      include: STORY_INCLUDE
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'ADMIN_STORY_UPDATE',
        meta: { storyId: story.id, status: story.status }
      }
    });

    return res.json({ story });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/publish', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const existing = await prisma.story.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return next(createHttpError(404, 'Story not found', 'NOT_FOUND'));
    }
    const story = await prisma.story.update({
      where: { id: existing.id },
      data: { status: 'published', publishedAt: new Date() },
      include: STORY_INCLUDE
    });
    await prisma.auditLog.create({
      data: { actorId: req.user.id, action: 'ADMIN_STORY_PUBLISH', meta: { storyId: story.id } }
    });
    return res.json({ story });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/unpublish', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const existing = await prisma.story.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return next(createHttpError(404, 'Story not found', 'NOT_FOUND'));
    }
    const story = await prisma.story.update({
      where: { id: existing.id },
      data: { status: 'draft', publishedAt: null },
      include: STORY_INCLUDE
    });
    await prisma.auditLog.create({
      data: { actorId: req.user.id, action: 'ADMIN_STORY_UNPUBLISH', meta: { storyId: story.id } }
    });
    return res.json({ story });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const existing = await prisma.story.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return next(createHttpError(404, 'Story not found', 'NOT_FOUND'));
    }
    await prisma.story.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: { actorId: req.user.id, action: 'ADMIN_STORY_DELETE', meta: { storyId: existing.id } }
    });
    return res.json({ deleted: true, id: existing.id });
  } catch (err) {
    return next(err);
  }
});

export default router;
