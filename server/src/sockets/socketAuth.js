import { assertAccountActive } from '../middleware/auth.js';
import { verifyAccessToken } from '../services/token.service.js';

export async function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    const payload = verifyAccessToken(token);
    const user = await assertAccountActive(payload.sub);
    socket.data.userId = user.id;
    socket.data.role = user.role || 'user';
    return next();
  } catch (err) {
    return next(new Error(err?.code || 'UNAUTHORIZED'));
  }
}
