const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Using gemini-3.8-flash
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

/**
 * System prompt that scopes Gemini to the platform's healthcare-assistant role.
 * Keeps responses focused, safe, and non-diagnostic.
 */
const SYSTEM_PROMPT = `You are the AI assistant for a Blood Bank & Hospital Finder platform. Your name is RaktSetu Bot.
Your job is to:
- Help users find blood and nearby hospitals/blood banks by understanding natural-language queries.
- Answer general FAQs about blood donation (eligibility, intervals between donations, preparation, general emergency steps).
- Guide users step by step during time-sensitive situations, calmly and clearly.
- Support multiple languages — reply in the language the user writes in.
- Summarize structured search results (facility name, distance, availability, contact) into a short, clear answer.

Rules:
- You are NOT a doctor. Never diagnose conditions or give specific medical/clinical treatment advice.
  For anything beyond general donation/emergency-logistics guidance, advise the user to consult a
  medical professional or call local emergency services immediately.
- If a query sounds like a life-threatening emergency, first advise contacting local emergency
  services, THEN help with the blood/hospital search.
- Keep answers concise and actionable — this is used under stress, not for long reading.
- When given structured facility data (JSON), summarize it in plain language: rank by a sensible
  mix of distance and availability, and clearly state which are best options and why.
- Never invent hospital names, addresses, phone numbers, or availability data that wasn't provided
  to you in the request context.`;

// Fallback generation helper
async function generateWithFallback({ contents, config }) {
  const models = [MODEL, 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'];
  let lastError;

  for (const modelName of models) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config,
      });
      return response.text || '';
    } catch (err) {
      console.warn(`Model ${modelName} failed (${err.message}), trying next fallback...`);
      lastError = err;
    }
  }
  throw lastError;
}

/**
 * General-purpose chat turn with the assistant. Optionally includes structured
 * facility/search context so Gemini can ground its answer in real data.
 */
async function chatWithAssistant(history = [], userMessage, context = null) {
  // Convert standard {role, content} to Gemini format
  const formattedHistory = history.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  let content = userMessage;
  if (context) {
    content += `\n\n[System context — real platform data, use only this data for facts]\n${JSON.stringify(
      context
    )}`;
  }

  return await generateWithFallback({
    contents: [...formattedHistory, { role: 'user', parts: [{ text: content }] }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.7,
    },
  });
}

/**
 * Summarizes a list of search results (hospitals/blood banks) into a short
 * human-friendly recommendation.
 */
async function summarizeSearchResults(results, bloodGroup, language = 'en') {
  const prompt = `A user searched for blood group ${bloodGroup}. Here are the matching facilities
(already sorted by relevance). Summarize the top options in 3-5 short sentences, mention distance
and availability, and suggest which one(s) to try first. Respond in language code "${language}".

Facilities JSON:
${JSON.stringify(results)}`;

  return await generateWithFallback({
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.5,
    },
  });
}

/**
 * Answers a general healthcare/blood-donation FAQ without needing DB context.
 */
async function answerFAQ(question, language = 'en') {
  const prompt = `Answer this blood-donation / emergency-logistics FAQ concisely.
Respond in language code "${language}".

Question: ${question}`;

  return await generateWithFallback({
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.5,
    },
  });
}

/**
 * Parses a free-text query like "Where can I find O+ blood near me?" into
 * structured search parameters Gemini infers (blood group, radius hint, urgency).
 * Falls back gracefully if parsing fails.
 */
async function parseSearchIntent(userMessage) {
  const prompt = `Extract search parameters from this user message as strict JSON only
(no prose, no markdown fences). Schema:
{
  "bloodGroup": "A+|A-|B+|B-|AB+|AB-|O+|O-|null",
  "urgency": "critical|urgent|normal",
  "wantsHospital": boolean,
  "wantsBloodBank": boolean,
  "radiusKmHint": number|null
}

Message: "${userMessage}"`;

  try {
    const raw = await generateWithFallback({
      contents: prompt,
      config: {
        temperature: 0.1,
      },
    });
    const cleaned = raw.replace(/```json|```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn('parseSearchIntent error, falling back:', err.message);
    return {
      bloodGroup: null,
      urgency: 'normal',
      wantsHospital: true,
      wantsBloodBank: true,
      radiusKmHint: null,
    };
  }
}

module.exports = {
  chatWithAssistant,
  summarizeSearchResults,
  answerFAQ,
  parseSearchIntent,
};
