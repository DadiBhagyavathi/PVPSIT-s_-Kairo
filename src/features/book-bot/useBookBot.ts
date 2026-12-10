import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { apiPost, isRemoteReady, kairoDataStore } from '@/services/dataStore';
import { Book, BookCopy, Loan, ReadingListItem } from '@/types';
import { todayIso } from '@/utils/date';
import {
  BotBookRecommendation,
  BotConversationContext,
  generateBotReply,
  READER_INTEREST_TOPICS,
} from './bookBotEngine';

export interface BotChatMessage {
  id: string;
  sender: 'user' | 'bot';
  provider?: 'gemini' | 'catalog';
  model?: string;
  text: string;
  teluguText?: string;
  spokenEn?: string;
  spokenTe?: string;
  spokenTePhonetic?: string;
  recommendations?: BotBookRecommendation[];
  detectedTopics?: string[];
  followUpPrompts?: string[];
  createdAt: string;
}

interface GeminiStatusResponse {
  configured: boolean;
  model: string;
  endpoint: string;
}

interface GeminiChatResponse {
  provider: 'gemini';
  model: string;
  reply: string;
  teluguReply?: string;
  spokenSummaryEn?: string;
  spokenSummaryTe?: string;
  spokenSummaryTePhonetic?: string;
  recommendations?: BotBookRecommendation[];
  detectedTopics?: string[];
  followUpPrompts?: string[];
}

const GEMINI_KEY_STORAGE = 'kairo_gemini_api_key';

function loadSavedGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

const STARTER_PROMPTS = [
  'I want to learn AI & Machine Learning from scratch',
  'Suggest books for backend & distributed systems',
  'Best GATE & competitive exam guides available now',
  'Recommend books for my branch and semester',
];

function getInterestStorageKey(userId?: string): string {
  return `kairo_bot_interests_${userId ?? 'guest'}`;
}

