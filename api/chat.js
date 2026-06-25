const fs = require('fs');
const path = require('path');

const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-5.4-mini';
const OPENAI_API_URL = process.env.OPENAI_API_URL || 'https://api.openai.com/v1/responses';
const OPENAI_TIMEOUT_MS = parseInt(process.env.OPENAI_TIMEOUT_MS || '20000', 10);

let faqCache = null;
let trainingCache = null;

function loadJson(relativePath, fallback) {
  try {
    const filePath = path.join(process.cwd(), relativePath);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`Erreur lecture ${relativePath}:`, err.message);
    return fallback;
  }
}

function getFaqData() {
  if (!faqCache) {
    faqCache = loadJson('server/data/faq.json', []);
  }
  return faqCache;
}

function getTrainingData() {
  if (!trainingCache) {
    trainingCache = loadJson('server/data/chatbot-training-70.json', []);
  }
  return trainingCache;
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, '')
    .trim();
}

function calculateSimilarity(str1, str2) {
  const normalized1 = normalizeText(str1);
  const normalized2 = normalizeText(str2);

  if (!normalized1 || !normalized2) return 0;
  if (normalized1 === normalized2) return 1;
  if (normalized1.includes(normalized2) || normalized2.includes(normalized1)) return 0.8;

  const words1 = new Set(normalized1.split(/\s+/).filter(Boolean));
  const words2 = new Set(normalized2.split(/\s+/).filter(Boolean));
  const common = [...words1].filter((word) => words2.has(word));

  return common.length / Math.max(words1.size, words2.size);
}

function findBestAnswer(message) {
  let bestMatch = null;
  let highestScore = 0.5;

  getFaqData().forEach((item) => {
    const candidates = [item.question, ...(Array.isArray(item.synonymes) ? item.synonymes : [])];
    candidates.forEach((candidate) => {
      const score = calculateSimilarity(message, candidate);
      if (score > highestScore) {
        highestScore = score;
        bestMatch = item;
      }
    });
  });

  return {
    answer: bestMatch?.response || null,
    question: bestMatch?.question || '',
    confidence: highestScore,
    found: Boolean(bestMatch)
  };
}

function findRelevantTrainingEntries(message, limit = 8) {
  const trainingData = getTrainingData();
  if (!Array.isArray(trainingData) || trainingData.length === 0) return [];

  return trainingData
    .map((item) => {
      const candidates = [item.question, ...(Array.isArray(item.synonymes) ? item.synonymes : [])];
      const score = Math.max(...candidates.map((candidate) => calculateSimilarity(message, candidate)));
      return { item, score };
    })
    .filter((entry) => entry.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];

  return history
    .filter((item) => item && typeof item.content === 'string' && typeof item.role === 'string')
    .filter((item) => item.role === 'user' || item.role === 'assistant')
    .slice(-8)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 1500)
    }))
    .filter((item) => item.content);
}

function getChatbotContext(message) {
  const faqSummary = getFaqData()
    .slice(0, 15)
    .map((item) => `- ${item.question}: ${item.response}`)
    .join('\n');

  const trainingSummary = findRelevantTrainingEntries(message)
    .map((item) => `- ${item.question}: ${item.response}`)
    .join('\n');

  return [
    "Tu es l'assistant officiel du portfolio de Ir Frumence.",
    'Reponds toujours en francais, de facon naturelle, claire et professionnelle.',
    "Ne pretends jamais connaitre des informations qui ne sont pas dans le contexte.",
    "Si une information n'est pas confirmee, dis-le honnetement puis propose le contact.",
    '',
    'Informations principales:',
    'Nom: Ir Frumence',
    'Titre: Administrateur Reseaux et Developpeur Full Stack',
    'Contact email: rogerfrumence@gmail.com',
    'Contact telephone: +243 847649171',
    'Localisation: Kolwezi - RDC',
    '',
    'FAQ de reference:',
    faqSummary || '- Aucune FAQ disponible.',
    '',
    'Base de reponses complementaires:',
    trainingSummary || '- Aucune entree complementaire pertinente.',
    '',
    "Si la question depasse le perimetre du portfolio, explique brievement la limite puis propose de contacter Ir Frumence."
  ].join('\n');
}

function extractResponseText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (!Array.isArray(data?.output)) return '';

  const parts = [];
  for (const item of data.output) {
    if (!Array.isArray(item?.content)) continue;
    for (const content of item.content) {
      if (content?.type === 'output_text' && typeof content.text === 'string') {
        parts.push(content.text);
      }
    }
  }

  return parts.join('\n').trim();
}

async function askOpenAI(message, history, faqResult) {
  const apiKey = process.env.OPENAI_API_KEY || '';
  if (!apiKey) {
    return { ok: false, reason: 'missing_api_key' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);
  const safeHistory = normalizeHistory(history);
  const faqHint = faqResult?.found
    ? `Reference FAQ potentielle:\nQuestion proche: ${faqResult.question}\nReponse FAQ: ${faqResult.answer}`
    : "Aucune correspondance FAQ fiable n'a ete trouvee.";

  const input = [
    {
      role: 'system',
      content: [{ type: 'input_text', text: getChatbotContext(message) }]
    },
    ...safeHistory.map((item) => ({
      role: item.role,
      content: [{ type: 'input_text', text: item.content }]
    })),
    {
      role: 'user',
      content: [{ type: 'input_text', text: `${faqHint}\n\nQuestion utilisateur: ${message}` }]
    }
  ];

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        reasoning: { effort: 'medium' },
        max_output_tokens: 500,
        input
      })
    });

    clearTimeout(timeout);

    if (!response.ok) {
      return {
        ok: false,
        reason: 'api_error',
        status: response.status,
        errorText: await response.text()
      };
    }

    const text = extractResponseText(await response.json());
    return text ? { ok: true, text } : { ok: false, reason: 'empty_output' };
  } catch (err) {
    clearTimeout(timeout);
    return {
      ok: false,
      reason: err.name === 'AbortError' ? 'timeout' : 'request_failed',
      errorText: err.message
    };
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const { message, history } = req.body || {};

  if (!message || typeof message !== 'string' || message.trim() === '') {
    return res.status(400).json({
      error: 'Le champ "message" est requis',
      response: "Je n'ai pas compris votre message."
    });
  }

  if (message.length > 500) {
    return res.status(400).json({
      error: 'Message trop long (max 500 caracteres)',
      response: 'Votre message est trop long.'
    });
  }

  const faqResult = findBestAnswer(message);
  const aiResult = await askOpenAI(message, history, faqResult);
  const fallbackResponse = faqResult.found
    ? faqResult.answer
    : "Je n'ai pas trouve de reponse fiable pour le moment. Vous pouvez reformuler votre question ou contacter directement Ir Frumence.";

  return res.status(200).json({
    response: aiResult.ok ? aiResult.text : fallbackResponse,
    confidence: aiResult.ok ? 100 : Math.round(faqResult.confidence * 100),
    found: aiResult.ok ? true : faqResult.found,
    source: aiResult.ok ? 'openai' : 'faq',
    model: aiResult.ok ? OPENAI_MODEL : null
  });
};
