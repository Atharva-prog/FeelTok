import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { HI_SIX } from '@feeltok/shared/constants';
import { prisma } from '../config/db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { decrypt, encrypt } from '../services/crypto.service.js';
import { getEmotionsIndexForUser } from '../services/emotions.service.js';
import { getIo } from '../sockets/index.js';
import { adminReportUpdateSchema, adminUserStatusSchema } from '../validators/index.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';

const adminMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(2000)
});

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res, next) => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      users,
      suspendedUsers,
      posts,
      stories,
      groups,
      feels,
      invites,
      pendingReports,
      totalReports,
      messages,
      recentAuditLogs,
      recentUsers,
      recentPosts,
      recentFeels
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: { in: ['suspended', 'banned'] } } }),
      prisma.post.count({ where: { deletedAt: null } }),
      prisma.story.count(),
      prisma.conversation.count({ where: { type: 'group' } }),
      prisma.emotionActivity.count(),
      prisma.invite.count(),
      prisma.report.count({ where: { status: 'pending' } }),
      prisma.report.count(),
      prisma.message.count({ where: { deletedAt: null } }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          actor: { select: { id: true, profile: { select: { handle: true } } } }
        }
      }),
      prisma.user.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { id: true, createdAt: true }
      }),
      prisma.post.findMany({
        where: { createdAt: { gte: sevenDaysAgo }, deletedAt: null },
        select: { authorId: true, createdAt: true, emotion: true }
      }),
      prisma.emotionActivity.findMany({
        select: { senderId: true, emotion: true, createdAt: true }
      })
    ]);

    // Build 7-day DAU & signups buckets
    const dayMap = {};
    const dailySeries = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const bucket = { date: key, label: key.slice(5), signups: 0, activeUsers: new Set() };
      dayMap[key] = bucket;
      dailySeries.push(bucket);
    }

    for (const u of recentUsers) {
      const key = new Date(u.createdAt).toISOString().slice(0, 10);
      if (dayMap[key]) {
        dayMap[key].signups += 1;
        dayMap[key].activeUsers.add(u.id);
      }
    }
    for (const p of recentPosts) {
      const key = new Date(p.createdAt).toISOString().slice(0, 10);
      if (dayMap[key]) dayMap[key].activeUsers.add(p.authorId);
    }
    for (const f of recentFeels) {
      const key = new Date(f.createdAt).toISOString().slice(0, 10);
      if (dayMap[key]) dayMap[key].activeUsers.add(f.senderId);
    }

    const emotionsDistribution = HI_SIX.map((h) => ({
      id: h.id,
      label: h.label,
      emoji: h.emoji,
      color: h.color,
      count: recentFeels.filter((f) => f.emotion === h.id).length
    }));

    return res.json({
      stats: {
        users,
        activeUsers: Math.max(0, users - suspendedUsers),
        suspendedUsers,
        posts,
        stories,
        groups,
        feels,
        invites,
        pendingReports,
        totalReports,
        messages
      },
      charts: {
        daily: dailySeries.map((d) => ({
          date: d.date,
          label: d.label,
          signups: d.signups,
          dau: d.activeUsers.size
        })),
        emotionsDistribution
      },
      recentAuditLogs
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const status = req.query.status ? String(req.query.status) : '';
    const role = req.query.role ? String(req.query.role) : '';

    const where = {};
    if (status) where.status = status;
    if (role) where.role = role;
    if (q) {
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { profile: { handle: { contains: q, mode: 'insensitive' } } },
        { profile: { displayName: { contains: q, mode: 'insensitive' } } }
      ];
    }

    const items = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        suspendedUntil: true,
        banReason: true,
        createdAt: true,
        profile: true,
        _count: {
          select: { posts: true, feelsSent: true, invitesSent: true }
        }
      }
    });

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        suspendedUntil: true,
        banReason: true,
        createdAt: true,
        profile: true,
        _count: {
          select: { posts: true, feelsSent: true, feelsReceived: true, invitesSent: true }
        }
      }
    });
    if (!user) {
      return next(createHttpError(404, 'User not found', 'NOT_FOUND'));
    }

    const [emotionIndex, reportsAgainst] = await Promise.all([
      getEmotionsIndexForUser(user.id),
      prisma.report.findMany({
        where: { targetType: 'user', targetId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 15
      })
    ]);

    return res.json({ user, emotionIndex, reportsAgainst });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/status', validate(adminUserStatusSchema), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      return next(createHttpError(404, 'User not found', 'NOT_FOUND'));
    }
    if (target.id === req.user.id) {
      return next(createHttpError(400, 'Cannot suspend or ban your own account', 'INVALID_ACTION'));
    }

    const { status, durationHours } = req.body;
    const reason = stripHtml(req.body.reason || '');
    const suspendedUntil =
      status === 'suspended' && durationHours
        ? new Date(Date.now() + durationHours * 3600 * 1000)
        : null;

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: {
        status,
        suspendedUntil,
        banReason: status === 'active' ? null : reason || null
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        suspendedUntil: true,
        banReason: true
      }
    });

    if (status !== 'active') {
      await prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() }
      });
    }

    const action =
      status === 'active'
        ? 'ADMIN_USER_UNSUSPEND'
        : status === 'banned'
          ? 'ADMIN_USER_BAN'
          : 'ADMIN_USER_SUSPEND';

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action,
        meta: { targetUserId: target.id, status, reason, suspendedUntil }
      }
    });

    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
});

