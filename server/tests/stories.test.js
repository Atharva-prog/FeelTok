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
    const login = await request(app).post('/api/auth/login').send({
      email,
      password: 'StrongPass123!'
    });
    return login.body;
  }
  return res.body;
}

describe('Curated Hi Six Stories Feed & Admin Publishing', () => {
  it('enforces admin-only story authoring, filters by emotion, and serves Daily Story', async () => {
    const user = await createUser('s_user@feeltok.test', 's_user');
    const admin = await createUser('s_admin@feeltok.test', 's_admin', 'admin');

    // Regular user cannot create a curated story
    const forbidden = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        title: 'Unauthorized Story',
        body: 'This should be blocked by RBAC.',
        emotion: 'love',
        status: 'published'
      });
    expect(forbidden.status).toBe(403);

    // Admin creates a draft story (with XSS attempt)
    const draftRes = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        title: '<script>x()</script>The Gift of Apology',
        body: 'An honest apology opens the door to peace and healing.',
        emotion: 'apology',
        status: 'draft'
      });
    expect(draftRes.status).toBe(201);
    expect(draftRes.body.story.title).not.toContain('<script>');
    const draftId = draftRes.body.story.id;

    // Draft is hidden from public list
    const beforePub = await request(app).get('/api/stories');
    expect(beforePub.status).toBe(200);
    expect(beforePub.body.items).toHaveLength(0);

    // Admin publishes it
    const pubRes = await request(app)
      .post(`/api/stories/${draftId}/publish`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.story.status).toBe('published');

    // Public list & emotion filter & daily story return it
    const afterPub = await request(app).get('/api/stories?emotion=apology');
    expect(afterPub.body.items).toHaveLength(1);
    const daily = await request(app).get('/api/stories/daily');
    expect(daily.body.story.id).toBe(draftId);

    // Admin unpublishes -> removed from public list and AuditLog written
    await request(app)
      .post(`/api/stories/${draftId}/unpublish`)
      .set('Authorization', `Bearer ${admin.accessToken}`);

    const afterUnpub = await request(app).get('/api/stories');
    expect(afterUnpub.body.items).toHaveLength(0);

    const logs = await testDb.prisma.auditLog.findMany({
      where: { action: { startsWith: 'ADMIN_STORY_' } }
    });
    expect(logs.length).toBeGreaterThanOrEqual(3);
  });
});
