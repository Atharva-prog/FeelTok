import { verifyAccessToken } from '../services/token.service.js';

export function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    const payload = verifyAccessToken(token);
    socket.data.userId = payload.sub;
    socket.data.role = payload.role || 'user';
    return next();
  } catch {
    return next(new Error('UNAUTHORIZED'));
  }
}
