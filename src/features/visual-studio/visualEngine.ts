import { AcronymItem, VisualBarItem, VisualBranchNode, VisualBundle } from '@/types';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'have', 'will',
  'are', 'was', 'were', 'been', 'being', 'about', 'which', 'their', 'there', 'these',
  'those', 'using', 'used', 'such', 'also', 'more', 'most', 'only', 'over', 'under',
  'between', 'through', 'each', 'other', 'than', 'then', 'when', 'where', 'while',
  'system', 'systems', 'data', 'based', 'can', 'has', 'had', 'not', 'but', 'all',
  'per', 'one', 'two', 'three', 'page', 'section', 'chapter',
]);

function splitLinesAndSentences(rawText: string) {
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

function extractTopKeywords(text: string, limit = 8) {
  const counts = new Map<string, number>();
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

export function buildLocalVisualBundle(rawText: string, titleHint = ''): VisualBundle {
  const text = String(rawText || '').trim();
  const { lines, sentences } = splitLinesAndSentences(text);

  const root =
    (titleHint && titleHint.trim()) ||
    (lines[0] && lines[0].length <= 64 ? lines[0].replace(/[:.]$/, '') : '') ||
    extractTopKeywords(text, 2).map((k) => k.word).join(' & ') ||
    'Knowledge Overview';

  const branches: VisualBranchNode[] = [];
  for (const line of lines) {
    if (line === root && lines.length > 1) continue;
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

  if (branches.length < 2) {
    const keywords = extractTopKeywords(text, 5);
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
    branches.push({ id: 'BR-1', label: 'Core Summary', children: [root] });
  }

  // Bar graph extraction
  const bars: VisualBarItem[] = [];
  const metricRe = /^([A-Za-z0-9 &/+().-]{2,36}?)\s*(?::|-|=|\bis\b)\s*(\d+(?:\.\d+)?)\s*(%|pts|ms|s|pages|books|GB|MB)?/i;
  for (const line of lines) {
    for (const part of line.split(/[,;]+/)) {
      const m = part.trim().match(metricRe);
      if (m) {
        const label = m[1].trim();
        const value = Number(m[2]);
        if (label && Number.isFinite(value)) {
          bars.push({ label: label.slice(0, 22), value, unit: m[3] || '' });
        }
      }
      if (bars.length >= 8) break;
    }
    if (bars.length >= 8) break;
  }

  const barGraph =
    bars.length >= 2
      ? {
          mode: 'extracted-metrics' as const,
          metricLabel: bars[0].unit ? `Value (${bars[0].unit})` : 'Value',
          bars,
        }
      : {
          mode: 'concept-frequency' as const,
          metricLabel: 'Keyword Frequency',
          bars: extractTopKeywords(text, 7).map((k) => ({
            label: k.word,
            value: k.count,
            unit: 'mentions',
          })),
        };

  // Acronyms & study mnemonic
  const acronyms: AcronymItem[] = [];
  const seen = new Set<string>();
  const defRe = /\b([A-Z]{2,8})\s*(?:\(([^)]{4,60})\)|[-:]\s*([A-Za-z][^,;\n]{4,55}))/g;
  for (const m of text.matchAll(defRe)) {
    const code = m[1].trim();
    const expansion = (m[2] || m[3] || '').trim();
    if (!seen.has(code) && expansion) {
      seen.add(code);
      acronyms.push({
        acronym: code,
        expansion,
        kind: 'Extracted Acronym',
        letters: code.split('').map((ch) => ({ letter: ch, term: ch })),
      });
    }
    if (acronyms.length >= 6) break;
  }

  const topTerms = extractTopKeywords(text, 5);
  if (topTerms.length >= 2) {
    acronyms.unshift({
      acronym: topTerms.map((t) => t.word[0].toUpperCase()).join(''),
      expansion: topTerms.map((t) => t.word).join(' · '),
      kind: 'Generated Study Mnemonic',
      letters: topTerms.map((t) => ({
        letter: t.word[0].toUpperCase(),
        term: `${t.word} (${t.count}x)`,
      })),
    });
  }

  return {
    title: root.slice(0, 56),
    wordCount: text ? text.split(/\s+/).length : 0,
    mindMap: { root: root.slice(0, 56), branches },
    treeDiagram: { root: root.slice(0, 56), branches },
    barGraph,
    acronyms,
    generatedAt: new Date().toISOString(),
  };
}
