const express = require('express');
const rateLimit = require('express-rate-limit');
const { searchByBloodGroup, searchWithAISummary } = require('../controllers/searchController');

const router = express.Router();

// AI summary calls hit an external API — keep this a bit tighter
const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 20 });

router.get('/', searchByBloodGroup);
router.post('/summary', aiLimiter, searchWithAISummary);

module.exports = router;
