import { Router } from 'express';
import { prisma } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getHappinessCalendar } from '../services/emotions.service.js';
import { stripHtml } from '../utils/sanitize.js';
import { dailyCheckinSchema } from '../validators/index.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const calendar = await getHappinessCalendar(req.user.id, req.query.month);
    return res.json(calendar);
  } catch (err) {
    return next(err);
  }
});

router.post('/checkin', requireAuth, validate(dailyCheckinSchema), async (req, res, next) => {
  try {
    const date = req.body.date || new Date().toISOString().slice(0, 10);
    const note = stripHtml(req.body.note || '');
    const checkin = await prisma.dailyCheckin.upsert({
      where: { userId_date: { userId: req.user.id, date } },
      create: {
        userId: req.user.id,
        date,
        emotion: req.body.emotion,
        note
      },
      update: {
        emotion: req.body.emotion,
        note
      }
    });
    return res.status(201).json({ checkin });
  } catch (err) {
    return next(err);
  }
});

export default router;
