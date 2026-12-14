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

async function createUser(email, handle) {
  const res = await request(app).post('/api/auth/register').send({
    email,
    password: 'StrongPass123!',
    handle,
    displayName: handle
  });
  return res.body;
}

describe('Feed, Uploads & Disabled Post Creation', () => {
  it('disables POST /api/posts while keeping feed & block filtering functional', async () => {
    const alice = await createUser('alice@feeltok.test', 'alice');
    const bob = await createUser('bob@feeltok.test', 'bob');

    // POST /api/posts is removed
    const createAttempt = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Should be disabled', vibe: 'calm', visibility: 'public' });
    expect(createAttempt.status).toBe(404);

    // Existing feed endpoint still enforces visibility and blocks
    const seededPost = await testDb.prisma.post.create({
      data: {
        authorId: bob.user.id,
        caption: 'Only followers see this',
        vibe: 'calm',
        emotion: 'gratitude',
        visibility: 'followers'
      }
    });

    const feedBefore = await request(app)
      .get('/api/feed')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(feedBefore.body.items.map((i) => i.id)).not.toContain(seededPost.id);

    await request(app)
      .post(`/api/follows/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);

    const feedFollowing = await request(app)
      .get('/api/feed?filter=following&emotion=gratitude')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(feedFollowing.body.items.map((i) => i.id)).toContain(seededPost.id);

    await request(app)
      .post(`/api/blocks/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);

    const feedAfterBlock = await request(app)
      .get('/api/feed')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(feedAfterBlock.body.items.some((i) => i.authorId === bob.user.id)).toBe(false);
  });

  it('signs and validates image uploads with type and 5MB size limits', async () => {
    const alice = await createUser('u@feeltok.test', 'uploader');

    const badType = await request(app)
      .post('/api/uploads/sign')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ contentType: 'text/html', sizeBytes: 100 });
    expect(badType.status).toBe(400);

    const tooBig = await request(app)
      .post('/api/uploads/sign')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ contentType: 'image/png', sizeBytes: 6 * 1024 * 1024 });
    expect(tooBig.status).toBe(400);

    const signed = await request(app)
      .post('/api/uploads/sign')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ contentType: 'image/png', sizeBytes: 1024 });
    expect(signed.status).toBe(200);
    expect(signed.body.uploadUrl).toContain('/api/uploads/local/');
  });
});
