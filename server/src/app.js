import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { getAllowedOrigins } from './config/env.js';
import { prisma } from './config/db.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import followsRoutes from './routes/follows.routes.js';
import postsRoutes from './routes/posts.routes.js';
import uploadsRoutes from './routes/uploads.routes.js';
import feedRoutes from './routes/feed.routes.js';
import searchRoutes from './routes/search.routes.js';
import messagesRoutes from './routes/messages.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import blocksRoutes from './routes/blocks.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import adminRoutes from './routes/admin.routes.js';
import emotionsRoutes from './routes/emotions.routes.js';
import calendarRoutes from './routes/calendar.routes.js';
import invitesRoutes from './routes/invites.routes.js';
import storiesRoutes from './routes/stories.routes.js';
import shareRoutes from './routes/share.routes.js';

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Test-Ratelimit']
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Serve locally uploaded media files safely
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Health endpoint (Section 5 & 11)
  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({ status: 'ok', service: 'feeltok-server', db: 'connected' });
    } catch {
      return res.status(503).json({ status: 'degraded', service: 'feeltok-server', db: 'disconnected' });
    }
  });

  app.use('/api', apiRateLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/follows', followsRoutes);
  app.use('/api/posts', postsRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api/feed', feedRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/conversations', messagesRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/blocks', blocksRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/emotions', emotionsRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/invites', invitesRoutes);
  app.use('/api/stories', storiesRoutes);
  app.use('/api/share', shareRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
