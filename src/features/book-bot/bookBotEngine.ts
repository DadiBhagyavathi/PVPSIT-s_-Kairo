import { LibraryChatbot } from '@/services/future/interfaces';
import { kairoDataStore } from '@/services/dataStore';
import { Book, BookCopy, Loan, ReadingListItem, User } from '@/types';

export interface InterestTopic {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  subjects: string[];
  branches: string[];
}

export const READER_INTEREST_TOPICS: InterestTopic[] = [
  {
    id: 'algorithms-dsa',
    label: 'Algorithms & DSA',
    description: 'Data structures, complexity analysis, and problem solving',
    keywords: [
      'algorithm',
      'algorithms',
      'dsa',
      'data structure',
      'data structures',
      'coding',
      'interview',
      'complexity',
      'graph',
      'tree',
      'dynamic programming',
      'cormen',
    ],
    subjects: ['Algorithms & Data Structures'],
    branches: ['CSE', 'IT'],
  },
  {
    id: 'ai-ml',
    label: 'AI & Machine Learning',
    description: 'Pattern recognition, neural networks, and deep learning',
    keywords: [
      'ai',
      'artificial intelligence',
      'ml',
      'machine learning',
      'deep learning',
      'neural',
      'neural network',
      'neural networks',
      'pattern recognition',
      'data science',
      'llm',
      'nlp',
      'vision',
      'bishop',
      'goodfellow',
    ],
    subjects: ['Machine Learning', 'Neural Networks'],
    branches: ['CSM', 'CSE'],
  },
  {
    id: 'distributed-backend',
    label: 'Backend & Distributed Systems',
    description: 'Scalable storage, consensus, databases, and system design',
    keywords: [
      'distributed',
      'backend',
      'system design',
      'database',
      'databases',
      'dbms',
      'scalability',
      'microservices',
      'architecture',
      'storage',
      'kleppmann',
      'data-intensive',
    ],
    subjects: ['Distributed Systems'],
    branches: ['CSE', 'IT'],
  },
  {
    id: 'software-craft',
    label: 'Java & Software Craft',
    description: 'Clean code, object-oriented design, and engineering habits',
    keywords: [
      'java',
      'oop',
      'object-oriented',
      'clean code',
      'software engineering',
      'refactoring',
      'design patterns',
      'programming',
      'bloch',
      'martin',
    ],
    subjects: ['Object-Oriented Programming', 'Software Engineering'],
    branches: ['CSE', 'IT'],
  },
  {
    id: 'os-networks',
    label: 'OS & Computer Networks',
    description: 'Kernels, concurrency, TCP/IP, routing, and protocols',
    keywords: [
      'os',
      'operating system',
      'operating systems',
      'linux',
      'kernel',
      'concurrency',
      'threads',
      'network',
      'networks',
      'networking',
      'tcp',
      'http',
      'protocols',
      'silberschatz',
      'kurose',
    ],
    subjects: ['Operating Systems', 'Computer Networks'],
    branches: ['CSE', 'IT'],
  },
  {
    id: 'math-foundations',
    label: 'Linear Algebra & Math',
    description: 'Matrices, vector spaces, eigenvalues, and quantitative reasoning',
    keywords: [
      'math',
      'maths',
      'mathematics',
      'linear algebra',
      'matrix',
      'matrices',
      'vectors',
      'eigenvalue',
      'calculus',
      'probability',
      'strang',
      'quantitative',
    ],
    subjects: ['Linear Algebra', 'GRE & CAT'],
    branches: ['All Branches'],
  },
  {
    id: 'electronics-signals',
    label: 'Electronics & Signals',
    description: 'Analog circuits, op-amps, signals, and DSP foundations',
    keywords: [
      'ece',
      'electronics',
      'analog',
      'microelectronic',
      'circuit',
      'circuits',
      'signal',
      'signals',
      'systems',
      'dsp',
      'fourier',
      'sedra',
      'oppenheim',
    ],
    subjects: ['Analog Electronics', 'Signals & Systems'],
    branches: ['ECE'],
  },
  {
    id: 'power-thermo',
    label: 'Power Systems & Mechanical',
    description: 'Electrical grids, machines, and engineering thermodynamics',
    keywords: [
      'eee',
      'power',
      'power system',
      'power systems',
      'grid',
      'machines',
      'mechanical',
      'thermodynamics',
      'heat',
      'entropy',
      'me',
      'grainger',
      'nag',
    ],
    subjects: ['Power Systems', 'Thermodynamics'],
    branches: ['EEE', 'ME'],
  },
  {
    id: 'competitive-exams',
    label: 'GATE, UPSC, GRE & CAT',
    description: 'Topic-wise solved papers, polity, aptitude, and verbal prep',
    keywords: [
      'gate',
      'ese',
      'ies',
      'upsc',
      'appsc',
      'civil services',
      'polity',
      'gre',
      'cat',
      'mba',
      'aptitude',
      'verbal',
      'competitive',
      'exam',
      'laxmikanth',
    ],
    subjects: ['GATE CSE', 'GATE ECE & ESE', 'GATE EEE', 'UPSC & APPSC', 'GRE & CAT'],
    branches: ['CSE', 'ECE', 'EEE', 'All Branches'],
  },
];

