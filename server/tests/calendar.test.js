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

describe('Emotions Block & Happiness Calendar', () => {
  it('saves daily check-ins, computes Emotions Block streak, and returns month calendar', async () => {
    const alice = await createUser('cal@feeltok.test', 'cal_alice');
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);

    const checkin = await request(app)
      .post('/api/calendar/checkin')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({
        date: today,
        emotion: 'gratitude',
        note: '<b>Thankful</b> for family dinner'
      });
    expect(checkin.status).toBe(201);
    expect(checkin.body.checkin.note).toBe('Thankful for family dinner');

    await request(app)
      .post('/api/emotions/activities')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ emotion: 'mindfulness', message: 'Morning walk' });

    const blockRes = await request(app)
      .get('/api/emotions/block?period=weekly')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.block.streak).toBeGreaterThanOrEqual(1);
    expect(blockRes.body.block.totalGiven).toBe(1);

    const calRes = await request(app)
      .get(`/api/calendar?month=${month}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(calRes.status).toBe(200);
    expect(calRes.body.month).toBe(month);

    const todayEntry = calRes.body.days.find((d) => d.date === today);
    expect(todayEntry.dominantEmotion).toBe('gratitude');
    expect(todayEntry.color).toBe('#FACC15');
    expect(todayEntry.activityCount).toBe(1);
  });
});
