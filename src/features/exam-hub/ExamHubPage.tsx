import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookmarkPlus, ExternalLink, GraduationCap, MapPin, Search } from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { kairoDataStore } from '@/services/dataStore';
import { Book, BookCopy, DigitalResource } from '@/types';
import { todayIso } from '@/utils/date';

const EXAM_TRACKS = ['All', 'GATE CSE', 'GATE ECE', 'GATE EEE', 'ESE', 'UPSC', 'APPSC', 'GRE', 'CAT', 'Others'] as const;

export const ExamHubPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [resources, setResources] = useState<DigitalResource[]>([]);
  const [track, setTrack] = useState<(typeof EXAM_TRACKS)[number]>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.documents.getDigitalResources(),
    ]).then(([b, c, r]) => {
      setBooks(b.filter((item) => !item.archived));
      setCopies(c);
      setResources(r);
    });
  }, []);

  const examBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      const text = `${b.title} ${b.subject} ${b.category} ${b.branch}`.toLowerCase();
      const isExamRelevant =
        b.category === 'Competitive Exam' ||
        b.category === 'Core Textbook' ||
        text.includes('gate') ||
        text.includes('upsc');
      if (!isExamRelevant) return false;

      if (track !== 'All') {
        if (track === 'GATE CSE' && !(text.includes('gate cse') || b.branch === 'CSE')) return false;
        if (track === 'GATE ECE' && !(text.includes('gate ece') || b.branch === 'ECE')) return false;
        if (track === 'GATE EEE' && !(text.includes('gate eee') || b.branch === 'EEE')) return false;
        if (track === 'ESE' && !(text.includes('ese') || b.branch === 'ECE' || b.branch === 'EEE')) return false;
        if (track === 'UPSC' && !text.includes('upsc')) return false;
        if (track === 'APPSC' && !text.includes('appsc')) return false;
        if (track === 'GRE' && !text.includes('gre')) return false;
        if (track === 'CAT' && !text.includes('cat')) return false;
        if (track === 'Others' && b.category !== 'Core Textbook') return false;
      }

      if (!q) return true;
      return text.includes(q) || b.author.toLowerCase().includes(q);
    });
  }, [books, track, query]);

  const saveToReadingList = async (book: Book) => {
    if (!user) return;
    const current = await kairoDataStore.operations.getReadingList();
    if (current.some((r) => r.bookId === book.id && r.userId === user.id)) {
      notify('Already in your reading list.', 'info');
      return;
    }
    await kairoDataStore.operations.saveReadingList([
      {
        id: `RL-${Date.now()}`,
        userId: user.id,
        bookId: book.id,
        addedAt: todayIso(),
        note: `Exam Hub (${track})`,
      },
      ...current,
    ]);
    notify(`Saved "${book.title}" to reading list.`, 'success');
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Competitive Exam Hub</h1>
          <p className="kairo-page-subtitle">
            GATE (CSE, ECE, EEE), ESE, UPSC, APPSC, GRE, CAT reference books, rack locations, and NPTEL/digital links.
          </p>
        </div>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }}
            />
            <input
              className="kairo-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search exam guides, core subjects, or authors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {EXAM_TRACKS.map((t) => (
              <Button
                key={t}
                size="sm"
                variant={track === t ? 'primary' : 'secondary'}
                onClick={() => setTrack(t)}
              >
                {t}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gap: '20px' }}>
        <Card title={`Recommended Books (${examBooks.length})`} subtitle="Live shelf availability in Reference & Stack sections">
          <div className="kairo-grid kairo-grid-3">
            {examBooks.map((book) => {
              const bookCopies = copies.filter((c) => c.bookId === book.id);
              const avail = bookCopies.filter((c) => c.status === 'available').length;
              return (
                <div
                  key={book.id}
                  style={{
                    padding: '15px',
                    borderRadius: '12px',
                    border: '1px solid var(--border)',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Badge tone="primary">
                      <GraduationCap size={12} /> {book.category}
                    </Badge>
                    <Badge tone={avail > 0 ? 'success' : 'warning'}>
                      {avail}/{bookCopies.length} avail
                    </Badge>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '15px' }}>{book.title}</div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    {book.author} · {book.subject}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    Floor 1 · {book.rackId} · Shelf {book.shelf}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <Button size="sm" variant="secondary" onClick={() => navigate(`/library-twin?rack=${book.rackId}&book=${book.id}`)}>
                      <MapPin size={14} /> Locate
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => saveToReadingList(book)}>
                      <BookmarkPlus size={14} /> Save
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Digital Prep & NPTEL Resources" subtitle="Verified institutional and open resources">
          <div className="kairo-grid kairo-grid-3">
            {resources.slice(0, 3).map((res) => (
              <div key={res.id} style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border)', display: 'grid', gap: '8px' }}>
                <Badge tone="info">{res.resourceType}</Badge>
                <div style={{ fontWeight: 700 }}>{res.title}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{res.accessInstructions}</div>
                <a href={res.resourceUrl} target="_blank" rel="noreferrer" className="kairo-btn kairo-btn-secondary kairo-btn-sm">
                  <ExternalLink size={14} /> Open Resource
                </a>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
