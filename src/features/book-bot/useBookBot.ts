import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { kairoDataStore } from '@/services/dataStore';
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
  text: string;
  recommendations?: BotBookRecommendation[];
  detectedTopics?: string[];
  followUpPrompts?: string[];
  createdAt: string;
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

  return {
    id: 'bot-welcome',
    sender: 'bot',
    text: intro,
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
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const userMsg: BotChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
      };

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
        text: reply.reply,
        recommendations: reply.recommendations,
        detectedTopics: reply.detectedTopics,
        followUpPrompts: reply.followUpPrompts,
        createdAt: new Date().toISOString(),
      };

      setContext(reply.nextContext);
      setMessages((prev) => [...prev, userMsg, botMsg]);
    },
    [books, copies, loans, readingList, user, context, selectedInterests]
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
