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

describe('Hi Six Emotion Activities & Emotions Index', () => {
  it('creates directed and mindfulness Feels, strips XSS, and computes weighted Emotions Index', async () => {
    const alice = await createUser('alice@feeltok.test', 'alice');
    const bob = await createUser('bob@feeltok.test', 'bob');

    // Directed Feel (appreciation = weight 5) with XSS attempt
    const sendRes = await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({
        emotion: 'appreciation',
        recipientId: bob.user.id,
        message: '<script>alert(1)</script>Really appreciate your help!'
      });
    expect(sendRes.status).toBe(201);
    expect(sendRes.body.activity.message).not.toContain('<script>');

    // Personal mindfulness check-in (mindfulness = weight 4)
    const mindRes = await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'mindfulness', message: 'Deep breath' });
    expect(mindRes.status).toBe(201);

    // Alice's Emotions Index: 5 + 4 = 9
    const idxRes = await request(app)
      .get('/api/emotions/index')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(idxRes.status).toBe(200);
    expect(idxRes.body.index.score).toBe(9);
    expect(idxRes.body.index.trends.days7.score).toBe(9);
    expect(idxRes.body.index.trends.days30.score).toBe(9);
    expect(idxRes.body.index.breakdown).toHaveLength(6);

    // Bob received appreciation -> score 5 + notification created
    const bobIdx = await request(app)
      .get('/api/emotions/index/bob')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(bobIdx.status).toBe(200);
    expect(bobIdx.body.index.receivedScore).toBe(5);

    const bobNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${bob.accessToken}`);
    expect(bobNotifs.body.items.some((n) => n.type === 'feel')).toBe(true);
  });

  it('blocks sending Feels or viewing Emotions Index when users block each other', async () => {
    const alice = await createUser('a@feeltok.test', 'alice_b');
    const bob = await createUser('b@feeltok.test', 'bob_b');

    await request(app)
      .post(`/api/blocks/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);

    const blockedSend = await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'love', recipientId: bob.user.id, message: 'Hi' });
    expect(blockedSend.status).toBe(403);

    const blockedIdx = await request(app)
      .get('/api/emotions/index/bob_b')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(blockedIdx.status).toBe(404);
  });
});
