const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const fs = require('fs');
const crypto = require('crypto');
const { db, init } = require('./db');

function loadLocalEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-5.4-mini';
const OPENAI_API_URL = process.env.OPENAI_API_URL || 'https://api.openai.com/v1/responses';
const OPENAI_TIMEOUT_MS = parseInt(process.env.OPENAI_TIMEOUT_MS || '20000', 10);
const ADMIN_LOGIN_MAX_ATTEMPTS = parseInt(process.env.ADMIN_LOGIN_MAX_ATTEMPTS || '5', 10);
const ADMIN_LOGIN_WINDOW_MS = parseInt(process.env.ADMIN_LOGIN_WINDOW_MS || String(15 * 60 * 1000), 10);
const ADMIN_DEFAULT_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || '';

// Gestion des clients SSE pour la synchronisation en temps rÃ©el
let sseClients = [];
function broadcastContentUpdate() {
  const data = JSON.stringify(db.data.content);
  sseClients.forEach((client) => {
    client.res.write('data: ' + data + '\n\n');
  });
}

// Charger la FAQ depuis le fichier JSON
let faqData = [];
let trainingData = [];
function loadFAQ() {
  try {
    const faqPath = path.join(__dirname, 'data', 'faq.json');
    if (fs.existsSync(faqPath)) {
      const rawData = fs.readFileSync(faqPath, 'utf8');
      faqData = JSON.parse(rawData);
      console.log(`âœ… FAQ chargÃ©e: ${faqData.length} questions`);
    }
  } catch (err) {
    console.warn('âš ï¸ Erreur chargement FAQ:', err.message);
  }
}

function loadTrainingData() {
  try {
    const trainingPath = path.join(__dirname, 'data', 'chatbot-training-70.json');
    if (fs.existsSync(trainingPath)) {
      const rawData = fs.readFileSync(trainingPath, 'utf8');
      trainingData = JSON.parse(rawData);
      console.log(`âœ… Base d'entraÃ®nement chargÃ©e: ${trainingData.length} entrÃ©es`);
    }
  } catch (err) {
    console.warn('âš ï¸ Erreur chargement base d\'entraÃ®nement:', err.message);
  }
}

// Fonctions de matching pour le chatbot
function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, '')
    .trim();
}

function calculateSimilarity(str1, str2) {
  const normalized1 = normalizeText(str1);
  const normalized2 = normalizeText(str2);

  if (normalized1 === normalized2) return 1;
  if (normalized1.includes(normalized2) || normalized2.includes(normalized1)) return 0.8;

  const words1 = new Set(normalized1.split(/\s+/));
  const words2 = new Set(normalized2.split(/\s+/));
  const common = [...words1].filter(w => words2.has(w));

  if (common.length > 0) {
    const similarity = common.length / Math.max(words1.size, words2.size);
    return Math.min(similarity, 0.99);
  }
  return 0;
}

function findBestAnswer(userQuestion) {
  let bestMatch = null;
  let highestScore = 0.5;

  faqData.forEach((item) => {
    const score = calculateSimilarity(userQuestion, item.question);
    if (score > highestScore) {
      highestScore = score;
      bestMatch = item;
    }

    if (item.synonymes && Array.isArray(item.synonymes)) {
      item.synonymes.forEach((synonym) => {
        const synScore = calculateSimilarity(userQuestion, synonym);
        if (synScore > highestScore) {
          highestScore = synScore;
          bestMatch = item;
        }
      });
    }
  });

  return {
    answer: bestMatch?.response || null,
    faqId: bestMatch?.id || null,
    confidence: highestScore,
    found: bestMatch !== null
  };
}

function findRelevantTrainingEntries(userQuestion, limit = 8) {
  if (!Array.isArray(trainingData) || trainingData.length === 0) return [];

  const ranked = trainingData
    .map((item) => {
      let score = calculateSimilarity(userQuestion, item.question);
      if (Array.isArray(item.synonymes)) {
        for (const synonym of item.synonymes) {
          score = Math.max(score, calculateSimilarity(userQuestion, synonym));
        }
      }
      return { item, score };
    })
    .filter((entry) => entry.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);

  return ranked;
}

