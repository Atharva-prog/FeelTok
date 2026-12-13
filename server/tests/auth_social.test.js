import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { startTestDatabase } from './setupTestDb.js';

let testDb;
let app;

beforeAll(async () => {
  testDb = await startTestDatabase();
  app = createApp();
});

beforeEach(async () => {
  await testDb.reset();
});

afterAll(async () => {
  await testDb.close();
});

async function registerUser(overrides = {}) {
  const payload = {
    email: overrides.email || 'alice@feeltok.test',
    password: overrides.password || 'StrongPass123!',
    handle: overrides.handle || 'alice_vibe',
    displayName: overrides.displayName || 'Alice'
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { res, payload };
}

describe('Auth, Profiles, Follows, Blocks, and Reports API', () => {
  it('returns healthy status from GET /api/health and sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('registers, logs in, rotates refresh tokens, and detects refresh token reuse', async () => {
    const { res: regRes } = await registerUser();
    expect(regRes.status).toBe(201);
    expect(regRes.body.accessToken).toBeTruthy();
    expect(regRes.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const firstRefresh = regRes.body.refreshToken;

    // Rotate once (valid)
    const rot1 = await request(app)
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', 'feeltok-refresh')
      .send({ refreshToken: firstRefresh });
    expect(rot1.status).toBe(200);
    expect(rot1.body.refreshToken).not.toBe(firstRefresh);
    const secondRefresh = rot1.body.refreshToken;

    // Reuse firstRefresh -> must fail and revoke entire token family!
    const reuse = await request(app)
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', 'feeltok-refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error).toBe('REFRESH_TOKEN_REUSE');

    // SecondRefresh must now also be revoked!
    const afterReuse = await request(app)
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', 'feeltok-refresh')
      .send({ refreshToken: secondRefresh });
    expect(afterReuse.status).toBe(401);

    const audit = await testDb.prisma.auditLog.findFirst({
      where: { action: 'SECURITY_REFRESH_TOKEN_REUSE' }
    });
    expect(audit).toBeTruthy();
  });

  it('requires CSRF header when refreshing with cookie only and supports logout', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      email: 'cookie@feeltok.test',
      password: 'StrongPass123!',
      handle: 'cookie_user',
      displayName: 'Cookie User'
    });

    const noCsrf = await agent.post('/api/auth/refresh').send({});
    expect(noCsrf.status).toBe(403);

    const withCsrf = await agent
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', 'feeltok-refresh')
      .send({});
    expect(withCsrf.status).toBe(200);

    const out = await agent.post('/api/auth/logout').send({});
    expect(out.status).toBe(200);
  });

  it('enforces login rate limiting when enabled', async () => {
    await registerUser();
    for (let i = 0; i < 5; i++) {
      const r = await request(app)
        .post('/api/auth/login')
        .set('X-Test-Ratelimit', 'true')
        .send({ email: 'alice@feeltok.test', password: 'WrongPassword!' });
      expect(r.status).toBe(401);
    }
    const blocked = await request(app)
      .post('/api/auth/login')
      .set('X-Test-Ratelimit', 'true')
      .send({ email: 'alice@feeltok.test', password: 'WrongPassword!' });
    expect(blocked.status).toBe(429);
  });

  it('updates profile, saves min 3 interests, follows, blocks, and reports', async () => {
    const { res: aliceReg } = await registerUser({
      email: 'a@feeltok.test',
      handle: 'alice',
      displayName: 'Alice'
    });
    const { res: bobReg } = await registerUser({
      email: 'b@feeltok.test',
      handle: 'bob',
      displayName: 'Bob'
    });

    const aliceToken = aliceReg.body.accessToken;
    const bobToken = bobReg.body.accessToken;
    const bobId = bobReg.body.user.id;

    // Interests min 3
    const badInt = await request(app)
      .put('/api/users/me/interests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ vibes: ['calm', 'cozy'] });
    expect(badInt.status).toBe(400);

    const okInt = await request(app)
      .put('/api/users/me/interests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ vibes: ['calm', 'cozy', 'happy'] });
    expect(okInt.status).toBe(200);
    expect(okInt.body.interests).toHaveLength(3);

    // Update story-based profile fields with XSS attempt
    const profRes = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        story: '<b>Kindness</b> is my superpower',
        relationshipRole: 'Teacher',
        heroEmotion: 'gratitude'
      });
    expect(profRes.status).toBe(200);
    expect(profRes.body.profile.story).toBe('Kindness is my superpower');
    expect(profRes.body.profile.relationshipRole).toBe('Teacher');
    expect(profRes.body.profile.heroEmotion).toBe('gratitude');

    // Follow Bob
    const follow = await request(app)
      .post(`/api/follows/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(follow.status).toBe(201);
    expect(follow.body.followersCount).toBe(1);

    // Block Bob -> removes follow and prevents follow/profile view
    const block = await request(app)
      .post(`/api/blocks/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(block.status).toBe(201);

    const blockedFollow = await request(app)
      .post(`/api/follows/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(blockedFollow.status).toBe(403);

    const hiddenProfile = await request(app)
      .get('/api/users/alice')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(hiddenProfile.status).toBe(404);

    // Report Bob
    const report = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ targetType: 'user', targetId: bobId, reason: 'Harassment in comments' });
    expect(report.status).toBe(201);
    expect(report.body.report.status).toBe('pending');
  });
});
