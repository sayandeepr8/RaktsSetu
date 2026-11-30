const asyncHandler = require('express-async-handler');
const {
  chatWithAssistant,
  answerFAQ,
  parseSearchIntent,
} = require('../utils/geminiService');
const { findFacilities } = require('./searchController');

// @desc    Free-form chat with the Claude-powered assistant.
//          If the message looks like a search ("find O+ near me"), Claude
//          extracts intent, we run a real DB search, and Claude summarizes
//          the grounded results back to the user.
// @route   POST /api/chat
// @access  Public (works better logged in — can use saved location/blood group)
const chat = asyncHandler(async (req, res) => {
  const { message, history, latitude, longitude, language } = req.body;

  if (!message || typeof message !== 'string') {
    res.status(400);
    throw new Error('message is required');
  }

  // Try to detect a location-based blood search intent
  const intent = await parseSearchIntent(message);

  let context = null;
  if (intent.bloodGroup && latitude !== undefined && longitude !== undefined) {
    const results = await findFacilities({
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      bloodGroup: intent.bloodGroup,
      radiusKm: intent.radiusKmHint || 25,
      includeHospitals: intent.wantsHospital !== false,
      includeBloodBanks: intent.wantsBloodBank !== false,
    });
    context = { searchResults: results.slice(0, 8), detectedIntent: intent };
  }

  const reply = await chatWithAssistant(history || [], message, context);

  res.json({
    success: true,
    reply,
    detectedIntent: intent,
    groundedResults: context ? context.searchResults : null,
  });
});

// @desc    Answer a standalone healthcare/blood-donation FAQ
// @route   POST /api/chat/faq
// @access  Public
const faq = asyncHandler(async (req, res) => {
  const { question, language } = req.body;
  if (!question) {
    res.status(400);
    throw new Error('question is required');
  }
  const answer = await answerFAQ(question, language || 'en');
  res.json({ success: true, answer });
});

module.exports = { chat, faq };
