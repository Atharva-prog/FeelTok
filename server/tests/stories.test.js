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

describe('Disabled Stories Endpoints', () => {
  it('returns 404 for /api/stories endpoints since stories feature is removed from backend', async () => {
    const resList = await request(app).get('/api/stories');
    expect(resList.status).toBe(404);

    const resDaily = await request(app).get('/api/stories/daily');
    expect(resDaily.status).toBe(404);
  });
});
