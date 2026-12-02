const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../server');
const { db } = require('../services/database');
const userId = 'f4d3c2b1-a098-7654-3210-fedcba987654';
const otherUserId = 'a4d3c2b1-a098-7654-3210-fedcba987654';

test('health endpoint reports service status', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
});
test('moods endpoint returns configured moods', async () => {
  const response = await request(app).get('/api/moods');
  assert.equal(response.status, 200);
  assert.ok(response.body.some(mood => mood.id === 'happy'));
});
test('recommendations reject unknown moods', async () => {
  const response = await request(app).get('/api/recommendations/not-a-real-mood');
  assert.equal(response.status, 404);
});
test('favorites are scoped to a browser identity and persist in SQLite', async () => {
  db.prepare('DELETE FROM favorites WHERE owner_id IN (?, ?)').run(userId, otherUserId);
  const created = await request(app).post('/api/favorites').set('X-VibeVerse-User', userId).send({ title: 'Test track', type: 'music', detail: 'Test artist', url: 'https://example.com' });
  assert.equal(created.status, 201);
  const own = await request(app).get('/api/favorites').set('X-VibeVerse-User', userId);
  const other = await request(app).get('/api/favorites').set('X-VibeVerse-User', otherUserId);
  assert.equal(own.body.length, 1);
  assert.equal(other.body.length, 0);
  const removed = await request(app).delete(`/api/favorites/${created.body.id}`).set('X-VibeVerse-User', userId);
  assert.equal(removed.status, 200);
});
test('favorites validate payloads and reject duplicate items', async () => {
  const invalid = await request(app).post('/api/favorites').set('X-VibeVerse-User', userId).send({ title: '', type: 'music' });
  assert.equal(invalid.status, 400);
  const payload = { title: 'Duplicate test', type: 'movie', url: 'https://example.com' };
  const first = await request(app).post('/api/favorites').set('X-VibeVerse-User', userId).send(payload);
  const duplicate = await request(app).post('/api/favorites').set('X-VibeVerse-User', userId).send(payload);
  assert.equal(first.status, 201);
  assert.equal(duplicate.status, 409);
  db.prepare('DELETE FROM favorites WHERE owner_id = ? AND title = ?').run(userId, payload.title);
});
test('favorites require a valid anonymous user ID', async () => {
  const response = await request(app).get('/api/favorites');
  assert.equal(response.status, 400);
});