router.get('/activity', async (req, res, next) => {
  try {
    const { from, to, type } = req.query;
    const dateFilter = {};
    if (from) dateFilter.gte = new Date(String(from));
    if (to) dateFilter.lte = new Date(String(to));
    const hasDate = Object.keys(dateFilter).length > 0;
    const createdWhere = hasDate ? { createdAt: dateFilter } : {};

    const [signups, posts, feels, invites, groups, audits] = await Promise.all([
      !type || type === 'signup'
        ? prisma.user.findMany({
            where: createdWhere,
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: { id: true, createdAt: true, profile: { select: { handle: true } } }
          })
        : [],
      !type || type === 'post'
        ? prisma.post.findMany({
            where: { ...createdWhere, deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: {
              id: true,
              vibe: true,
              emotion: true,
              createdAt: true,
              author: { select: { profile: { select: { handle: true } } } }
            }
          })
        : [],
      !type || type === 'feel'
        ? prisma.emotionActivity.findMany({
            where: createdWhere,
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: {
              id: true,
              emotion: true,
              createdAt: true,
              sender: { select: { profile: { select: { handle: true } } } }
            }
          })
        : [],
      !type || type === 'invite'
        ? prisma.invite.findMany({
            where: createdWhere,
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: {
              id: true,
              code: true,
              status: true,
              createdAt: true,
              inviter: { select: { profile: { select: { handle: true } } } }
            }
          })
        : [],
      !type || type === 'group'
        ? prisma.conversation.findMany({
            where: { ...createdWhere, type: 'group' },
            orderBy: { createdAt: 'desc' },
            take: 15,
            select: { id: true, name: true, createdAt: true }
          })
        : [],
      !type || type === 'audit'
        ? prisma.auditLog.findMany({
            where: createdWhere,
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: { actor: { select: { profile: { select: { handle: true } } } } }
          })
        : []
    ]);

    const feed = [
      ...signups.map((u) => ({
        id: `signup-${u.id}`,
        type: 'signup',
        summary: `@${u.profile?.handle || 'user'} signed up`,
        createdAt: u.createdAt
      })),
      ...posts.map((p) => ({
        id: `post-${p.id}`,
        type: 'post',
        summary: `@${p.author?.profile?.handle || 'user'} posted (${p.emotion || p.vibe})`,
        createdAt: p.createdAt
      })),
      ...feels.map((f) => ({
        id: `feel-${f.id}`,
        type: 'feel',
        summary: `@${f.sender?.profile?.handle || 'user'} sent ${f.emotion} Feel`,
        createdAt: f.createdAt
      })),
      ...invites.map((i) => ({
        id: `invite-${i.id}`,
        type: 'invite',
        summary: `@${i.inviter?.profile?.handle || 'user'} invite ${i.code} (${i.status})`,
        createdAt: i.createdAt
      })),
      ...groups.map((g) => ({
        id: `group-${g.id}`,
        type: 'group',
        summary: `Group "${g.name || 'Unnamed'}" created`,
        createdAt: g.createdAt
      })),
      ...audits.map((a) => ({
        id: `audit-${a.id}`,
        type: 'audit',
        summary: `${a.action} by @${a.actor?.profile?.handle || 'system'}`,
        createdAt: a.createdAt
      }))
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);

    return res.json({ items: feed });
  } catch (err) {
    return next(err);
  }
});

router.get('/groups', async (_req, res, next) => {
  try {
    const items = await prisma.conversation.findMany({
      where: { type: 'group' },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        _count: { select: { members: true, messages: true } }
      }
    });
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.delete('/groups/:id', async (req, res, next) => {
  try {
    const group = await prisma.conversation.findUnique({ where: { id: req.params.id } });
    if (!group || group.type !== 'group') {
      return next(createHttpError(404, 'Group not found', 'NOT_FOUND'));
    }
    await prisma.conversation.delete({ where: { id: group.id } });
    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'ADMIN_GROUP_REMOVE',
        meta: { conversationId: group.id, name: group.name }
      }
    });
    return res.json({ deleted: true, id: group.id });
  } catch (err) {
    return next(err);
  }
});