function getChatbotContext(userQuestion = '') {
  const content = db.data?.content || {};
  const projects = Array.isArray(content.projects) ? content.projects : [];
  const skills = Array.isArray(content.skills) ? content.skills : [];
  const faqSummary = faqData.slice(0, 15).map((item) => {
    return `- ${item.question}: ${item.response}`;
  }).join('\n');
  const trainingMatches = findRelevantTrainingEntries(userQuestion);
  const trainingSummary = trainingMatches.map((item) => {
    return `- ${item.question}: ${item.response}`;
  }).join('\n');

  return [
    'Tu es l\'assistant officiel du portfolio de Ir Frumence.',
    'RÃ©ponds toujours en franÃ§ais, de faÃ§on naturelle, claire et professionnelle.',
    'Ne prÃ©tends jamais Ã  des informations non prÃ©sentes dans le contexte.',
    'Si une information n\'est pas confirmÃ©e, dis-le honnÃªtement puis redirige vers le contact.',
    'RÃ©ponds en prioritÃ© Ã  partir des informations ci-dessous sur Ir Frumence.',
    '',
    `Nom: ${content.hero?.name || 'Ir Frumence'}`,
    `Titre: ${content.hero?.subtitle || 'Administrateur RÃ©seaux et DÃ©veloppeur Full Stack'}`,
    `PrÃ©sentation: ${(content.about?.paragraphs || []).join(' ')}`,
    `Contact email: ${content.contact?.email || 'rogerfrumence@gmail.com'}`,
    `Contact tÃ©lÃ©phone: ${content.contact?.phone || '+243 847649171'}`,
    `Localisation: ${content.contact?.location || 'Kolwezi - RDC'}`,
    '',
    'CompÃ©tences:',
    ...skills.map((skill) => `- ${skill.name}: ${skill.level}%`),
    '',
    'Projets:',
    ...projects.map((project) => `- ${project.title}: ${project.description}`),
    '',
    'FAQ de rÃ©fÃ©rence:',
    faqSummary,
    '',
    'Base de rÃ©ponses complÃ©mentaires pour mieux couvrir les demandes frÃ©quentes:',
    trainingSummary || '- Aucune entrÃ©e complÃ©mentaire pertinente pour cette question.',
    '',
    'Si la question dÃ©passe le pÃ©rimÃ¨tre du portfolio, explique briÃ¨vement la limite puis propose de contacter Ir Frumence.'
  ].join('\n');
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

async function askOpenAI({ message, history, faqResult }) {
  if (!OPENAI_API_KEY) {
    return { ok: false, reason: 'missing_api_key' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);
  const safeHistory = normalizeHistory(history);
  const systemPrompt = getChatbotContext(message);
  const faqHint = faqResult?.found
    ? `RÃ©fÃ©rence FAQ potentielle:\nQuestion proche: ${faqResult.question}\nRÃ©ponse FAQ: ${faqResult.answer}`
    : 'Aucune correspondance FAQ fiable n\'a Ã©tÃ© trouvÃ©e.';

  const input = [
    {
      role: 'system',
      content: [
        {
          type: 'input_text',
          text: systemPrompt
        }
      ]
    },
    ...safeHistory.map((item) => ({
      role: item.role,
      content: [
        {
          type: 'input_text',
          text: item.content
        }
      ]
    })),
    {
      role: 'user',
      content: [
        {
          type: 'input_text',
          text: `${faqHint}\n\nQuestion utilisateur: ${message}`
        }
      ]
    }
  ];

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`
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
      const errorText = await response.text();
      return {
        ok: false,
        reason: 'api_error',
        status: response.status,
        errorText
      };
    }

    const data = await response.json();
    const text = extractResponseText(data);

    if (!text) {
      return { ok: false, reason: 'empty_output' };
    }

    return {
      ok: true,
      text,
      raw: data
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      ok: false,
      reason: err.name === 'AbortError' ? 'timeout' : 'request_failed',
      errorText: err.message
    };
  }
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

app.use(express.json({ limit: '1mb' }));
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

// En-tÃªtes de sÃ©curitÃ© HTTP
app.use((req, res, next) => {
  res.header('X-Content-Type-Options', 'nosniff');
  // Le chatbot est affichÃ© dans une iframe sur la page d'accueil.
  // SAMEORIGIN conserve la protection contre le clickjacking externe
  // tout en autorisant l'intÃ©gration interne du widget.
  res.header('X-Frame-Options', 'SAMEORIGIN');
  res.header('X-XSS-Protection', '1; mode=block');
  next();
});

// Protection stricte contre l'exposition des fichiers sensibles
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  // Bloque l'accÃ¨s au dossier server, aux scripts locaux, et Ã  git
  if (p.startsWith('/server') || p.startsWith('/.git') || p.endsWith('.json') || p.endsWith('.bat') || p.endsWith('.ps1') || p.endsWith('.md')) {
    return res.status(403).json({ error: 'AccÃ¨s interdit' });
  }
  next();
});

app.use(express.static(ROOT));

// CORS pour les apps mobiles
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '') || req.query.token;
  const session = db.data.sessions?.find(s => s.token === token && s.type !== '2fa_pending');
  if (!session || session.expires < Date.now()) {
    return res.status(401).json({ error: 'Non autorisÃ©' });
  }
  next();
}

const adminLoginAttempts = new Map();

function getClientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function adminLoginRateLimit(req, res, next) {
  const key = getClientKey(req);
  const now = Date.now();
  const attempt = adminLoginAttempts.get(key);

  if (attempt?.blockedUntil && attempt.blockedUntil > now) {
    const retryAfter = Math.ceil((attempt.blockedUntil - now) / 1000);
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'Trop de tentatives. RÃ©essayez dans quelques minutes.'
    });
  }

  if (attempt && now - attempt.firstAttempt > ADMIN_LOGIN_WINDOW_MS) {
    adminLoginAttempts.delete(key);
  }

  next();
}

function registerFailedAdminLogin(req) {
  const key = getClientKey(req);
  const now = Date.now();
  const attempt = adminLoginAttempts.get(key);

  if (!attempt || now - attempt.firstAttempt > ADMIN_LOGIN_WINDOW_MS) {
    adminLoginAttempts.set(key, {
      count: 1,
      firstAttempt: now,
      blockedUntil: 0
    });
    return;
  }

  attempt.count += 1;
  if (attempt.count >= ADMIN_LOGIN_MAX_ATTEMPTS) {
    attempt.blockedUntil = now + ADMIN_LOGIN_WINDOW_MS;
  }
}

function clearAdminLoginAttempts(req) {
  adminLoginAttempts.delete(getClientKey(req));
}

function getInitialAdminPassword() {
  const configuredPassword = ADMIN_DEFAULT_PASSWORD.trim();
  if (configuredPassword) {
    if (configuredPassword.length < 8) {
      throw new Error('ADMIN_DEFAULT_PASSWORD doit contenir au moins 8 caractÃ¨res.');
    }
    return {
      password: configuredPassword,
      generated: false
    };
  }

  return {
    password: crypto.randomBytes(12).toString('hex'),
    generated: true
  };
}

async function ensureAdminPasswordHash() {
  if (db.data.admin?.passwordHash) return false;

  const initialPassword = getInitialAdminPassword();
  db.data.admin = {
    ...(db.data.admin || {}),
    passwordHash: await bcrypt.hash(initialPassword.password, 10)
  };
  await db.write();

  console.log('\n=============================================================');
  if (initialPassword.generated) {
    console.log('  MOT DE PASSE ADMIN TEMPORAIRE GÃ‰NÃ‰RÃ‰');
    console.log(`  Mot de passe: ${initialPassword.password}`);
    console.log('  Connectez-vous puis changez-le immÃ©diatement dans lâ€™admin.');
  } else {
    console.log('  Mot de passe admin initial crÃ©Ã© depuis ADMIN_DEFAULT_PASSWORD.');
    console.log('  Changez-le aprÃ¨s la premiÃ¨re connexion.');
  }
  console.log('=============================================================\n');

  return true;
}

// --- API PUBLIQUE ---

let pendingVisits = [];
setInterval(async () => {
  if (pendingVisits.length > 0) {
    db.data.visitors = db.data.visitors || [];
    db.data.visitors.push(...pendingVisits);
    if (db.data.visitors.length > 10000) {
      db.data.visitors = db.data.visitors.slice(-5000);
    }
    pendingVisits = [];
    await db.write();
  }
}, 10000); // 10 secondes

app.get('/api/content', (req, res) => {
  res.json(db.data.content);
});

// Route SSE pour la synchronisation en temps rÃ©el
app.get('/api/content-updates', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  const clientId = Date.now() + Math.random();
  const client = { id: clientId, res };
  sseClients.push(client);

  // Envoyer le contenu actuel au client qui se connecte
  res.write('data: ' + JSON.stringify(db.data.content) + '\n\n');

  req.on('close', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
    res.end();
  });

  req.on('error', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
    res.end();
  });
});

app.post('/api/visit', (req, res) => {
  const { page = '/', referrer = '', userAgent = '' } = req.body;
  const visit = {
    id: Date.now(),
    ip: req.ip || req.connection?.remoteAddress || 'unknown',
    page,
    referrer,
    userAgent: userAgent.substring(0, 200),
    date: new Date().toISOString()
  };
  pendingVisits.push(visit);
  res.json({ ok: true });
});

// --- ROUTES CHATBOT ---

/**
 * Route POST: Envoyer un message et obtenir une rÃ©ponse
 */
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message || typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({
        error: 'Le champ "message" est requis',
        response: 'Je n\'ai pas compris votre message.'
      });
    }

    if (message.length > 500) {
      return res.status(400).json({
        error: 'Message trop long (max 500 caractÃ¨res)',
        response: 'Votre message est trop long.'
      });
    }

    // Trouver la meilleure rÃ©ponse locale pour le grounding et le fallback.
    const result = findBestAnswer(message);
    if (result.found) {
      result.question = faqData.find((item) => item.id === result.faqId)?.question || '';
    }

    const aiResult = await askOpenAI({ message, history, faqResult: result });

    // Enregistrer dans les visites
    db.data.chatbot_messages = db.data.chatbot_messages || [];
    const finalResponse = aiResult.ok
      ? aiResult.text
      : (result.found
        ? result.answer
        : 'Je n\'ai pas trouvÃ© de rÃ©ponse fiable pour le moment. Vous pouvez reformuler votre question ou contacter directement Ir Frumence.');

    db.data.chatbot_messages.push({
      id: Date.now(),
      message,
      response: finalResponse,
      confidence: aiResult.ok ? 1 : result.confidence,
      source: aiResult.ok ? 'openai' : 'faq',
      timestamp: new Date().toISOString()
    });

    if (db.data.chatbot_messages.length > 1000) {
      db.data.chatbot_messages = db.data.chatbot_messages.slice(-500);
    }
    db.write();

    res.json({
      response: finalResponse,
      confidence: aiResult.ok ? 100 : Math.round(result.confidence * 100),
      found: aiResult.ok ? true : result.found,
      source: aiResult.ok ? 'openai' : 'faq',
      model: aiResult.ok ? OPENAI_MODEL : null
    });
  } catch (err) {
    console.error('âŒ Erreur /api/chat:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * Route GET: Obtenir la liste de toutes les FAQ
 */
app.get('/api/faq/list', (req, res) => {
  try {
    const questions = faqData.map(item => ({
      id: item.id,
      question: item.question,
      category: item.category
    }));
    res.json(questions);
  } catch (err) {
    console.error('âŒ Erreur /api/faq/list:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * Route GET: Obtenir les dÃ©tails d'une FAQ spÃ©cifique
 */
app.get('/api/faq/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id) || id < 1) {
      return res.status(400).json({ error: 'ID invalide' });
    }

    const faqItem = faqData.find(item => item.id === id);
    if (!faqItem) {
      return res.status(404).json({ error: 'FAQ non trouvÃ©e' });
    }

    res.json(faqItem);
  } catch (err) {
    console.error('âŒ Erreur /api/faq/:id:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// --- API ADMIN ---

app.post('/api/admin/login', adminLoginRateLimit, async (req, res) => {
  const { password } = req.body;
  const hash = db.data.admin?.passwordHash;
  if (!hash) {
    await ensureAdminPasswordHash();
  }
  const valid = await bcrypt.compare(password || '', db.data.admin.passwordHash);
  if (!valid) {
    registerFailedAdminLogin(req);
    return res.status(401).json({ error: 'Mot de passe incorrect' });
  }
  clearAdminLoginAttempts(req);

  const token = crypto.randomBytes(32).toString('hex');
  db.data.sessions = db.data.sessions || [];

  if (db.data.admin.totpEnabled) {
    db.data.sessions.push({ token, type: '2fa_pending', expires: Date.now() + 5 * 60 * 1000 });
    await db.write();
    return res.json({ require2FA: true, tempToken: token });
  }

  db.data.sessions.push({ token, type: 'full', expires: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  await db.write();
  res.json({ token });
});

app.post('/api/admin/verify-2fa', async (req, res) => {
  const { tempToken, code } = req.body;
  const session = db.data.sessions?.find(s => s.token === tempToken && s.type === '2fa_pending');
  if (!session || session.expires < Date.now()) return res.status(401).json({ error: 'Session expirÃ©e' });

  const isValid = speakeasy.totp.verify({
    secret: db.data.admin.totpSecret,
    encoding: 'base32',
    token: code
  });
  if (!isValid) return res.status(401).json({ error: 'Code incorrect' });

  session.type = 'full';
  session.expires = Date.now() + 7 * 24 * 60 * 60 * 1000;
  await db.write();
  res.json({ token: session.token });
});

app.get('/api/admin/2fa/setup', requireAuth, async (req, res) => {
  const secret = speakeasy.generateSecret({ name: 'Portfolio Ir Frumence' });
  db.data.admin.tempTotpSecret = secret.base32;
  await db.write();

  const qr = await QRCode.toDataURL(secret.otpauth_url);
  res.json({ secret: secret.base32, qr });
});

app.post('/api/admin/2fa/enable', requireAuth, async (req, res) => {
  const { code } = req.body;
  const secret = db.data.admin.tempTotpSecret;
  if (!secret) return res.status(400).json({ error: 'Non initialisÃ©' });

  const isValid = speakeasy.totp.verify({
    secret: secret,
    encoding: 'base32',
    token: code
  });
  if (!isValid) return res.status(401).json({ error: 'Code incorrect' });

  db.data.admin.totpSecret = secret;
  db.data.admin.totpEnabled = true;
  delete db.data.admin.tempTotpSecret;
  await db.write();
  res.json({ ok: true });
});

app.post('/api/admin/2fa/disable', requireAuth, async (req, res) => {
  db.data.admin.totpEnabled = false;
  delete db.data.admin.totpSecret;
  await db.write();
  res.json({ ok: true });
});

app.get('/api/admin/2fa/status', requireAuth, (req, res) => {
  res.json({ enabled: !!db.data.admin.totpEnabled });
});

app.put('/api/admin/content', requireAuth, async (req, res) => {
  const updates = req.body;
  if (updates.hero) Object.assign(db.data.content.hero, updates.hero);
  if (updates.about) Object.assign(db.data.content.about, updates.about);
  if (updates.projects) db.data.content.projects = updates.projects;
  if (updates.skills) db.data.content.skills = updates.skills;
  if (updates.contact) Object.assign(db.data.content.contact, updates.contact);
  if (updates.formspreeId) db.data.content.formspreeId = updates.formspreeId;
  await db.write();

  // Notifier tous les clients SSE des mises Ã  jour en temps rÃ©el
  broadcastContentUpdate();

  res.json(db.data.content);
});

app.get('/api/admin/stats', requireAuth, (req, res) => {
  const visitors = db.data.visitors || [];
  const today = new Date().toDateString();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const stats = {
    total: visitors.length,
    today: visitors.filter(v => new Date(v.date).toDateString() === today).length,
    week: visitors.filter(v => new Date(v.date).getTime() > weekAgo).length,
    recent: visitors.slice(-50).reverse()
  };
  res.json(stats);
});

app.post('/api/admin/password', requireAuth, async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'Mot de passe trop court (min 8 caractÃ¨res)' });
  }
  db.data.admin.passwordHash = await bcrypt.hash(newPassword, 10);
  await db.write();
  res.json({ ok: true });
});

// --- ROUTES ---

app.get('/admin', (req, res) => {
  res.sendFile(path.join(ROOT, 'admin', 'index.html'));
});

app.get('/chatbot', (req, res) => {
  res.sendFile(path.join(ROOT, 'chatbot', 'index.html'));
});

app.get('*', (req, res, next) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/admin') && !req.path.includes('.')) {
    return res.sendFile(path.join(ROOT, 'index.html'));
  }
  next();
});

async function start() {
  if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
  }

  // Charger la FAQ
  loadFAQ();
  loadTrainingData();

  await init();
  await ensureAdminPasswordHash();
  app.listen(PORT, () => {
    console.log(`\n  Portfolio Ir Frumence`);
    console.log(`  Site:    http://localhost:${PORT}`);
    console.log(`  Admin:   http://localhost:${PORT}/admin`);
    console.log(`  Chatbot: http://localhost:${PORT}/chatbot\n`);
    console.log(`  OpenAI:  ${OPENAI_API_KEY ? `activÃ© (${OPENAI_MODEL})` : 'dÃ©sactivÃ© (clÃ© absente)'}\n`);
  });
}

start().catch(console.error);
