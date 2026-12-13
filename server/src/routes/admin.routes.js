import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminReportUpdateSchema } from '../validators/index.js';
import { createHttpError } from '../utils/sanitize.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', async (_req, res, next) => {
  try {
    const [users, posts, pendingReports, totalReports, messages, recentAuditLogs] =
      await Promise.all([
        prisma.user.count(),
        prisma.post.count({ where: { deletedAt: null } }),
        prisma.report.count({ where: { status: 'pending' } }),
        prisma.report.count(),
        prisma.message.count({ where: { deletedAt: null } }),
        prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: {
            actor: {
              select: {
                id: true,
                profile: { select: { handle: true } }
              }
            }
          }
        })
      ]);

    return res.json({
      stats: { users, posts, pendingReports, totalReports, messages },
      recentAuditLogs
    });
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

export default router;
