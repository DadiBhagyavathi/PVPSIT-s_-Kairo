export type VoiceAction =
  | { type: 'navigate'; path: string; label: string }
  | { type: 'search'; query: string }
  | { type: 'locate-rack'; rackId: string }
  | { type: 'theme'; theme: 'light' | 'dark' }
  | { type: 'reset-bot' }
  | { type: 'bot-query'; prompt: string };

interface RouteMapping {
  path: string;
  label: string;
  aliases: string[];
}

const VOICE_ROUTES: RouteMapping[] = [
  { path: '/dashboard', label: 'Dashboard', aliases: ['dashboard', 'home', 'overview'] },
  { path: '/pvpsit-portal', label: 'PVPSIT Portal', aliases: ['pvpsit portal', 'library portal', 'portal'] },
  { path: '/national-library', label: 'National Library', aliases: ['national library', 'national library of india', 'kolkata library'] },
  { path: '/research-papers', label: 'Research & Journals', aliases: ['research papers', 'research', 'journals', 'scholarly papers'] },
  { path: '/visual-studio', label: 'PDF & Visual Studio', aliases: ['visual studio', 'mind map', 'mind maps', 'tree diagram', 'napkin ai', 'bar graph'] },
  { path: '/discover', label: 'Book Discovery', aliases: ['book discovery', 'discovery', 'discover', 'catalog'] },
  { path: '/recommendations', label: 'Recommendations', aliases: ['recommendations', 'recommended'] },
  { path: '/book-bot', label: 'AI Book Bot', aliases: ['ai book bot', 'book bot', 'ai bot', 'chatbot', 'assistant', 'bot'] },
  { path: '/library-twin', label: 'Library Twin Map', aliases: ['library twin', 'library map', 'twin map', 'floor map', 'map'] },
  { path: '/exam-alerts', label: 'Exam Alerts (Live)', aliases: ['exam alerts', 'upcoming exams', 'gate 2027', 'ssc', 'rrb', 'ibps', 'appsc', 'nptel'] },
  { path: '/exam-hub', label: 'Exam Hub', aliases: ['exam hub', 'competitive exams', 'exams'] },
  { path: '/digital-library', label: 'Digital Library', aliases: ['digital library', 'ebooks', 'e-library'] },
  { path: '/academic-documents', label: 'Academic Repo', aliases: ['academic repo', 'academic repository', 'academic documents', 'question papers'] },
  { path: '/bookings', label: 'Seat Pre-Booking', aliases: ['seat pre-booking', 'seat booking', 'bookings', 'study pods', 'seats'] },
  { path: '/eprint', label: 'E-Print Flow', aliases: ['e-print', 'eprint', 'print flow', 'printing', 'print'] },
  { path: '/notifications', label: 'Notifications', aliases: ['notifications', 'alerts', 'reminders'] },
  { path: '/staff-management', label: 'Staff & Analytics', aliases: ['staff portal', 'staff management', 'staff', 'analytics'] },
];

function cleanTranscript(raw: string): string {
  return raw.trim().replace(/[.?!]+$/, '').trim();
}

export function parseVoiceCommand(rawTranscript: string): VoiceAction {
  const transcript = cleanTranscript(rawTranscript);
  const lower = transcript.toLowerCase();

  if (!lower) {
    return { type: 'bot-query', prompt: '' };
  }

  // Theme toggles
  if (/^(?:switch to |enable |turn on |set )?(dark mode|dark theme)$/i.test(lower)) {
    return { type: 'theme', theme: 'dark' };
  }
  if (/^(?:switch to |enable |turn on |set )?(light mode|light theme)$/i.test(lower)) {
    return { type: 'theme', theme: 'light' };
  }

  // Reset AI Book Bot chat
  if (/^(?:reset|clear|new)\s+(?:the\s+)?(?:chat|conversation|bot)$/i.test(lower)) {
    return { type: 'reset-bot' };
  }

  // Locate a specific rack (e.g., "locate rack A1" or "show RACK-B2")
  const rackMatch = lower.match(/^(?:locate|find|show|go to)\s+(?:rack[- ]?([a-z0-9]+))$/i);
  if (rackMatch?.[1]) {
    return { type: 'locate-rack', rackId: `RACK-${rackMatch[1].toUpperCase()}` };
  }

  // Navigation commands ("open ...", "go to ...", "show ...")
  const navMatch = lower.match(/^(?:open|go to|navigate to|show me|show)\s+(?:the\s+)?(.+)$/i);
  if (navMatch?.[1]) {
    const target = navMatch[1].trim();
    const matchedRoute = VOICE_ROUTES.find((route) =>
      route.aliases.some((alias) => target === alias || target.includes(alias))
    );
    if (matchedRoute) {
      return { type: 'navigate', path: matchedRoute.path, label: matchedRoute.label };
    }
  }

  // Direct route alias without verb (e.g., "book discovery", "library map")
  const directRoute = VOICE_ROUTES.find((route) => route.aliases.includes(lower));
  if (directRoute) {
    return { type: 'navigate', path: directRoute.path, label: directRoute.label };
  }

  // Explicit catalog search commands ("search for algorithms", "look up clean code")
  const searchMatch = transcript.match(/^(?:search(?:\s+for)?|look\s+up)\s+(.+)$/i);
  if (searchMatch?.[1]) {
    return { type: 'search', query: searchMatch[1].trim() };
  }

  const findBookMatch = transcript.match(/^find\s+(?:the\s+)?book\s+(.+)$/i);
  if (findBookMatch?.[1]) {
    return { type: 'search', query: findBookMatch[1].trim() };
  }

  // Everything else (e.g., interests, recommendation requests, follow-ups) goes to AI Book Bot
  return { type: 'bot-query', prompt: transcript };
}
