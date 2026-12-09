import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookmarkMinus, Bot, MapPin, Sparkles, Star } from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { kairoDataStore } from '@/services/dataStore';
import { Book, Loan, ReadingListItem } from '@/types';

interface ScoredBook {
  book: Book;
  score: number;
  reasons: string[];
}

export const RecommendationsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [readingList, setReadingList] = useState<ReadingListItem[]>([]);

  useEffect(() => {
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getReadingList(),
    ]).then(([b, l, rl]) => {
      setBooks(b.filter((item) => !item.archived));
      setLoans(l);
      setReadingList(rl);
    });
  }, []);

  const recommendations = useMemo<ScoredBook[]>(() => {
    const userLoans = loans.filter((l) => l.userId === user?.id);
    const borrowedBookIds = new Set(userLoans.map((l) => l.bookId));
    const savedBookIds = new Set(readingList.filter((r) => r.userId === user?.id).map((r) => r.bookId));

    const interestSubjects = new Set<string>();
    const interestTags = new Set<string>();
    books.forEach((b) => {
      if (borrowedBookIds.has(b.id) || savedBookIds.has(b.id)) {
        interestSubjects.add(b.subject);
        b.tags.forEach((t) => interestTags.add(t));
      }
    });

    return books
      .filter((b) => !borrowedBookIds.has(b.id))
      .map((book) => {
        let score = book.rating * 10;
        const reasons: string[] = [];

        if (user && (book.branch === user.branch || book.branch === 'All Branches')) {
          score += 22;
          reasons.push(`Rule: Matches your ${user.branch} branch`);
        }
        if (user && book.semester === user.semester) {
          score += 18;
          reasons.push(`Rule: Mapped to Semester ${user.semester}`);
        }
        if (interestSubjects.has(book.subject) || book.tags.some((t) => interestTags.has(t))) {
          score += 16;
          reasons.push(`Rule: Similar subject (${book.subject}) to your saved/borrowed books`);
        }
        if (book.year >= 2022) {
          score += 8;
          reasons.push(`Rule: Recent edition (${book.year})`);
        }
        if (reasons.length === 0) {
          reasons.push(`Rule: High-rated ${book.category}`);
        }
        return { book, score, reasons };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [books, loans, readingList, user]);

  const userSavedItems = useMemo(
    () =>
      readingList
        .filter((r) => !user || r.userId === user.id)
        .map((item) => ({
          item,
          book: books.find((b) => b.id === item.bookId),
        }))
        .filter((x): x is { item: ReadingListItem; book: Book } => Boolean(x.book)),
    [readingList, books, user]
  );

  const handleRemoveSaved = async (id: string) => {
    const next = readingList.filter((r) => r.id !== id);
    setReadingList(next);
    await kairoDataStore.operations.saveReadingList(next);
    notify('Removed from reading list.', 'info');
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Rule-Based Recommendations</h1>
          <p className="kairo-page-subtitle">
            Transparent rule matching based on your branch, semester, subject history, edition recency, and reading list (no AI claims).
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/book-bot')}>
          <Bot size={15} /> Ask AI Book Bot
        </Button>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <Card title="Recommended Titles" subtitle="Each card displays the exact rule(s) that matched">
          <div className="kairo-grid kairo-grid-3">
            {recommendations.map(({ book, reasons }) => (
              <div
                key={book.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  background: 'var(--surface-muted)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge tone="primary">
                    <Sparkles size={12} /> {book.branch} · Sem {book.semester}
                  </Badge>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', fontWeight: 600 }}>
                    <Star size={14} fill="#f59e0b" color="#f59e0b" /> {book.rating.toFixed(1)}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>{book.title}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  {book.authors.join(', ')} · {book.edition}
                </div>
                <div style={{ display: 'grid', gap: '4px' }}>
                  {reasons.map((r) => (
                    <div key={r} style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 600 }}>
                      • {r}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 'auto', display: 'flex', gap: '8px' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onClick={() => navigate(`/library-twin?rack=${book.rackId}&book=${book.id}`)}
                  >
                    <MapPin size={14} /> {book.rackId}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate(`/discover?q=${encodeURIComponent(book.title)}`)}
                  >
                    Details
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Your Saved Reading List" subtitle="Books bookmarked for coursework & exams">
          {userSavedItems.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>
              Your reading list is empty. Save books from Book Discovery or Exam Hub to track them here.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {userSavedItems.map(({ item, book }) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{book.title}</div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      {book.rackId} · Shelf {book.shelf} {item.note ? `· ${item.note}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/library-twin?rack=${book.rackId}&book=${book.id}`)}
                    >
                      <MapPin size={14} /> Locate
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleRemoveSaved(item.id)}>
                      <BookmarkMinus size={14} /> Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
