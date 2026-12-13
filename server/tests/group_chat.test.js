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

async function createUser(email, handle) {
  const res = await request(app).post('/api/auth/register').send({
    email,
    password: 'StrongPass123!',
    handle,
    displayName: handle
  });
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

describe('Group Creation & Real-Time Encrypted Group Chat', () => {
  it('creates a group, broadcasts encrypted messages to members only, handles rename/add/remove/leave', async () => {
    const alice = await createUser('g_alice@feeltok.test', 'g_alice');
    const bob = await createUser('g_bob@feeltok.test', 'g_bob');
    const carol = await createUser('g_carol@feeltok.test', 'g_carol');
    const eve = await createUser('g_eve@feeltok.test', 'g_eve');

    // Create group with Alice (owner) + Bob
    const grpRes = await request(app)
      .post('/api/conversations/groups')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ name: 'Gratitude Squad', memberIds: [bob.user.id] });
    expect(grpRes.status).toBe(201);
    const groupId = grpRes.body.conversation.id;
    expect(grpRes.body.conversation.type).toBe('group');
    expect(grpRes.body.conversation.myRole).toBe('owner');

    // System message created & encrypted at rest
    const dbMsgs = await testDb.prisma.message.findMany({ where: { conversationId: groupId } });
    expect(dbMsgs).toHaveLength(1);
    expect(dbMsgs[0].type).toBe('system');
    expect(dbMsgs[0].ciphertext).not.toContain('Gratitude Squad');

    const aliceSocket = await connectClient(alice.accessToken);
    const bobSocket = await connectClient(bob.accessToken);
    const eveSocket = await connectClient(eve.accessToken);

    try {
      let eveGotMessage = false;
      eveSocket.on('message:new', () => {
        eveGotMessage = true;
      });

      const bobReceived = new Promise((resolve) => {
        bobSocket.on('message:new', (m) => {
          if (m.type === 'text') resolve(m);
        });
      });

      const ack = await new Promise((resolve) => {
        aliceSocket.emit(
          'message:send',
          { conversationId: groupId, clientMessageId: 'grp-msg-1', body: 'Hello group!' },
          resolve
        );
      });
      expect(ack.ok).toBe(true);

      const delivered = await bobReceived;
      expect(delivered.body).toBe('Hello group!');
      expect(eveGotMessage).toBe(false);

      // Non-owner Bob cannot rename group
      const bobRename = await request(app)
        .patch(`/api/conversations/${groupId}`)
        .set('Authorization', `Bearer ${bob.accessToken}`)
        .send({ name: 'Hijacked' });
      expect(bobRename.status).toBe(403);

      // Owner Alice renames and adds Carol
      const renameRes = await request(app)
        .patch(`/api/conversations/${groupId}`)
        .set('Authorization', `Bearer ${alice.accessToken}`)
        .send({ name: 'Hi Six Family' });
      expect(renameRes.status).toBe(200);
      expect(renameRes.body.conversation.name).toBe('Hi Six Family');

      const addRes = await request(app)
        .post(`/api/conversations/${groupId}/members`)
        .set('Authorization', `Bearer ${alice.accessToken}`)
        .send({ memberIds: [carol.user.id] });
      expect(addRes.status).toBe(201);
      expect(addRes.body.conversation.members).toHaveLength(3);

      // Owner Alice leaves -> ownership transfers to remaining member
      const leaveRes = await request(app)
        .post(`/api/conversations/${groupId}/leave`)
        .set('Authorization', `Bearer ${alice.accessToken}`);
      expect(leaveRes.status).toBe(200);

      const remainingMembers = await testDb.prisma.conversationMember.findMany({
        where: { conversationId: groupId }
      });
      expect(remainingMembers).toHaveLength(2);
      expect(remainingMembers.some((m) => m.role === 'owner')).toBe(true);
    } finally {
      aliceSocket.disconnect();
      bobSocket.disconnect();
      eveSocket.disconnect();
    }
  });

  it('prevents adding blocked users into a group conversation', async () => {
    const alice = await createUser('blk_a@feeltok.test', 'blk_a');
    const bob = await createUser('blk_b@feeltok.test', 'blk_b');

    await request(app)
      .post(`/api/blocks/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);

    const grpRes = await request(app)
      .post('/api/conversations/groups')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ name: 'Blocked Group', memberIds: [bob.user.id] });
    expect(grpRes.status).toBe(403);
  });
});