export interface BotBookRecommendation {
  book: Book;
  score: number;
  availableCopies: number;
  totalCopies: number;
  alreadyBorrowed: boolean;
  inReadingList: boolean;
  reasons: string[];
}

export interface BotConversationContext {
  selectedInterests: string[];
  inferredTopicIds: string[];
  preferredBranch?: string;
  preferredSemester?: string;
  availableOnly: boolean;
  lastRecommendedIds: string[];
}

export interface BotReply {
  reply: string;
  teluguReply: string;
  spokenSummaryEn: string;
  spokenSummaryTe: string;
  spokenSummaryTePhonetic: string;
  detectedLanguage: 'en' | 'te';
  recommendations: BotBookRecommendation[];
  detectedTopics: string[];
  followUpPrompts: string[];
  nextContext: BotConversationContext;
}

export interface GenerateBotReplyInput {
  message: string;
  books: Book[];
  copies: BookCopy[];
  loans: Loan[];
  readingList: ReadingListItem[];
  user?: User | null;
  context?: Partial<BotConversationContext>;
  limit?: number;
}

const BRANCH_ALIASES: Record<string, string> = {
  cse: 'CSE',
  'computer science': 'CSE',
  csm: 'CSM',
  'aiml': 'CSM',
  'ai/ml': 'CSM',
  it: 'IT',
  'information technology': 'IT',
  ece: 'ECE',
  'electronics': 'ECE',
  eee: 'EEE',
  'electrical': 'EEE',
  me: 'ME',
  mechanical: 'ME',
};

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'any',
  'are',
  'best',
  'book',
  'books',
  'can',
  'for',
  'from',
  'get',
  'good',
  'have',
  'help',
  'i',
  'im',
  'in',
  'interest',
  'interested',
  'interests',
  'is',
  'learn',
  'like',
  'looking',
  'me',
  'more',
  'my',
  'need',
  'of',
  'on',
  'or',
  'please',
  'read',
  'reading',
  'recommend',
  'recommendation',
  'recommendations',
  'show',
  'some',
  'suggest',
  'suggestion',
  'suggestions',
  'that',
  'the',
  'to',
  'want',
  'with',
  'would',
  'you',
]);

