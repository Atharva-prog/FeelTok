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
  if (role !== 'user') {
    await testDb.prisma.user.update({
      where: { id: res.body.user.id },
      data: { role }
    });
    const login = await request(app).post('/api/auth/login').send({
      email,
      password: 'StrongPass123!'
    });
    return login.body;
  }
  return res.body;
}

describe('Super Admin Panel, User Suspension/Ban & Activity Monitoring', () => {
  it('supports super_admin user search, detail, suspension across REST/login/socket, and unsuspend', async () => {
    const superAdmin = await createUser('sa@feeltok.test', 'super_adm', 'super_admin');
    const target = await createUser('target@feeltok.test', 'target_u');

    // User list & search
    const usersRes = await request(app)
      .get('/api/admin/users?q=target_u')
      .set('Authorization', `Bearer ${superAdmin.accessToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.items).toHaveLength(1);

    // User detail
    const detailRes = await request(app)
      .get(`/api/admin/users/${target.user.id}`)
      .set('Authorization', `Bearer ${superAdmin.accessToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.emotionIndex).toBeTruthy();

    // Suspend target user
    const susRes = await request(app)
      .patch(`/api/admin/users/${target.user.id}/status`)
      .set('Authorization', `Bearer ${superAdmin.accessToken}`)
      .send({ status: 'suspended', reason: 'Spam behavior', durationHours: 24 });
    expect(susRes.status).toBe(200);
    expect(susRes.body.user.status).toBe('suspended');

    // Target's existing JWT is rejected on REST API
    const restBlocked = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${target.accessToken}`);
    expect(restBlocked.status).toBe(403);
    expect(restBlocked.body.error).toBe('ACCOUNT_SUSPENDED');

    // Target login is rejected
    const loginBlocked = await request(app).post('/api/auth/login').send({
      email: 'target@feeltok.test',
      password: 'StrongPass123!'
    });
    expect(loginBlocked.status).toBe(403);

    // Target socket handshake is rejected
    await expect(
      new Promise((resolve, reject) => {
        const s = createSocketClient(baseUrl, {
          auth: { token: target.accessToken },
          transports: ['websocket']
        });
        s.on('connect', () => {
          s.disconnect();
          resolve('connected');
        });
        s.on('connect_error', reject);
      })
    ).rejects.toBeTruthy();

    // Unsuspend -> login works again & audit logs recorded
    const unsusRes = await request(app)
      .patch(`/api/admin/users/${target.user.id}/status`)
      .set('Authorization', `Bearer ${superAdmin.accessToken}`)
      .send({ status: 'active' });
    expect(unsusRes.status).toBe(200);

    const loginRestored = await request(app).post('/api/auth/login').send({
      email: 'target@feeltok.test',
      password: 'StrongPass123!'
    });
    expect(loginRestored.status).toBe(200);

    const logs = await testDb.prisma.auditLog.findMany({
      where: { action: { in: ['ADMIN_USER_SUSPEND', 'ADMIN_USER_UNSUSPEND'] } }
    });
    expect(logs).toHaveLength(2);
  });

  it('returns DAU/emotion stats, activity monitor feed, and moderates posts & groups', async () => {
    const admin = await createUser('adm2@feeltok.test', 'adm2', 'admin');
    const u1 = await createUser('u1@feeltok.test', 'u1_act');
    const u2 = await createUser('u2@feeltok.test', 'u2_act');

    const postRes = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${u1.accessToken}`)
      .send({ caption: 'Testing admin post removal', vibe: 'calm', emotion: 'love' });

    const grpRes = await request(app)
      .post('/api/conversations/groups')
      .set('Authorization', `Bearer ${u1.accessToken}`)
      .send({ name: 'Moderation Group', memberIds: [u2.user.id] });

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.charts.daily).toHaveLength(7);
    expect(statsRes.body.charts.emotionsDistribution).toHaveLength(6);

    const actRes = await request(app)
      .get('/api/admin/activity')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.items.length).toBeGreaterThanOrEqual(3);

    const delPost = await request(app)
      .delete(`/api/admin/posts/${postRes.body.post.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(delPost.status).toBe(200);

    const delGroup = await request(app)
      .delete(`/api/admin/groups/${grpRes.body.conversation.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(delGroup.status).toBe(200);
  });
});
