import { Server } from 'socket.io';
import { getAllowedOrigins } from '../config/env.js';
import { prisma } from '../config/db.js';
import { setNotificationIo } from '../services/notification.service.js';
import { socketAuth } from './socketAuth.js';
import { registerChatHandlers } from './chat.handlers.js';
import { registerPresence } from './presence.js';

let activeIo = null;

export function getIo() {
  return activeIo;
}

export function initSockets(httpServer) {
  const allowedOrigins = getAllowedOrigins();

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS_NOT_ALLOWED'));
      },
      credentials: true
    }
  });

  io.use(socketAuth);
  activeIo = io;
  setNotificationIo(io);

  io.on('connection', async (socket) => {
    const userId = socket.data.userId;
    // Register handlers immediately before async room/presence setup so early emits never miss listeners
    registerChatHandlers(io, socket);
    await socket.join(`user:${userId}`);

    // Auto-join all conversations this user is a member of
    try {
      const memberships = await prisma.conversationMember.findMany({
        where: { userId },
        select: { conversationId: true }
      });
      for (const m of memberships) {
        await socket.join(`conv:${m.conversationId}`);
      }
    } catch {
      // Non-fatal if memberships fetch fails
    }

    await registerPresence(io, socket);
  });

  return io;
}
