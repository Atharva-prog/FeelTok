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

describe('Posts, Uploads, Feed, Reactions, Comments & Notifications', () => {
  it('strips XSS in captions, enforces ownership, and handles feed filters & blocks', async () => {
    const alice = await createUser('alice@feeltok.test', 'alice');
    const bob = await createUser('bob@feeltok.test', 'bob');

    // Alice creates post with XSS attempt
    const p1 = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({
        caption: '<script>evil()</script>Morning tea #cozy',
        vibe: 'cozy',
        visibility: 'public'
      });
    expect(p1.status).toBe(201);
    expect(p1.body.post.caption).not.toContain('<script>');

    // Bob creates followers-only post
    const p2 = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({
        caption: 'Only followers see this',
        vibe: 'calm',
        visibility: 'followers'
      });
    expect(p2.status).toBe(201);

    // Alice cannot edit Bob's post
    const forbiddenEdit = await request(app)
      .patch(`/api/posts/${p2.body.post.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Hacked!' });
    expect(forbiddenEdit.status).toBe(403);

    // Before following, Alice cannot see Bob's followers-only post in feed
    const feedBefore = await request(app)
      .get('/api/feed')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(feedBefore.body.items.map((i) => i.id)).not.toContain(p2.body.post.id);

    // Alice follows Bob -> sees followers-only post in following feed
    await request(app)
      .post(`/api/follows/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);

    const feedFollowing = await request(app)
      .get('/api/feed?filter=following&vibe=calm')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(feedFollowing.body.items.map((i) => i.id)).toContain(p2.body.post.id);

    // Alice reacts & comments -> Bob gets notifications
    await request(app)
      .put(`/api/posts/${p2.body.post.id}/reaction`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ type: 'sparkle' });

    await request(app)
      .post(`/api/posts/${p2.body.post.id}/comments`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ body: 'Love this vibe!' });

    const notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${bob.accessToken}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.items.length).toBeGreaterThanOrEqual(2);

    // Alice blocks Bob -> Bob's posts disappear from Alice's feed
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

  it('supports optional Hi Six emotion tagging and feed emotion filtering', async () => {
    const alice = await createUser('hisix@feeltok.test', 'hisix_user');

    const badEmotion = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Bad emotion', vibe: 'calm', emotion: 'jealousy' });
    expect(badEmotion.status).toBe(400);

    const pGratitude = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Grateful for my mentor', vibe: 'grateful', emotion: 'gratitude' });
    expect(pGratitude.status).toBe(201);
    expect(pGratitude.body.post.emotion).toBe('gratitude');

    const pLove = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Sending love to family', vibe: 'cozy', emotion: 'love' });
    expect(pLove.status).toBe(201);

    const filtered = await request(app)
      .get('/api/feed?emotion=gratitude')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].emotion).toBe('gratitude');
  });
});