router.get('/posts', async (_req, res, next) => {
  try {
    const items = await prisma.post.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        author: { select: { id: true, profile: { select: { handle: true, displayName: true } } } }
      }
    });
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.delete('/posts/:id', async (req, res, next) => {
  try {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post || post.deletedAt) {
      return next(createHttpError(404, 'Post not found', 'NOT_FOUND'));
    }
    await prisma.post.update({ where: { id: post.id }, data: { deletedAt: new Date() } });
    await prisma.auditLog.create({
      data: { actorId: req.user.id, action: 'ADMIN_POST_REMOVE', meta: { postId: post.id } }
    });
    return res.json({ deleted: true, id: post.id });
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const status = req.query.status;
    const reports = await prisma.report.findMany({
      where: status ? { status: String(status) } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        reporter: {
          select: {
            id: true,
            profile: { select: { handle: true, displayName: true } }
          }
        }
      }
    });

    return res.json({ items: reports });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reports/:id', validate(adminReportUpdateSchema), async (req, res, next) => {
  try {
    const report = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!report) {
      return next(createHttpError(404, 'Report not found', 'NOT_FOUND'));
    }

    const { status, removeTarget } = req.body;
    const shouldRemove = status === 'removed' || removeTarget === true;

    if (shouldRemove) {
      if (report.targetType === 'post') {
        await prisma.post.updateMany({
          where: { id: report.targetId, deletedAt: null },
          data: { deletedAt: new Date() }
        });
      } else if (report.targetType === 'message') {
        await prisma.message.updateMany({
          where: { id: report.targetId, deletedAt: null },
          data: { deletedAt: new Date() }
        });
      } else if (report.targetType === 'comment') {
        await prisma.comment.deleteMany({
          where: { id: report.targetId }
        });
      }
    }

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: { status }
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: `ADMIN_REPORT_${status.toUpperCase()}`,
        meta: {
          reportId: report.id,
          targetType: report.targetType,
          targetId: report.targetId,
          removedTarget: shouldRemove
        }
      }
    });

    return res.json({ report: updated });
  } catch (err) {
    return next(err);
  }
});