function loadSavedInterests(userId?: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getInterestStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function buildWelcomeMessage(firstName: string | undefined, selectedInterests: string[]): BotChatMessage {
  const topicLabels = selectedInterests
    .map((id) => READER_INTEREST_TOPICS.find((t) => t.id === id)?.label)
    .filter((x): x is string => Boolean(x));

  const intro = topicLabels.length
    ? `Hi${firstName ? ` ${firstName}` : ''}! I'm **Kairo Book Bot**. I see you're interested in **${topicLabels.join(', ')}**. Ask me anything or tap a prompt below for tailored shelf picks!`
    : `Hi${firstName ? ` ${firstName}` : ''}! I'm **Kairo Book Bot**. Tell me what subjects, skills, or exams you're curious about — I'll recommend the best books from our library with live shelf availability.`;

  const teluguIntro = `నమస్కారం${firstName ? ` ${firstName}` : ''}! నేను **కైరో బుక్ బాట్**. మీకు కావలసిన సబ్జెక్టులు లేదా పరీక్షల గురించి తెలుగు లేదా ఇంగ్లీష్‌లో అడగండి — లైబ్రరీ పుస్తకాలు మరియు ర్యాక్ వివరాలను వెంటనే చెబుతాను.`;

  return {
    id: 'bot-welcome',
    sender: 'bot',
    text: intro,
    teluguText: teluguIntro,
    spokenEn: intro,
    spokenTe: teluguIntro,
    spokenTePhonetic: `Namaskaram${firstName ? ` ${firstName}` : ''}! Nenu Kairo Book Bot. Meeku kavalsina books gurinchi Telugu leda English lo adagandi.`,
    followUpPrompts: STARTER_PROMPTS,
    createdAt: new Date().toISOString(),
  };
}

export function useBookBot() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [readingList, setReadingList] = useState<ReadingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState(false);
  const [geminiServerConfigured, setGeminiServerConfigured] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(() => loadSavedGeminiKey());

  const [selectedInterests, setSelectedInterests] = useState<string[]>(() =>
    loadSavedInterests(user?.id)
  );

  const [context, setContext] = useState<BotConversationContext>(() => ({
    selectedInterests: loadSavedInterests(user?.id),
    inferredTopicIds: [],
    availableOnly: false,
    lastRecommendedIds: [],
  }));

  const [messages, setMessages] = useState<BotChatMessage[]>(() => [
    buildWelcomeMessage(user?.name.split(' ')[0], loadSavedInterests(user?.id)),
  ]);

  useEffect(() => {
    const saved = loadSavedInterests(user?.id);
    setSelectedInterests(saved);
    setContext({
      selectedInterests: saved,
      inferredTopicIds: [],
      availableOnly: false,
      lastRecommendedIds: [],
    });
    setMessages([buildWelcomeMessage(user?.name.split(' ')[0], saved)]);
  }, [user?.id, user?.name]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getReadingList(),
    ]).then(([b, c, l, rl]) => {
      if (!active) return;
      setBooks(b);
      setCopies(c);
      setLoans(l);
      setReadingList(rl);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!(await isRemoteReady())) return;
      try {
        const res = await fetch('/api/bot/gemini/status', {
          headers: geminiApiKey ? { 'x-gemini-key': geminiApiKey } : undefined,
        });
        if (!res.ok) return;
        const data = (await res.json()) as GeminiStatusResponse;
        if (!active) return;
        setGeminiServerConfigured(Boolean(data.configured));
        if (data.model) setGeminiModel(data.model);
      } catch {
        // Ignore status check failures in offline mode
      }
    })();
    return () => {
      active = false;
    };
  }, [geminiApiKey]);

  const setGeminiApiKey = useCallback((nextKey: string) => {
    const trimmed = nextKey.trim();
    setGeminiApiKeyState(trimmed);
    if (typeof window !== 'undefined') {
      if (trimmed) {
        window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
    }
  }, []);

  const geminiReady = geminiServerConfigured || Boolean(geminiApiKey.trim());

  const savedBookIds = useMemo(
    () => new Set(readingList.filter((r) => !user || r.userId === user.id).map((r) => r.bookId)),
    [readingList, user]
  );

  const toggleInterest = useCallback(
    (topicId: string) => {
      setSelectedInterests((prev) => {
        const next = prev.includes(topicId)
          ? prev.filter((id) => id !== topicId)
          : [...prev, topicId];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(getInterestStorageKey(user?.id), JSON.stringify(next));
        }
        setContext((ctx) => ({ ...ctx, selectedInterests: next }));
        return next;
      });
    },
    [user?.id]
  );

  const clearInterests = useCallback(() => {
    setSelectedInterests([]);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(getInterestStorageKey(user?.id), JSON.stringify([]));
    }
    setContext((ctx) => ({ ...ctx, selectedInterests: [] }));
  }, [user?.id]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const userMsg: BotChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
      };

      const appendLocalFallback = (prefixNote?: string) => {
        const reply = generateBotReply({
          message: trimmed,
          books,
          copies,
          loans,
          readingList,
          user,
          context: {
            ...context,
            selectedInterests,
          },
        });

        const botMsg: BotChatMessage = {
          id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender: 'bot',
          provider: 'catalog',
          text: prefixNote ? `${prefixNote}\n\n${reply.reply}` : reply.reply,
          teluguText: reply.teluguReply,
          spokenEn: reply.spokenSummaryEn,
          spokenTe: reply.spokenSummaryTe,
          spokenTePhonetic: reply.spokenSummaryTePhonetic,
          recommendations: reply.recommendations,
          detectedTopics: reply.detectedTopics,
          followUpPrompts: reply.followUpPrompts,
          createdAt: new Date().toISOString(),
        };

        setContext(reply.nextContext);
        setMessages((prev) => [...prev, botMsg]);
      };

      const canTryGemini = geminiReady && (await isRemoteReady());
      if (!canTryGemini) {
        setMessages((prev) => [...prev, userMsg]);
        appendLocalFallback();
        return;
      }

      setMessages((prev) => [...prev, userMsg]);
      setResponding(true);
      try {
        const res = await apiPost<GeminiChatResponse>('/api/bot/chat', {
          message: trimmed,
          selectedInterests,
          history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
          user: user
            ? {
                id: user.id,
                name: user.name,
                role: user.role,
                branch: user.branch,
                semester: user.semester,
              }
            : null,
          apiKey: geminiApiKey.trim() || undefined,
        });

        const botMsg: BotChatMessage = {
          id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender: 'bot',
          provider: 'gemini',
          model: res.model || geminiModel,
          text: res.reply,
          teluguText: res.teluguReply || undefined,
          spokenEn: res.spokenSummaryEn || res.reply,
          spokenTe: res.spokenSummaryTe || res.teluguReply || undefined,
          spokenTePhonetic: res.spokenSummaryTePhonetic || undefined,
          recommendations: res.recommendations,
          detectedTopics: res.detectedTopics,
          followUpPrompts: res.followUpPrompts,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, botMsg]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed';
        notify(`Gemini fallback: ${msg}`, 'warning');
        appendLocalFallback();
      } finally {
        setResponding(false);
      }
    },
    [books, copies, loans, readingList, user, context, selectedInterests, geminiReady, geminiApiKey, geminiModel, messages, notify]
  );

  const suggestFromProfileInterests = useCallback(() => {
    if (selectedInterests.length === 0) {
      sendMessage('Recommend books for my branch and semester');
      return;
    }
    const labels = selectedInterests
      .map((id) => READER_INTEREST_TOPICS.find((t) => t.id === id)?.label)
      .filter((x): x is string => Boolean(x));
    sendMessage(`Suggest books for my interests: ${labels.join(', ')}`);
  }, [selectedInterests, sendMessage]);

  const saveToReadingList = useCallback(
    async (book: Book) => {
      if (!user) return;
      const current = await kairoDataStore.operations.getReadingList();
      if (current.some((r) => r.bookId === book.id && r.userId === user.id)) {
        notify('Already in your reading list.', 'info');
        return;
      }
      const next: ReadingListItem[] = [
        {
          id: `RL-${Date.now()}`,
          userId: user.id,
          bookId: book.id,
          addedAt: todayIso(),
          note: `Recommended by Kairo Book Bot (${book.subject})`,
        },
        ...current,
      ];
      setReadingList(next);
      await kairoDataStore.operations.saveReadingList(next);
      notify(`Saved "${book.title}" to your reading list.`, 'success');
    },
    [user, notify]
  );

  const resetChat = useCallback(() => {
    setContext({
      selectedInterests,
      inferredTopicIds: [],
      availableOnly: false,
      lastRecommendedIds: [],
    });
    setMessages([buildWelcomeMessage(user?.name.split(' ')[0], selectedInterests)]);
  }, [selectedInterests, user?.name]);

  return {
    books,
    loans,
    readingList,
    savedBookIds,
    loading,
    responding,
    geminiReady,
    geminiModel,
    geminiApiKey,
    setGeminiApiKey,
    messages,
    selectedInterests,
    toggleInterest,
    clearInterests,
    sendMessage,
    suggestFromProfileInterests,
    saveToReadingList,
    resetChat,
  };
}
