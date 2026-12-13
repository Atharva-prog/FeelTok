import http from 'node:http';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { initSockets } from '../src/sockets/index.js';
import {
  runDailyCheckinReminders,
  setPushTransportForTest
} from '../src/services/notification.service.js';
import { startTestDatabase } from './setupTestDb.js';

let testDb;
let app;
let httpServer;
let io;
let baseUrl;
let sentPayloads = [];

beforeAll(async () => {
  testDb = await startTestDatabase();
  app = createApp();
  httpServer = http.createServer(app);
  io = initSockets(httpServer);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

beforeEach(async () => {
  sentPayloads = [];
  setPushTransportForTest(async (messages) => {
    sentPayloads.push(...messages);
  });
  await testDb.reset();
});

afterEach(() => {
  setPushTransportForTest(null);
});

afterAll(async () => {
  if (io) {
    await new Promise((resolve) => io.close(resolve));
  } else if (httpServer?.listening) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await testDb?.close();
});

async function createUser(email, handle) {
  const res = await request(app).post('/api/auth/register').send({
    email,
    password: 'StrongPass123!',
    handle,
    displayName: handle
  });
  return res.body;
}

describe('Push Notifications, Preferences & Daily Reminder Job', () => {
  it('registers device tokens, sends push on Feel & offline message, and respects opt-out', async () => {
    const alice = await createUser('p_alice@feeltok.test', 'p_alice');
    const bob = await createUser('p_bob@feeltok.test', 'p_bob');

    // Bob registers push token
    const devRes = await request(app)
      .post('/api/notifications/devices')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ token: 'ExponentPushToken[bob-device-12345]', platform: 'ios' });
    expect(devRes.status).toBe(201);

    // Alice sends a Feel -> Bob receives push
    await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'gratitude', recipientId: bob.user.id, message: 'Thank you!' });

    expect(sentPayloads.some((p) => p.data?.type === 'feel')).toBe(true);

    // Alice starts conversation & sends message while Bob is offline -> Bob receives offline message push
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ recipientId: bob.user.id });

    const aliceSocket = await new Promise((resolve, reject) => {
      const c = createSocketClient(baseUrl, {
        auth: { token: alice.accessToken },
        transports: ['websocket']
      });
      c.on('connect', () => resolve(c));
      c.on('connect_error', reject);
    });

    try {
      await new Promise((resolve) => {
        aliceSocket.emit(
          'message:send',
          {
            conversationId: convRes.body.conversation.id,
            clientMessageId: 'push-off-1',
            body: 'Offline ping'
          },
          resolve
        );
      });
      expect(sentPayloads.some((p) => p.data?.type === 'message')).toBe(true);
    } finally {
      aliceSocket.disconnect();
    }

    // Daily reminder triggers for Bob (no check-in today yet)
    const reminderRes = await runDailyCheckinReminders();
    expect(reminderRes.remindedCount).toBe(1);
    expect(sentPayloads.some((p) => p.data?.type === 'daily_reminder')).toBe(true);

    // Bob opts out -> no further push sent
    sentPayloads = [];
    const optOutRes = await request(app)
      .patch('/api/notifications/preferences')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ pushOptOut: true });
    expect(optOutRes.status).toBe(200);
    expect(optOutRes.body.preferences.pushOptOut).toBe(true);

    await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'love', recipientId: bob.user.id, message: 'Opt-out check' });

    expect(sentPayloads).toHaveLength(0);
  });
});