router.get('/chats', async (_req, res, next) => {
  try {
    const conversations = await prisma.conversation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                profile: { select: { handle: true, displayName: true } }
              }
            }
          }
        },
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          take: 100,
          include: {
            sender: {
              select: {
                id: true,
                profile: { select: { handle: true, displayName: true } }
              }
            }
          }
        }
      }
    });

    const items = conversations.map((c) => ({
      id: c.id,
      type: c.type,
      name: c.name,
      createdAt: c.createdAt,
      members: c.members.map((m) => ({
        userId: m.userId,
        role: m.role,
        handle: m.user?.profile?.handle || 'unknown',
        displayName: m.user?.profile?.displayName || 'FeelTok User'
      })),
      messages: c.messages.map((m) => {
        let body = '';
        try {
          body = decrypt({ ct: m.ciphertext, iv: m.iv, tag: m.authTag });
        } catch {
          body = '[Encrypted message]';
        }
        return {
          id: m.id,
          conversationId: m.conversationId,
          senderId: m.senderId,
          senderHandle: m.sender?.profile?.handle || 'admin',
          senderName: m.sender?.profile?.displayName || 'Admin',
          type: m.type,
          body,
          createdAt: m.createdAt
        };
      })
    }));

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.post('/chats/:id/messages', validate(adminMessageSchema), async (req, res, next) => {
  try {
    const conversation = await prisma.conversation.findUnique({ where: { id: req.params.id } });
    if (!conversation) {
      return next(createHttpError(404, 'Chat not found', 'NOT_FOUND'));
    }

    const cleanBody = stripHtml(req.body.body);
    if (!cleanBody) {
      return next(createHttpError(400, 'Message cannot be empty', 'VALIDATION_ERROR'));
    }

    const encrypted = encrypt(cleanBody);
    const clientMessageId = `admin-${crypto.randomUUID()}`;

    const created = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: req.user.id,
        ciphertext: encrypted.ct,
        iv: encrypted.iv,
        authTag: encrypted.tag,
        clientMessageId,
        type: 'text'
      },
      include: {
        sender: {
          select: { id: true, profile: { select: { handle: true, displayName: true, avatarUrl: true } } }
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'ADMIN_MESSAGE_ADD',
        meta: { conversationId: conversation.id, messageId: created.id }
      }
    });

    const formatted = {
      id: created.id,
      conversationId: created.conversationId,
      senderId: created.senderId,
      senderHandle: created.sender?.profile?.handle || 'feeltok_admin',
      senderName: created.sender?.profile?.displayName || 'FeelTok Guardian',
      type: created.type,
      body: cleanBody,
      createdAt: created.createdAt
    };

    const io = getIo();
    if (io) {
      io.to(`conv:${conversation.id}`).emit('message:new', {
        ...formatted,
        sender: created.sender?.profile
          ? {
              id: created.sender.id,
              handle: created.sender.profile.handle,
              displayName: created.sender.profile.displayName,
              avatarUrl: created.sender.profile.avatarUrl
            }
          : null,
        clientMessageId
      });
    }

    return res.status(201).json({ message: formatted });
  } catch (err) {
    return next(err);
  }
});

router.delete('/messages/:id', async (req, res, next) => {
  try {
    const msg = await prisma.message.findUnique({ where: { id: req.params.id } });
    if (!msg || msg.deletedAt) {
      return next(createHttpError(404, 'Message not found', 'NOT_FOUND'));
    }

    await prisma.message.update({
      where: { id: msg.id },
      data: { deletedAt: new Date() }
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'ADMIN_MESSAGE_DELETE',
        meta: { conversationId: msg.conversationId, messageId: msg.id }
      }
    });

    return res.json({ deleted: true, id: msg.id });
  } catch (err) {
    return next(err);
  }
});

export default router;
