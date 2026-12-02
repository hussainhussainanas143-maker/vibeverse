const express = require('express');
const { z } = require('zod');
const { db } = require('../services/database');
const router = express.Router();

const ownerSchema = z.string().uuid();
const favoriteSchema = z.object({
  title: z.string().trim().min(1).max(120),
  type: z.enum(['music', 'movie']),
  detail: z.string().trim().max(240).optional().default(''),
  url: z.string().url().max(500).refine(value => ['http:', 'https:'].includes(new URL(value).protocol), 'Only HTTP and HTTPS links are allowed').optional().default('')
}).strict();
function getOwner(req, res) {
  const parsed = ownerSchema.safeParse(req.get('x-vibeverse-user'));
  if (!parsed.success) { res.status(400).json({ error: 'A valid VibeVerse user ID is required. Refresh the page and try again.' }); return null; }
  return parsed.data;
}

router.get('/', (req, res) => {
  const owner = getOwner(req, res); if (!owner) return;
  const favorites = db.prepare('SELECT id, title, type, detail, url, created_at AS createdAt FROM favorites WHERE owner_id = ? ORDER BY created_at DESC, id DESC').all(owner);
  res.json(favorites);
});
router.post('/', (req, res) => {
  const owner = getOwner(req, res); if (!owner) return;
  const parsed = favoriteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid favorite data' });
  const item = parsed.data;
  try {
    const result = db.prepare('INSERT INTO favorites (owner_id, title, type, detail, url) VALUES (?, ?, ?, ?, ?)').run(owner, item.title, item.type, item.detail, item.url);
    res.status(201).json(db.prepare('SELECT id, title, type, detail, url, created_at AS createdAt FROM favorites WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Already in your favorites' });
    throw error;
  }
});
router.delete('/:id', (req, res) => {
  const owner = getOwner(req, res); if (!owner) return;
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid favorite ID' });
  const result = db.prepare('DELETE FROM favorites WHERE id = ? AND owner_id = ?').run(id, owner);
  if (!result.changes) return res.status(404).json({ error: 'Favorite not found' });
  res.json({ message: 'Favorite removed' });
});
module.exports = router;
