import http from 'node:http';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { initSockets } from '../src/sockets/index.js';
import { startTestDatabase } from './setupTestDb.js';

let testDb;
let app;
let httpServer;
let io;
let baseUrl;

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
  await testDb.reset();
});

afterAll(async () => {
  if (io) {
    await new Promise((resolve) => io.close(resolve));
  } else if (httpServer?.listening) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await testDb?.close();
});

async function createUser(email, handle, role = 'user') {
  const res = await request(app).post('/api/auth/register').send({
    email,
    password: 'StrongPass123!',
    handle,
    displayName: handle
  });
  if (role === 'admin') {
    await testDb.prisma.user.update({
      where: { id: res.body.user.id },
      data: { role: 'admin' }
    });
    const loginRes = await request(app).post('/api/auth/login').send({
      email,
      password: 'StrongPass123!'
    });
    return loginRes.body;
  }
  return res.body;
}

function connectClient(token) {
  return new Promise((resolve, reject) => {
    const client = createSocketClient(baseUrl, {
      auth: { token },
      transports: ['websocket']
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', reject);
  });
}

describe('Real-Time Encrypted Messaging & Admin Panel', () => {
  it('exchanges encrypted messages between two sockets, deduplicates retries, and blocks outsiders', async () => {
    const alice = await createUser('alice@feeltok.test', 'alice');
    const bob = await createUser('bob@feeltok.test', 'bob');
    const eve = await createUser('eve@feeltok.test', 'eve');

    // Alice starts a conversation with Bob
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ recipientId: bob.user.id });
    expect(convRes.status).toBe(201);
    const convId = convRes.body.conversation.id;

    const aliceSocket = await connectClient(alice.accessToken);
    const bobSocket = await connectClient(bob.accessToken);
    const eveSocket = await connectClient(eve.accessToken);

    try {
      let eveReceived = false;
      eveSocket.on('message:new', () => {
        eveReceived = true;
      });

      // Eve (non-member) cannot join conversation room
      const eveJoin = await new Promise((resolve) => {
        eveSocket.emit('join', { conversationId: convId }, resolve);
      });
      expect(eveJoin.ok).toBe(false);
      expect(eveJoin.error).toBe('NOT_A_MEMBER');

      // Eve cannot send to conversation or read REST history
      const eveSend = await new Promise((resolve) => {
        eveSocket.emit(
          'message:send',
          { conversationId: convId, clientMessageId: 'eve-1', body: 'Sneaky' },
          resolve
        );
      });
      expect(eveSend.ok).toBe(false);

      const eveRest = await request(app)
        .get(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${eve.accessToken}`);
      expect(eveRest.status).toBe(403);

      // Bob joins the conversation room explicitly before Alice sends
      const bobJoin = await new Promise((resolve) => {
        bobSocket.emit('join', { conversationId: convId }, resolve);
      });
      expect(bobJoin.ok).toBe(true);

      // Bob listens for message:new
      const bobNewPromise = new Promise((resolve) => {
        bobSocket.once('message:new', resolve);
      });

      const secretBody = 'Super private secret vibe message!';
      const sendAck = await new Promise((resolve) => {
        aliceSocket.emit(
          'message:send',
          { conversationId: convId, clientMessageId: 'cm-unique-1', body: secretBody },
          resolve
        );
      });
      expect(sendAck.ok).toBe(true);
      expect(sendAck.id).toBeTruthy();

      const bobMsg = await bobNewPromise;
      expect(bobMsg.body).toBe(secretBody);
      expect(eveReceived).toBe(false);

      // Verify DB stores ONLY ciphertext, never plaintext!
      const rawDbRow = await testDb.prisma.message.findUnique({ where: { id: sendAck.id } });
      expect(rawDbRow.ciphertext).not.toContain(secretBody);
      expect(rawDbRow.iv).toBeTruthy();
      expect(rawDbRow.authTag).toBeTruthy();

      // Retry with same clientMessageId -> deduplicated!
      const retryAck = await new Promise((resolve) => {
        aliceSocket.emit(
          'message:send',
          { conversationId: convId, clientMessageId: 'cm-unique-1', body: secretBody },
          resolve
        );
      });
      expect(retryAck.ok).toBe(true);
      expect(retryAck.id).toBe(sendAck.id);

      const dbCount = await testDb.prisma.message.count({ where: { conversationId: convId } });
      expect(dbCount).toBe(1);

      // Bob marks delivered and read
      const delivAck = await new Promise((resolve) => {
        bobSocket.emit('message:delivered', { messageId: sendAck.id }, resolve);
      });
      expect(delivAck.ok).toBe(true);

      const readAck = await new Promise((resolve) => {
        bobSocket.emit('message:read', { conversationId: convId, upToMessageId: sendAck.id }, resolve);
      });
      expect(readAck.ok).toBe(true);

      // REST history returns decrypted messages for members
      const history = await request(app)
        .get(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${bob.accessToken}`);
      expect(history.status).toBe(200);
      expect(history.body.items).toHaveLength(1);
      expect(history.body.items[0].body).toBe(secretBody);
    } finally {
      aliceSocket.disconnect();
      bobSocket.disconnect();
      eveSocket.disconnect();
    }
  });

  it('restricts /api/admin to admin role and logs moderation actions', async () => {
    const user = await createUser('user@feeltok.test', 'normaluser', 'user');
    const admin = await createUser('admin@feeltok.test', 'adminuser', 'admin');

    // Non-admin rejected
    const forbidden = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(forbidden.status).toBe(403);

    // Create post and report it
    const postRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ caption: 'Bad post', vibe: 'hype', visibility: 'public' });

    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ targetType: 'post', targetId: postRes.body.post.id, reason: 'Spam' });

    // Admin removes reported post
    const modRes = await request(app)
      .patch(`/api/admin/reports/${repRes.body.report.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ status: 'removed', removeTarget: true });
    expect(modRes.status).toBe(200);
    expect(modRes.body.report.status).toBe('removed');

    const deletedPost = await testDb.prisma.post.findUnique({ where: { id: postRes.body.post.id } });
    expect(deletedPost.deletedAt).toBeTruthy();

    const stats = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(stats.status).toBe(200);
    expect(stats.body.recentAuditLogs.some((l) => l.action === 'ADMIN_REPORT_REMOVED')).toBe(true);
  });
});
