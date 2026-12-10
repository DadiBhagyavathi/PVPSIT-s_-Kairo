import { describe, expect, it } from 'vitest';
import { SEED_BOOKS, SEED_COPIES, SEED_LOANS, SEED_READING_LIST } from '@/data/seedData';
import { generateBotReply } from './bookBotEngine';

describe('bookBotEngine', () => {
  it('recommends AI and Machine Learning books when reader asks about ML interests', () => {
    const res = generateBotReply({
      message: 'I am interested in machine learning and neural networks',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
    });

    expect(res.detectedTopics).toContain('AI & Machine Learning');
    const titles = res.recommendations.map((r) => r.book.title);
    expect(titles.some((t) => /Pattern Recognition and Machine Learning|Deep Learning/i.test(t))).toBe(true);
    expect(res.recommendations[0].reasons.length).toBeGreaterThan(0);
  });

  it('uses selected reader interest profile chips when starting conversation', () => {
    const res = generateBotReply({
      message: 'suggest books',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
      context: {
        selectedInterests: ['electronics-signals'],
      },
    });

    expect(res.detectedTopics).toContain('Electronics & Signals');
    const subjects = res.recommendations.map((r) => r.book.subject);
    expect(
      subjects.some((s) => s === 'Analog Electronics' || s === 'Signals & Systems')
    ).toBe(true);
  });

  it('preserves topic context and filters to available copies on follow-up refinement', () => {
    const firstTurn = generateBotReply({
      message: 'Recommend algorithms and distributed systems books',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
    });

    const secondTurn = generateBotReply({
      message: 'Only show available copies',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
      context: firstTurn.nextContext,
    });

    expect(secondTurn.nextContext.availableOnly).toBe(true);
    expect(secondTurn.nextContext.inferredTopicIds.length).toBeGreaterThan(0);
    expect(secondTurn.recommendations.every((r) => r.availableCopies > 0)).toBe(true);
  });

  it('finds related titles for similarity queries', () => {
    const res = generateBotReply({
      message: 'Show me books similar to Introduction to Algorithms',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
    });

    expect(res.recommendations.length).toBeGreaterThan(0);
    expect(res.recommendations[0].book.id).not.toBe('BK-001');
    expect(
      res.recommendations.some((r) =>
        r.reasons.some((reason) => /Related to/i.test(reason))
      )
    ).toBe(true);
  });

  it('understands Telugu queries and generates bilingual English + Telugu voice summaries', () => {
    const res = generateBotReply({
      message: 'మెషిన్ లెర్నింగ్ పుస్తకాలు చెప్పు',
      books: SEED_BOOKS,
      copies: SEED_COPIES,
      loans: SEED_LOANS,
      readingList: SEED_READING_LIST,
    });

    expect(res.detectedLanguage).toBe('te');
    expect(res.detectedTopics).toContain('AI & Machine Learning');
    expect(res.teluguReply).toContain('పుస్తకాలు');
    expect(res.spokenSummaryTe).toContain('కాపీలు అందుబాటులో ఉన్నాయి');
    expect(res.spokenSummaryTePhonetic).toContain('Telugu lo:');
    expect(res.spokenSummaryEn).toContain('Top picks:');
  });
});
