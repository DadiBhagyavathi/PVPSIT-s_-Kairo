const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function resolveGeminiApiKey(clientKey) {
  const fromClient = String(clientKey || '').trim();
  if (fromClient) return fromClient;
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

export function resolveGeminiModel(clientModel) {
  const fromClient = String(clientModel || '').trim();
  if (fromClient) return fromClient;
  return String(process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
}

export function getGeminiStatus(clientKey, clientModel) {
  const apiKey = resolveGeminiApiKey(clientKey);
  const model = resolveGeminiModel(clientModel);
  return {
    configured: Boolean(apiKey),
    model,
    endpoint: `${GEMINI_API_BASE}/${model}:generateContent`,
  };
}

function buildCatalogSummary(books = [], copies = []) {
  const activeBooks = books.filter((b) => !b.archived);
  return activeBooks
    .slice(0, 80)
    .map((b) => {
      const bookCopies = copies.filter((c) => c.bookId === b.id);
      const avail = bookCopies.filter((c) => c.status === 'available').length;
      const total = bookCopies.length;
      const authors = Array.isArray(b.authors) ? b.authors.slice(0, 2).join(', ') : '';
      return `${b.id} | "${b.title}" | ${authors} | Subject:${b.subject} | Branch:${b.branch} Sem:${b.semester} | Rack:${b.rackId} | Rating:${b.rating} | Avail:${avail}/${total}`;
    })
    .join('\n');
}

function stripJsonFences(rawText) {
  return String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseGeminiJsonResponse(rawText, fallbackReply) {
  const cleaned = stripJsonFences(rawText);
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object') {
      const reply = String(parsed.reply || fallbackReply || '').trim();
      const teluguReply = String(parsed.teluguReply || '').trim();
      const spokenSummaryEn = String(parsed.spokenSummaryEn || reply).trim();
      const spokenSummaryTe = String(parsed.spokenSummaryTe || teluguReply).trim();
      const spokenSummaryTePhonetic = String(parsed.spokenSummaryTePhonetic || '').trim();
      const recommendedBookIds = Array.isArray(parsed.recommendedBookIds)
        ? parsed.recommendedBookIds.map((id) => String(id).trim()).filter(Boolean).slice(0, 4)
        : [];
      const detectedTopics = Array.isArray(parsed.detectedTopics)
        ? parsed.detectedTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
        : [];
      const followUpPrompts = Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts.map((p) => String(p).trim()).filter(Boolean).slice(0, 3)
        : [];

      return {
        reply,
        teluguReply,
        spokenSummaryEn,
        spokenSummaryTe,
        spokenSummaryTePhonetic,
        recommendedBookIds,
        detectedTopics,
        followUpPrompts,
      };
    }
  } catch {
    // Fall back to plain text response if model did not output strict JSON
  }

  return {
    reply: cleaned || fallbackReply,
    teluguReply: '',
    spokenSummaryEn: cleaned || fallbackReply,
    spokenSummaryTe: '',
    spokenSummaryTePhonetic: '',
    recommendedBookIds: [],
    detectedTopics: [],
    followUpPrompts: [],
  };
}

export async function askGeminiBookBot({
  message,
  selectedInterests = [],
  history = [],
  user = null,
  books = [],
  copies = [],
  apiKey,
  model,
}) {
  const resolvedKey = resolveGeminiApiKey(apiKey);
  if (!resolvedKey) {
    throw new Error(
      'Gemini API key is not configured. Add GEMINI_API_KEY in kairo/.env or paste your Gemini key in the AI Bot settings.'
    );
  }

  const chosenModel = resolveGeminiModel(model);
  const catalogText = buildCatalogSummary(books, copies);
  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((h) => `${h.sender === 'user' ? 'User' : 'Kairo Bot'}: ${String(h.text || '').slice(0, 300)}`)
        .join('\n')
    : '';

  const userProfileLine = user
    ? `User: ${user.name || 'Reader'} | Role: ${user.role || 'student'} | Branch: ${user.branch || 'General'} | Semester: ${user.semester || 'N/A'}`
    : 'User: Campus Library Reader';

  const systemInstruction = [
    'You are Kairo AI Book Advisor Bot powered by Google Gemini for a university campus library.',
    'Answer clearly, warmly, and concisely in a way that sounds natural when spoken aloud.',
    'When recommending books, prioritize exact matches from the LIVE LIBRARY CATALOG below and cite their exact title, rack ID, and availability.',
    'Also answer general study, concept, exam prep (GATE, NPTEL, SSC, RRB, IBPS), coding, or library questions helpfully.',
    'Return valid JSON ONLY (no markdown fences) with exact keys:',
    '{',
    '  "reply": "Clear English answer (2-4 concise sentences, can use **bold** for book titles).",',
    '  "teluguReply": "Natural Telugu translation/summary of the answer in Telugu script (2-3 sentences).",',
    '  "spokenSummaryEn": "Short natural spoken English summary without symbols (1-3 crisp sentences, ready for loud voice playback).",',
    '  "spokenSummaryTe": "Short natural spoken Telugu summary in Telugu script.",',
    '  "spokenSummaryTePhonetic": "Romanized Telugu (Tenglish) phonetic version of spokenSummaryTe so English voices can pronounce it clearly.",',
    '  "recommendedBookIds": ["Exact catalog book id values up to 4 that match the question, or empty array if not asking for books"],',
    '  "detectedTopics": ["1 to 3 short topic tags"],',
    '  "followUpPrompts": ["2 or 3 helpful follow-up questions the reader can tap next"]',
    '}',
  ].join('\n');

  const promptText = [
    userProfileLine,
    selectedInterests.length ? `Selected Interests: ${selectedInterests.join(', ')}` : 'Selected Interests: None',
    recentHistory ? `Recent Conversation:\n${recentHistory}` : '',
    `LIVE LIBRARY CATALOG:\n${catalogText || '(Catalog empty)'}`,
    `Current User Question: ${String(message || '').trim()}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(
      `${GEMINI_API_BASE}/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(resolvedKey)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: promptText }],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiMessage = data?.error?.message || data?.message || `Gemini API returned HTTP ${res.status}`;
      throw new Error(apiMessage);
    }

    const candidateText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || '';

    if (!candidateText) {
      throw new Error('Gemini returned an empty response.');
    }

    const parsed = parseGeminiJsonResponse(candidateText, candidateText);
    return {
      model: chosenModel,
      ...parsed,
    };
  } finally {
    clearTimeout(timer);
  }
}