const TELUGU_KEYWORD_EXPANSIONS: Array<[RegExp, string]> = [
  [/మెషిన్\s*లెర్నింగ్|కృత్రిమ\s*మేధ|ఏఐ/g, ' machine learning ai '],
  [/అల్గారిథమ్స్|అల్గారిథమ్|డేటా\s*స్ట్రక్చర్స్/g, ' algorithms data structures '],
  [/ఆపరేటింగ్\s*సిస్టమ్స్|ఓఎస్/g, ' operating systems os '],
  [/నెట్.?వర్క్స్|కంప్యూటర్\s*నెట్.?వర్క్స్/g, ' computer networks networking '],
  [/డిస్ట్రిబ్యూటెడ్|డేటాబేస్|డీబీఎంఎస్/g, ' distributed systems database '],
  [/జావా|సాఫ్ట్.?వేర్/g, ' java software engineering '],
  [/ఎలక్ట్రానిక్స్|సిగ్నల్స్|ఈసీఈ/g, ' electronics signals ece '],
  [/పవర్\s*సిస్టమ్స్|మెకానికల్|ఈఈఈ/g, ' power systems thermodynamics eee me '],
  [/లెక్కలు|మాథ్స్|లీనియర్\s*ఆల్జీబ్రా/g, ' linear algebra math '],
  [/గేట్|యూపీఎస్సీ|ఏపీపీఎస్సీ|పరీక్ష|పోటీ\s*పరీక్ష/g, ' gate upsc appsc competitive exam '],
  [/అందుబాటులో|లైబ్రరీలో\s*ఉన్న/g, ' available '],
  [/నమస్కారం|హలో|హాయ్|సహాయం/g, ' hello '],
  [/తెలుగు\s*లో|telugu\s*lo|in\s*telugu/gi, ' telugu '],
  [/pustakam|pustakalu|పుస్తకం|పుస్తకాలు|kavali|cheppu|చెప్పు/gi, ' books recommend '],
];

function containsTeluguScript(value: string): boolean {
  return /[\u0C00-\u0C7F]/.test(value);
}

