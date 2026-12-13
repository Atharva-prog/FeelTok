import { verifyAccessToken } from '../services/token.service.js';
import { createHttpError } from '../utils/sanitize.js';

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(createHttpError(401, 'Authentication required', 'UNAUTHORIZED'));
  }

  const token = header.slice(7).trim();
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role || 'user'
    };
    return next();
  } catch {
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

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(createHttpError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin') {
    return next(createHttpError(403, 'Admin access required', 'FORBIDDEN'));
  }
  return next();
}
