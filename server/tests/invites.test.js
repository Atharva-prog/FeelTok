import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { startTestDatabase } from './setupTestDb.js';

let testDb;
let app;
let prevInviteOnly;

beforeAll(async () => {
  testDb = await startTestDatabase();
  app = createApp();
});

beforeEach(async () => {
  prevInviteOnly = process.env.INVITE_ONLY;
  await testDb.reset();
});

afterEach(() => {
  if (prevInviteOnly === undefined) {
    delete process.env.INVITE_ONLY;
  } else {
    process.env.INVITE_ONLY = prevInviteOnly;
  }
});

afterAll(async () => {
  await testDb.close();
});

describe('Invite-Only Onboarding & Invite-a-Friend', () => {
  it('bootstraps first admin, enforces invite code when INVITE_ONLY=true, and tracks invite acceptance', async () => {
    process.env.INVITE_ONLY = 'true';

    // First user bootstraps as admin without an invite code
    const adminRes = await request(app).post('/api/auth/register').send({
      email: 'firstadmin@feeltok.test',
      password: 'StrongPass123!',
      handle: 'first_admin',
      displayName: 'First Admin'
    });
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.user.role).toBe('admin');

    // Second registration without invite code is rejected
    const blockedReg = await request(app).post('/api/auth/register').send({
      email: 'stranger@feeltok.test',
      password: 'StrongPass123!',
      handle: 'stranger',
      displayName: 'Stranger'
    });
    expect(blockedReg.status).toBe(403);
    expect(blockedReg.body.error).toBe('INVITE_REQUIRED');

    // Admin generates an invite
    const invRes = await request(app)
      .post('/api/invites')
      .set('Authorization', `Bearer ${adminRes.body.accessToken}`)
      .send({ email: 'friend@feeltok.test' });
    expect(invRes.status).toBe(201);
    const code = invRes.body.invite.code;
    expect(invRes.body.invite.shareUrl).toContain(code);

    // Public validation succeeds
    const valRes = await request(app).get(`/api/invites/validate/${code}`);
    expect(valRes.status).toBe(200);
    expect(valRes.body.valid).toBe(true);

    // Wrong email for targeted invite fails
    const wrongEmail = await request(app).post('/api/auth/register').send({
      email: 'other@feeltok.test',
      password: 'StrongPass123!',
      handle: 'other_user',
      displayName: 'Other',
      inviteCode: code
    });
    expect(wrongEmail.status).toBe(403);

    // Invited friend registers successfully and marks invite accepted
    const friendRes = await request(app).post('/api/auth/register').send({
      email: 'friend@feeltok.test',
      password: 'StrongPass123!',
      handle: 'friend_user',
      displayName: 'Friend User',
      inviteCode: code
    });
    expect(friendRes.status).toBe(201);
    expect(friendRes.body.user.role).toBe('user');

    // Reusing accepted invite fails
    const reuseRes = await request(app).post('/api/auth/register').send({
      email: 'friend2@feeltok.test',
      password: 'StrongPass123!',
      handle: 'friend_two',
      displayName: 'Friend Two',
      inviteCode: code
    });
    expect(reuseRes.status).toBe(400);

    // Admin receives invite_accepted notification
    const notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminRes.body.accessToken}`);
    expect(notifs.body.items.some((n) => n.type === 'invite_accepted')).toBe(true);
  });

  it('enforces per-user invite quota and rate limiting', async () => {
    process.env.INVITE_ONLY = 'false';
    const userRes = await request(app).post('/api/auth/register').send({
      email: 'inviter@feeltok.test',
      password: 'StrongPass123!',
      handle: 'inviter_one',
      displayName: 'Inviter'
    });
    const token = userRes.body.accessToken;

    for (let i = 0; i < 10; i += 1) {
      const r = await request(app)
        .post('/api/invites')
        .set('Authorization', `Bearer ${token}`)
        .send({});
      expect(r.status).toBe(201);
    }

    const eleventh = await request(app)
      .post('/api/invites')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(eleventh.status).toBe(400);
    expect(eleventh.body.error).toBe('INVITE_LIMIT_REACHED');
  });
});