function normalizeText(value: string): string {
  let expanded = value;
  for (const [pattern, replacement] of TELUGU_KEYWORD_EXPANSIONS) {
    expanded = expanded.replace(pattern, replacement);
  }
  return expanded.toLowerCase().replace(/[^a-z0-9+.#\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function matchesKeyword(normalizedText: string, tokens: Set<string>, kw: string): boolean {
  if (kw.includes(' ')) {
    return normalizedText.includes(kw);
  }
  if (kw.length <= 3) {
    return tokens.has(kw);
  }
  return tokens.has(kw) || normalizedText.includes(kw);
}

function getTopicById(id: string): InterestTopic | undefined {
  return READER_INTEREST_TOPICS.find((t) => t.id === id);
}

function detectBranch(normalizedMsg: string): string | undefined {
  for (const [alias, branch] of Object.entries(BRANCH_ALIASES)) {
    const pattern = new RegExp(`\\b${alias.replace('/', '\\/')}\\b`, 'i');
    if (pattern.test(normalizedMsg)) {
      return branch;
    }
  }
  return undefined;
}

function detectSemester(normalizedMsg: string): string | undefined {
  const match = normalizedMsg.match(/\b(?:sem(?:ester)?\s*([1-8])|([1-8])(?:st|nd|rd|th)?\s*sem(?:ester)?)\b/i);
  if (!match) return undefined;
  return match[1] ?? match[2];
}

function findReferenceBook(normalizedMsg: string, books: Book[]): Book | undefined {
  const isSimilarityQuery =
    /\b(?:similar to|like|after|beyond|next after|follow up to)\b/i.test(normalizedMsg);
  if (!isSimilarityQuery) return undefined;

  return books.find((b) => {
    const cleanTitle = normalizeText(b.title.replace(/\(sample\)/gi, ''));
    const significantWords = cleanTitle.split(' ').filter((w) => w.length >= 4);
    if (significantWords.length === 0) return false;
    if (normalizedMsg.includes(cleanTitle)) return true;
    const hitCount = significantWords.filter((w) => normalizedMsg.includes(w)).length;
    return hitCount >= Math.min(2, significantWords.length);
  });
}

function buildCopyStats(copies: BookCopy[]): Map<string, { available: number; total: number }> {
  const map = new Map<string, { available: number; total: number }>();
  copies.forEach((c) => {
    const current = map.get(c.bookId) ?? { available: 0, total: 0 };
    current.total += 1;
    if (c.status === 'available') {
      current.available += 1;
    }
    map.set(c.bookId, current);
  });
  return map;
}

export function generateBotReply(input: GenerateBotReplyInput): BotReply {
  const {
    message,
    books,
    copies,
    loans,
    readingList,
    user,
    context,
    limit = 4,
  } = input;

  const activeBooks = books.filter((b) => !b.archived);
  const copyStats = buildCopyStats(copies);
  const normalizedMsg = normalizeText(message);
  const msgTokens = tokenize(message);
  const tokenSet = new Set(msgTokens);

  const selectedInterests = context?.selectedInterests ?? [];
  const priorTopics = context?.inferredTopicIds ?? [];

  // Detect explicit topic matches in this message
  const matchedTopicIdsInMsg = READER_INTEREST_TOPICS.filter((topic) =>
    topic.keywords.some((kw) => matchesKeyword(normalizedMsg, tokenSet, kw))
  ).map((t) => t.id);

  const branchInMsg = detectBranch(normalizedMsg);
  const semesterInMsg = detectSemester(normalizedMsg);
  const refBook = findReferenceBook(normalizedMsg, activeBooks);

  const asksAvailableOnly =
    /\b(available|in stock|ready to borrow|borrow now|on shelf)\b/i.test(normalizedMsg);
  const asksAllAvailability = /\b(all books|even loaned|include unavailable)\b/i.test(normalizedMsg);
  const asksRecent = /\b(recent|latest|new|newer|updated|202[0-9])\b/i.test(normalizedMsg);
  const asksBeginner = /\b(beginner|basics|basic|scratch|fundamental|fundamentals|intro|foundation|start)\b/i.test(
    normalizedMsg
  );
  const asksDifferent = /\b(other|else|more|different|alternative|next)\b/i.test(normalizedMsg);
  const isGreetingOnly =
    /^(hi|hello|hey|help|what can you do|start|suggest books|recommend books)[!.\s]*$/i.test(
      normalizedMsg
    ) || normalizedMsg.length === 0;

  const isRefinement =
    (asksAvailableOnly || asksAllAvailability || asksRecent || asksDifferent) &&
    matchedTopicIdsInMsg.length === 0 &&
    !branchInMsg &&
    !refBook &&
    msgTokens.length <= 4;

  const activeTopicIds = Array.from(
    new Set(
      matchedTopicIdsInMsg.length > 0
        ? matchedTopicIdsInMsg
        : isRefinement
          ? [...priorTopics, ...selectedInterests]
          : selectedInterests.length > 0 && isGreetingOnly
            ? selectedInterests
            : [...selectedInterests, ...matchedTopicIdsInMsg]
    )
  );

  const availableOnly = asksAllAvailability
    ? false
    : asksAvailableOnly
      ? true
      : isRefinement
        ? Boolean(context?.availableOnly)
        : false;

  const preferredBranch = branchInMsg ?? (isRefinement ? context?.preferredBranch : undefined);
  const preferredSemester = semesterInMsg ?? (isRefinement ? context?.preferredSemester : undefined);

  // User history signals
  const userLoans = loans.filter((l) => !user || l.userId === user.id);
  const borrowedBookIds = new Set(userLoans.map((l) => l.bookId));
  const savedBookIds = new Set(
    readingList.filter((r) => !user || r.userId === user.id).map((r) => r.bookId)
  );

  const historySubjects = new Set<string>();
  const historyTags = new Set<string>();
  activeBooks.forEach((b) => {
    if (borrowedBookIds.has(b.id) || savedBookIds.has(b.id)) {
      historySubjects.add(b.subject.toLowerCase());
      b.tags.forEach((t) => historyTags.add(t.toLowerCase()));
    }
  });

  const activeTopics = activeTopicIds
    .map(getTopicById)
    .filter((t): t is InterestTopic => Boolean(t));

  const previousIds = new Set(asksDifferent ? context?.lastRecommendedIds ?? [] : []);

  const scoreBook = (book: Book): BotBookRecommendation => {
    const stats = copyStats.get(book.id) ?? { available: 0, total: 0 };
    const bookText = normalizeText(
      [
        book.title,
        book.author,
        ...book.authors,
        book.subject,
        book.category,
        book.branch,
        ...book.tags,
      ].join(' ')
    );
    const bookTokens = new Set(bookText.split(/\s+/));

    let score = book.rating * 6;
    const reasons: string[] = [];

    // 1. Direct free-text token match
    const matchedTokens = msgTokens.filter((tok) => matchesKeyword(bookText, bookTokens, tok));
    if (matchedTokens.length > 0) {
      score += matchedTokens.length * 16;
      reasons.push(`Matches "${matchedTokens.slice(0, 3).join(', ')}" in ${book.subject}`);
    }

    // 2. Interest topic match (from prompt or selected reader interest profile)
    const matchedTopicsForBook = activeTopics.filter(
      (topic) =>
        topic.subjects.some((s) => s.toLowerCase() === book.subject.toLowerCase()) ||
        topic.keywords.some((kw) => matchesKeyword(bookText, bookTokens, kw))
    );
    if (matchedTopicsForBook.length > 0) {
      const hasSubjectMatch = matchedTopicsForBook.some((topic) =>
        topic.subjects.some((s) => s.toLowerCase() === book.subject.toLowerCase())
      );
      score += matchedTopicsForBook.length * (hasSubjectMatch ? 34 : 24);
      reasons.push(`Fits your interest in ${matchedTopicsForBook.map((t) => t.label).join(' & ')}`);
    }

    // 3. Similar-to reference book match
    if (refBook) {
      if (refBook.id === book.id) {
        score -= 40;
      } else {
        let simScore = 0;
        if (refBook.subject === book.subject) simScore += 26;
        if (refBook.category === book.category) simScore += 10;
        if (refBook.branch === book.branch) simScore += 12;
        if (refBook.ddc.slice(0, 3) === book.ddc.slice(0, 3)) simScore += 18;
        const sharedTags = book.tags.filter((t) => refBook.tags.includes(t));
        simScore += sharedTags.length * 8;
        if (simScore > 0) {
          score += simScore;
          reasons.push(`Related to "${refBook.title.replace(' (Sample)', '')}"`);
        }
      }
    }

    // 4. Branch & Semester alignment (explicit prompt or signed-in reader profile)
    const targetBranch = preferredBranch ?? user?.branch;
    if (targetBranch && targetBranch !== 'Central Library') {
      if (book.branch.toLowerCase() === targetBranch.toLowerCase()) {
        score += preferredBranch ? 24 : 12;
        if (preferredBranch || reasons.length === 0) {
          reasons.push(`Aligned with ${targetBranch} curriculum`);
        }
      } else if (book.branch === 'All Branches') {
        score += 6;
      }
    }

    const targetSemester =
      preferredSemester ?? (user?.semester && user.semester !== 'Staff' ? user.semester : undefined);
    if (targetSemester && book.semester === targetSemester) {
      score += preferredSemester ? 18 : 8;
      if (preferredSemester) {
        reasons.push(`Mapped to Semester ${targetSemester}`);
      }
    }

    // 5. History affinity (past loans & saved reading list)
    if (
      historySubjects.has(book.subject.toLowerCase()) ||
      book.tags.some((t) => historyTags.has(t.toLowerCase()))
    ) {
      score += 10;
      if (reasons.length < 2) {
        reasons.push(`Complements your reading history (${book.subject})`);
      }
    }

    // 6. Beginner / Recency modifiers
    if (asksBeginner) {
      if (
        /\b(introduction|linear algebra|clean code|circuits|signals|thermodynamics)\b/i.test(
          bookText
        ) ||
        Number(book.semester) <= 4
      ) {
        score += 16;
        reasons.push('Strong foundational pick');
      }
    }

    if (asksRecent && book.year >= 2020) {
      score += 14;
      reasons.push(`Recent ${book.year} edition`);
    } else if (book.year >= 2022) {
      score += 4;
    }

    // 7. Availability & deduplication signals
    if (stats.available > 0) {
      score += 6;
    } else {
      score -= 8;
    }

    if (borrowedBookIds.has(book.id)) {
      score -= 12;
    }
    if (previousIds.has(book.id)) {
      score -= 22;
    }

    if (reasons.length === 0) {
      reasons.push(`Top-rated ${book.category} in ${book.subject}`);
    }

    return {
      book,
      score,
      availableCopies: stats.available,
      totalCopies: stats.total,
      alreadyBorrowed: borrowedBookIds.has(book.id),
      inReadingList: savedBookIds.has(book.id),
      reasons: reasons.slice(0, 3),
    };
  };

  let scored = activeBooks.map(scoreBook).sort((a, b) => b.score - a.score);

  if (availableOnly) {
    const onlyAvail = scored.filter((item) => item.availableCopies > 0);
    if (onlyAvail.length > 0) {
      scored = onlyAvail;
    }
  }

  const recommendations = scored.slice(0, limit);
  const detectedTopics = activeTopics.map((t) => t.label);
  const asksTelugu = containsTeluguScript(message) || /\btelugu\b/i.test(normalizedMsg);

  // Build natural conversational response (English + Telugu)
  let reply: string;
  let teluguReply: string;
  if (isGreetingOnly && activeTopics.length === 0) {
    const branchNote =
      user && user.branch !== 'Central Library'
        ? ` for **${user.branch}${user.semester !== 'Staff' ? ` · Sem ${user.semester}` : ''}**`
        : '';
    reply = `Hi${user ? ` ${user.name.split(' ')[0]}` : ''}! Tell me what topics you're excited to explore (for example *"machine learning from scratch"*, *"backend system design"*, *"GATE CSE prep"*, or *"analog circuits"*), and I'll pick the best books from the Kairo catalog${branchNote} with live shelf availability.`;
    teluguReply = `నమస్కారం${user ? ` ${user.name.split(' ')[0]}` : ''}! మీకు ఏ సబ్జెక్ట్ లేదా పరీక్ష పుస్తకాలు కావాలో ఇంగ్లీష్ లేదా తెలుగులో అడగండి — లైబ్రరీలో అందుబాటులో ఉన్న ఉత్తమ పుస్తకాలు మరియు ర్యాక్ వివరాలను నేను చూపిస్తాను.`;
  } else if (refBook) {
    reply = `If you enjoyed **${refBook.title.replace(' (Sample)', '')}**, here are ${recommendations.length} closely related books in our library based on subject, DDC area, and your profile:`;
    teluguReply = `**${refBook.title.replace(' (Sample)', '')}** తరహాలో మీకు ఉపయోగపడే ${recommendations.length} సంబంధిత పుస్తకాలు లైబ్రరీలో ఉన్నాయి:`;
  } else if (detectedTopics.length > 0) {
    const availCount = recommendations.filter((r) => r.availableCopies > 0).length;
    reply = `Based on your interest in **${detectedTopics.join(', ')}**${preferredBranch ? ` (${preferredBranch})` : ''}, I found ${recommendations.length} strong matches — ${availCount} currently available on the shelves:`;
    teluguReply = `మీ ఆసక్తి (**${detectedTopics.join(', ')}**) ప్రకారం ${recommendations.length} ముఖ్యమైన పుస్తకాలు గుర్తించాము — వాటిలో ${availCount} ప్రస్తుతం షెల్ఫ్‌లలో అందుబాటులో ఉన్నాయి:`;
  } else if (preferredBranch || preferredSemester || msgTokens.length > 0) {
    reply = `Here are the top ${recommendations.length} catalog recommendations matching **"${message.trim()}"**${availableOnly ? ' (filtered to available copies)' : ''}:`;
    teluguReply = `"${message.trim()}" అంశానికి సరిపోయే ${recommendations.length} లైబ్రరీ పుస్తకాల సిఫార్సులు ఇక్కడ ఉన్నాయి:`;
  } else {
    reply = `Here are ${recommendations.length} personalized recommendations from the Kairo catalog:`;
    teluguReply = `మీ ప్రొఫైల్ ఆధారంగా ${recommendations.length} ప్రత్యేక లైబ్రరీ పుస్తకాల సిఫార్సులు:`;
  }

  const topForSpeech = recommendations.slice(0, 2);
  const spokenPicksEn = topForSpeech
    .map((r) => `${r.book.title.replace(' (Sample)', '')} at ${r.book.rackId}, ${r.availableCopies} copies available`)
    .join('; ');
  const spokenPicksTe = topForSpeech
    .map(
      (r) =>
        `${r.book.title.replace(' (Sample)', '')}, ${r.book.rackId} షెల్ఫ్ ${r.book.shelf} లో ఉంది, ${r.availableCopies} కాపీలు అందుబాటులో ఉన్నాయి`
    )
    .join('. ');

  const spokenPicksTePhonetic = topForSpeech
    .map(
      (r) =>
        `${r.book.title.replace(' (Sample)', '')}, ${r.book.rackId} shelf ${r.book.shelf} lo undi, ${r.availableCopies} copies andubaatu lo unnayi`
    )
    .join('. ');

  const spokenSummaryEn =
    topForSpeech.length > 0 && !isGreetingOnly ? `${reply} Top picks: ${spokenPicksEn}.` : reply;
  const spokenSummaryTe =
    topForSpeech.length > 0 && !isGreetingOnly ? `${teluguReply} ${spokenPicksTe}.` : teluguReply;
  const spokenSummaryTePhonetic =
    topForSpeech.length > 0 && !isGreetingOnly
      ? `Telugu lo: Mee kosam library lo mukhyamaina pustakaalu: ${spokenPicksTePhonetic}.`
      : `Namaskaram! Meeku kavalsina books gurinchi adagandi.`;

  const followUpPrompts: string[] = [];
  if (!availableOnly) {
    followUpPrompts.push('Only show available copies');
  }
  if (!asksRecent) {
    followUpPrompts.push('Prefer recent editions (2020+)');
  }
  if (recommendations.length > 0) {
    const topTitle = recommendations[0].book.title.replace(' (Sample)', '');
    followUpPrompts.push(`More books like ${topTitle}`);
  } else {
    followUpPrompts.push('Suggest GATE or competitive exam books');
  }
  if (!activeTopicIds.includes('ai-ml')) {
    followUpPrompts.push('Suggest AI & Machine Learning books');
  }

  return {
    reply,
    teluguReply,
    spokenSummaryEn,
    spokenSummaryTe,
    spokenSummaryTePhonetic,
    detectedLanguage: asksTelugu ? 'te' : 'en',
    recommendations,
    detectedTopics,
    followUpPrompts: followUpPrompts.slice(0, 3),
    nextContext: {
      selectedInterests,
      inferredTopicIds: activeTopicIds,
      preferredBranch,
      preferredSemester,
      availableOnly,
      lastRecommendedIds: recommendations.map((r) => r.book.id),
    },
  };
}

/**
 * Concrete implementation of the future-ready `LibraryChatbot` interface,
 * grounded in live Kairo catalog data and reader loan/reading-list history.
 */
export const kairoLibraryChatbot: LibraryChatbot = {
  async ask(userId: string, question: string) {
    const [books, copies, loans, readingList] = await Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getReadingList(),
    ]);

    const userLoans = loans.filter((l) => l.userId === userId);
    const result = generateBotReply({
      message: question,
      books,
      copies,
      loans: userLoans,
      readingList: readingList.filter((r) => r.userId === userId),
    });

    return {
      reply: result.reply,
      citedBookIds: result.recommendations.map((r) => r.book.id),
    };
  },
};
