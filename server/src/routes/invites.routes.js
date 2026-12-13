import crypto from 'node:crypto';
import { Router } from 'express';
import { LIMITS } from '@feeltok/shared/constants';
import { prisma } from '../config/db.js';
import { getAllowedOrigins, isInviteOnly } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { inviteRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { createHttpError, stripHtml } from '../utils/sanitize.js';
import { createInviteSchema } from '../validators/index.js';

const router = Router();

function generateInviteCode() {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FT-${part1}-${part2}`;
}

router.get('/config', async (_req, res, next) => {
  try {
    const userCount = await prisma.user.count();
    return res.json({
      inviteOnly: isInviteOnly(),
      canBootstrapAdmin: isInviteOnly() && userCount === 0
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/validate/:code', async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const invite = await prisma.invite.findUnique({
      where: { code },
      include: {
        inviter: {
          select: { profile: { select: { handle: true, displayName: true } } }
        }
      }
    });
    const valid = Boolean(invite && invite.status === 'pending' && invite.expiresAt > new Date());
    return res.json({
      valid,
      inviter: valid ? invite.inviter?.profile || null : null
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.invite.findMany({
      where: { inviterId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        acceptedBy: {
          select: { id: true, profile: { select: { handle: true, displayName: true } } }
        }
      }
    });
    const origin = getAllowedOrigins()[0] || 'http://localhost:5173';
    const mapped = items.map((inv) => ({
      ...inv,
      shareUrl: `${origin}/signup?invite=${encodeURIComponent(inv.code)}`
    }));
    return res.json({
      items: mapped,
      limit: LIMITS.MAX_INVITES_PER_USER,
      used: items.length,
      remaining: Math.max(0, LIMITS.MAX_INVITES_PER_USER - items.length)
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, inviteRateLimiter, validate(createInviteSchema), async (req, res, next) => {
  try {
    const used = await prisma.invite.count({ where: { inviterId: req.user.id } });
    if (used >= LIMITS.MAX_INVITES_PER_USER) {
      return next(
        createHttpError(400, `Invite limit reached (${LIMITS.MAX_INVITES_PER_USER} max)`, 'INVITE_LIMIT_REACHED')
      );
    }

    const code = generateInviteCode();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invite = await prisma.invite.create({
      data: {
        code,
        inviterId: req.user.id,
        email: req.body.email ? req.body.email.toLowerCase() : null,
        phone: req.body.phone ? stripHtml(req.body.phone) : null,
        expiresAt
      }
    });
    const origin = getAllowedOrigins()[0] || 'http://localhost:5173';
    return res.status(201).json({
      invite: {
        ...invite,
        shareUrl: `${origin}/signup?invite=${encodeURIComponent(invite.code)}`
      }
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
