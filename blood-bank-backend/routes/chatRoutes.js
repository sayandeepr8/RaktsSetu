const express = require('express');
const rateLimit = require('express-rate-limit');
const { chat, faq } = require('../controllers/chatController');

const router = express.Router();

// Protect the Anthropic API budget from abuse
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  message: { success: false, message: 'Too many AI requests, please slow down.' },
});

router.post('/', chatLimiter, chat);
router.post('/faq', chatLimiter, faq);

module.exports = router;
