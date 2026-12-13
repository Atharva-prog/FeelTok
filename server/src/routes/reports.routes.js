import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { reportSchema } from '../validators/index.js';
import { stripHtml } from '../utils/sanitize.js';

const router = Router();

router.post('/', requireAuth, validate(reportSchema), async (req, res, next) => {
  try {
    const { targetType, targetId, reason } = req.body;
    const report = await prisma.report.create({
      data: {
        reporterId: req.user.id,
        targetType,
        targetId,
        reason: stripHtml(reason),
        status: 'pending'
      }
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: 'REPORT_CREATED',
        meta: { reportId: report.id, targetType, targetId }
      }
    });

    return res.status(201).json({ report });
  } catch (err) {
    return next(err);
  }
});

export default router;
