const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'have', 'will',
  'are', 'was', 'were', 'been', 'being', 'about', 'which', 'their', 'there', 'these',
  'those', 'using', 'used', 'such', 'also', 'more', 'most', 'only', 'over', 'under',
  'between', 'through', 'each', 'other', 'than', 'then', 'when', 'where', 'while',
  'system', 'systems', 'data', 'based', 'can', 'has', 'had', 'not', 'but', 'all',
  'per', 'one', 'two', 'three', 'page', 'section', 'chapter',
]);

function splitLinesAndSentences(rawText) {
  const cleaned = String(rawText || '').replace(/\r/g, '\n').trim();
  const lines = cleaned
    .split(/\n+/)
    .map((l) => l.replace(/^[•\-*\d.)\s]+/, '').trim())
    .filter((l) => l.length > 2);

  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[•\-*\s]+/, '').trim())
    .filter((s) => s.length > 4);

  return { lines, sentences };
}

function extractTopKeywords(text, limit = 8) {
  const counts = new Map();
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({
      word: word.charAt(0).toUpperCase() + word.slice(1),
      count,
    }));
}

function buildHierarchy(rawText, titleHint = '') {
  const { lines, sentences } = splitLinesAndSentences(rawText);
  const centralTopic =
    (titleHint && titleHint.trim()) ||
    (lines[0] && lines[0].length <= 64 ? lines[0].replace(/[:.]$/, '') : '') ||
    extractTopKeywords(rawText, 2).map((k) => k.word).join(' & ') ||
    'Knowledge Overview';

  // Detect structured colon/heading lines (e.g., "Scheduling: FCFS, SJF, Round Robin")
  const branches = [];
  for (const line of lines) {
    if (line === centralTopic && lines.length > 1) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx > 2 && colonIdx < 48) {
      const label = line.slice(0, colonIdx).trim();
      const rest = line.slice(colonIdx + 1).trim();
      const children = rest
        .split(/[,;|]+/)
        .map((c) => c.trim())
        .filter((c) => c.length > 1)
        .slice(0, 4);
      if (label) {
        branches.push({
          id: `BR-${branches.length + 1}`,
          label: label.slice(0, 42),
          children: children.length > 0 ? children.map((c) => c.slice(0, 38)) : [rest.slice(0, 38)].filter(Boolean),
        });
      }
    }
    if (branches.length >= 6) break;
  }

  // Fallback to sentence clustering if text is prose without colons
  if (branches.length < 2) {
    const keywords = extractTopKeywords(rawText, 5);
    const pool = sentences.slice(0, 12);
    for (const kw of keywords) {
      const matching = pool
        .filter((s) => s.toLowerCase().includes(kw.word.toLowerCase()))
        .slice(0, 3)
        .map((s) => (s.length > 42 ? `${s.slice(0, 39)}…` : s));
      branches.push({
        id: `BR-${branches.length + 1}`,
        label: kw.word,
        children: matching.length > 0 ? matching : [`Key concept (${kw.count} mentions)`],
      });
      if (branches.length >= 5) break;
    }
  }

  if (branches.length === 0) {
    branches.push({
      id: 'BR-1',
      label: 'Core Summary',
      children: [centralTopic],
    });
  }

  return {
    root: centralTopic.slice(0, 56),
    branches,
  };
}

function buildBarGraphData(rawText) {
  const { lines } = splitLinesAndSentences(rawText);
  const items = [];

  // Look for "Label: 85" / "Label - 85%" / "Label (85)" patterns
  const metricRe = /^([A-Za-z0-9 &/+().-]{2,36}?)\s*(?::|-|=|\bis\b)\s*(\d+(?:\.\d+)?)\s*(%|pts|ms|s|pages|books|GB|MB)?/i;
  for (const line of lines) {
    const parts = line.split(/[,;]+/);
    for (const part of parts) {
      const m = part.trim().match(metricRe);
      if (m) {
        const label = m[1].trim();
        const value = Number(m[2]);
        if (label && Number.isFinite(value)) {
          items.push({
            label: label.slice(0, 22),
            value,
            unit: m[3] || '',
          });
        }
      }
      if (items.length >= 8) break;
    }
    if (items.length >= 8) break;
  }

  if (items.length >= 2) {
    return {
      mode: 'extracted-metrics',
      metricLabel: items[0].unit ? `Value (${items[0].unit})` : 'Value',
      bars: items,
    };
  }

  // Otherwise build concept frequency bar chart from top keywords
  const keywords = extractTopKeywords(rawText, 7);
  return {
    mode: 'concept-frequency',
    metricLabel: 'Keyword Frequency',
    bars: keywords.map((k) => ({
      label: k.word,
      value: k.count,
      unit: 'mentions',
    })),
  };
}

