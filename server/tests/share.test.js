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

describe('Platforms to Spread Smiles (/api/share)', () => {
  it('serves shareable cards for public posts and published stories while hiding private/draft items', async () => {
    const alice = await createUser('sh_a@feeltok.test', 'sh_alice');
    const admin = await createUser('sh_adm@feeltok.test', 'sh_admin', 'admin');

    const pubPost = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Spreading gratitude today!', vibe: 'happy', emotion: 'gratitude', visibility: 'public' });

    const privPost = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ caption: 'Private reflection', vibe: 'calm', visibility: 'private' });

    const storyRes = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        title: 'Smile Forward',
        body: 'One kind word can brighten someone’s entire week.',
        emotion: 'appreciation',
        status: 'published'
      });

    const pubCard = await request(app).get(`/api/share/post/${pubPost.body.post.id}`);
    expect(pubCard.status).toBe(200);
    expect(pubCard.body.card.emotion).toBe('gratitude');

    const privCard = await request(app).get(`/api/share/post/${privPost.body.post.id}`);
    expect(privCard.status).toBe(404);

    const storyCard = await request(app).get(`/api/share/story/${storyRes.body.story.id}`);
    expect(storyCard.status).toBe(200);
    expect(storyCard.body.card.title).toBe('Smile Forward');
  });
});
