const express = require('express');
const { z } = require('zod');
const { readData } = require('../services/data');
const { getRecommendations } = require('../services/liveRecommendations');
const router = express.Router();
const moodIdSchema = z.string().regex(/^[a-z-]{2,30}$/);

router.get('/:mood', async (req, res, next) => {
  try {
    const parsed = moodIdSchema.safeParse(req.params.mood.toLowerCase());
    if (!parsed.success) return res.status(400).json({ error: 'Invalid mood. Choose one of the available moods.' });
    const moodId = parsed.data;
    const mood = readData('moods.json').find(item => item.id === moodId);
    if (!mood) return res.status(404).json({ error: 'Mood not found' });

    const live = await getRecommendations(moodId);
    const filter = file => readData(file).filter(item => Array.isArray(item.moods) && item.moods.includes(moodId));
    res.set('Cache-Control', 'public, max-age=300').json({
      mood,
      movies: live.movies,
      music: live.music,
      sources: live.sources,
      quotes: filter('quotes.json'),
      activities: filter('activities.json')
    });
  } catch (error) {
    next(error);
  }
});
module.exports = router;
