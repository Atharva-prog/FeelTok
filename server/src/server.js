import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './config/db.js';
import { closeRedis } from './config/redis.js';
import { initSockets } from './sockets/index.js';
import { startDailyReminderJob } from './services/notification.service.js';

const app = createApp();
const server = http.createServer(app);
initSockets(server);
const reminderTimer = startDailyReminderJob();

server.listen(env.PORT, () => {
  console.log(`FeelTok server listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  clearInterval(reminderTimer);
  server.close();
  await disconnectPrisma();
  await closeRedis();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