function buildAcronyms(rawText) {
  const found = [];
  const seen = new Set();

  // 1. Detect explicit definitions like "API (Application Programming Interface)" or "CPU - Central Processing Unit"
  const defRe = /\b([A-Z]{2,8})\s*(?:\(([^)]{4,60})\)|[-:]\s*([A-Za-z][^,;\n]{4,55}))/g;
  for (const m of String(rawText || '').matchAll(defRe)) {
    const code = m[1].trim();
    const expansion = (m[2] || m[3] || '').trim();
    if (!seen.has(code) && expansion) {
      seen.add(code);
      found.push({
        acronym: code,
        expansion,
        kind: 'Extracted Acronym',
        letters: code.split('').map((ch) => ({ letter: ch, term: ch })),
      });
    }
    if (found.length >= 6) break;
  }

  // 2. Detect standalone uppercase acronyms present in text
  const upperRe = /\b([A-Z]{2,7})\b/g;
  const commonExpansions = {
    CPU: 'Central Processing Unit',
    RAM: 'Random Access Memory',
    OS: 'Operating System',
    DBMS: 'Database Management System',
    SQL: 'Structured Query Language',
    AI: 'Artificial Intelligence',
    ML: 'Machine Learning',
    NLP: 'Natural Language Processing',
    API: 'Application Programming Interface',
    REST: 'Representational State Transfer',
    PDF: 'Portable Document Format',
    OTP: 'One-Time Password',
    IST: 'Indian Standard Time',
    GATE: 'Graduate Aptitude Test in Engineering',
    NPTEL: 'National Programme on Technology Enhanced Learning',
    SSC: 'Staff Selection Commission',
    RRB: 'Railway Recruitment Board',
    IBPS: 'Institute of Banking Personnel Selection',
    RBI: 'Reserve Bank of India',
    APPSC: 'Andhra Pradesh Public Service Commission',
    VLSI: 'Very Large Scale Integration',
    DDC: 'Dewey Decimal Classification',
    LMS: 'Library Management System',
    OPAC: 'Online Public Access Catalogue',
  };

  for (const m of String(rawText || '').matchAll(upperRe)) {
    const code = m[1];
    if (seen.has(code) || !commonExpansions[code]) continue;
    seen.add(code);
    found.push({
      acronym: code,
      expansion: commonExpansions[code],
      kind: 'Recognized Term',
      letters: code.split('').map((ch) => ({ letter: ch, term: ch })),
    });
    if (found.length >= 8) break;
  }

  // 3. Always synthesize a Study Mnemonic Acronym from top keywords for fast recall
  const topTerms = extractTopKeywords(rawText, 5);
  if (topTerms.length >= 2) {
    const mnemonic = topTerms.map((t) => t.word[0].toUpperCase()).join('');
    found.unshift({
      acronym: mnemonic,
      expansion: topTerms.map((t) => t.word).join(' · '),
      kind: 'Generated Study Mnemonic',
      letters: topTerms.map((t) => ({
        letter: t.word[0].toUpperCase(),
        term: `${t.word} (${t.count}x)`,
      })),
    });
  }

  return found;
}

export function generateVisualBundle(rawText, titleHint = '') {
  const text = String(rawText || '').trim();
  const hierarchy = buildHierarchy(text, titleHint);
  const barGraph = buildBarGraphData(text);
  const acronyms = buildAcronyms(text);

  return {
    title: hierarchy.root,
    wordCount: text ? text.split(/\s+/).length : 0,
    mindMap: hierarchy,
    treeDiagram: hierarchy,
    barGraph,
    acronyms,
    generatedAt: new Date().toISOString(),
  };
}
