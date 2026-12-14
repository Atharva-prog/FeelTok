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

describe('Platforms to Spread Smiles (/api/share)', () => {
  it('serves shareable Feel cards to participants and hides private Feels from outsiders', async () => {
    const alice = await createUser('sh_a@feeltok.test', 'sh_alice');
    const bob = await createUser('sh_b@feeltok.test', 'sh_bob');
    const eve = await createUser('sh_e@feeltok.test', 'sh_eve');

    const feelRes = await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'gratitude', recipientId: bob.user.id, message: 'Thank you!' });
    expect(feelRes.status).toBe(201);
    const feelId = feelRes.body.activity.id;

    const bobCard = await request(app)
      .get(`/api/share/feel/${feelId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`);
    expect(bobCard.status).toBe(200);
    expect(bobCard.body.card.emotion).toBe('gratitude');

    const eveCard = await request(app)
      .get(`/api/share/feel/${feelId}`)
      .set('Authorization', `Bearer ${eve.accessToken}`);
    expect(eveCard.status).toBe(404);
  });
});
