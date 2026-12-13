import { prisma } from '../config/db.js';
import { verifyAccessToken } from '../services/token.service.js';
import { createHttpError } from '../utils/sanitize.js';

export async function assertAccountActive(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, status: true, suspendedUntil: true, banReason: true }
  });
  if (!user) {
    throw createHttpError(401, 'Account not found', 'UNAUTHORIZED');
  }
  if (user.status === 'banned') {
    throw createHttpError(
      403,
      user.banReason ? `Account banned: ${user.banReason}` : 'Account has been banned',
      'ACCOUNT_BANNED'
    );
  }
  if (user.status === 'suspended') {
    if (user.suspendedUntil && user.suspendedUntil <= new Date()) {
      await prisma.user.update({
        where: { id: user.id },
        data: { status: 'active', suspendedUntil: null }
      });
      return { ...user, status: 'active' };
    }
    throw createHttpError(
      403,
      user.banReason ? `Account suspended: ${user.banReason}` : 'Account is currently suspended',
      'ACCOUNT_SUSPENDED'
    );
  }
  return user;
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(createHttpError(401, 'Authentication required', 'UNAUTHORIZED'));
  }

  const token = header.slice(7).trim();
  try {
    const payload = verifyAccessToken(token);
    const activeUser = await assertAccountActive(payload.sub);
    req.user = {
      id: activeUser.id,
      role: activeUser.role || payload.role || 'user'
    };
    return next();
  } catch (err) {
    if (err?.status === 403) {
      return next(err);
    }
    return next(createHttpError(401, 'Invalid or expired access token', 'UNAUTHORIZED'));
  }
}

export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = header.slice(7).trim();
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role || 'user'
    };
  } catch {
    req.user = null;
  }
  return next();
}

export function isAdminRole(role) {
  return role === 'admin' || role === 'super_admin';
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(createHttpError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (!isAdminRole(req.user.role)) {
    return next(createHttpError(403, 'Admin access required', 'FORBIDDEN'));
  }
  return next();
}
