const express = require('express');
const { readData } = require('../services/data');
const router = express.Router();
router.get('/', (req, res, next) => {
  try { res.set('Cache-Control', 'public, max-age=3600').json(readData('moods.json')); }
  catch (error) { next(error); }
});
module.exports = router;
