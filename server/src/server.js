import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma, initDatabase } from './config/db.js';
import { closeRedis } from './config/redis.js';
import { initSockets } from './sockets/index.js';
import { startDailyReminderJob } from './services/notification.service.js';

let server;
let reminderTimer;

async function start() {
  await initDatabase();
  const app = createApp();
  server = http.createServer(app);
  initSockets(server);
  reminderTimer = startDailyReminderJob();

  server.listen(env.PORT, () => {
    console.log(`FeelTok server listening on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start FeelTok server:', err);
  process.exit(1);
});

async function shutdown() {
  if (reminderTimer) clearInterval(reminderTimer);
  if (server) server.close();
  await disconnectPrisma();
  await closeRedis();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
