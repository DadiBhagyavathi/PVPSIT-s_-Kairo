import React, { useEffect, useMemo, useState } from 'react';
import { BellRing, BookmarkCheck, BookmarkPlus, CheckCircle2, MapPin, RotateCcw, Search, Star } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Modal, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { useDebounce } from '@/hooks';
import { apiPost, isRemoteReady, kairoDataStore, localDataStore } from '@/services/dataStore';
import { Book, BookCopy, Loan, NotificationItem, ReadingListItem } from '@/types';
import { addDaysIso, todayIso } from '@/utils/date';

export const BookDiscoveryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [readingList, setReadingList] = useState<ReadingListItem[]>([]);
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const debouncedQuery = useDebounce(query, 180);

  const [branchFilter, setBranchFilter] = useState('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setQuery(qParam);
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getReadingList(),
    ]).then(([b, c, l, rl]) => {
      setBooks(b.filter((item) => !item.archived));
      setCopies(c);
      setLoans(l);
      setReadingList(rl);
    });
  }, []);

  const branches = useMemo(() => ['All', ...Array.from(new Set(books.map((b) => b.branch)))], [books]);
  const semesters = useMemo(() => ['All', ...Array.from(new Set(books.map((b) => b.semester)))], [books]);
  const subjects = useMemo(() => ['All', ...Array.from(new Set(books.map((b) => b.subject)))], [books]);
  const categories = useMemo(() => ['All', ...Array.from(new Set(books.map((b) => b.category)))], [books]);
  const years = useMemo(
    () => ['All', ...Array.from(new Set(books.map((b) => String(b.year)))).sort((a, b) => Number(b) - Number(a))],
    [books]
  );

  const savedBookIds = useMemo(
    () => new Set(readingList.filter((r) => !user || r.userId === user.id).map((r) => r.bookId)),
    [readingList, user]
  );

  const activeBorrowedBookIds = useMemo(
    () => new Set(loans.filter((l) => l.status !== 'returned' && (!user || l.userId === user.id)).map((l) => l.bookId)),
    [loans, user]
  );

  const copySummary = useMemo(() => {
    const map = new Map<string, { available: number; total: number; list: BookCopy[] }>();
    books.forEach((b) => {
      const list = copies.filter((c) => c.bookId === b.id);
      map.set(b.id, {
        total: list.length,
        available: list.filter((c) => c.status === 'available').length,
        list,
      });
    });
    return map;
  }, [books, copies]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    branchFilter !== 'All' ||
    semesterFilter !== 'All' ||
    subjectFilter !== 'All' ||
    categoryFilter !== 'All' ||
    yearFilter !== 'All' ||
    availableOnly;

  const clearFilters = () => {
    setQuery('');
    setBranchFilter('All');
    setSemesterFilter('All');
    setSubjectFilter('All');
    setCategoryFilter('All');
    setYearFilter('All');
    setAvailableOnly(false);
  };

  const filteredBooks = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (branchFilter !== 'All' && book.branch !== branchFilter) return false;
      if (semesterFilter !== 'All' && book.semester !== semesterFilter) return false;
      if (subjectFilter !== 'All' && book.subject !== subjectFilter) return false;
      if (categoryFilter !== 'All' && book.category !== categoryFilter) return false;
      if (yearFilter !== 'All' && String(book.year) !== yearFilter) return false;
      const stats = copySummary.get(book.id);
      if (availableOnly && (!stats || stats.available === 0)) return false;
      if (!q) return true;
      const haystack = [
        book.title,
        book.author,
        book.isbn,
        book.subject,
        book.branch,
        book.category,
        book.ddc,
        book.rackId,
        ...book.authors,
        ...book.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    books,
    debouncedQuery,
    branchFilter,
    semesterFilter,
    subjectFilter,
    categoryFilter,
    yearFilter,
    availableOnly,
    copySummary,
  ]);

  const handleBorrowCopy = async (book: Book, copy: BookCopy) => {
    if (!user) return;
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ loan: Loan; copy: BookCopy; notification: NotificationItem }>(
          '/api/loans/borrow',
          { bookId: book.id, copyId: copy.id, userId: user.id, userName: user.name }
        );
        const nextCopies = copies.map((c) => (c.id === copy.id ? res.copy : c));
        const nextLoans = [res.loan, ...loans];
        setCopies(nextCopies);
        setLoans(nextLoans);
        await localDataStore.catalog.saveCopies(nextCopies);
        await localDataStore.catalog.saveLoans(nextLoans);
        notify(`Borrowed "${book.title}" — due ${res.loan.dueDate}`, 'success');
        return;
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not borrow copy.', 'warning');
      return;
    }

    const nextCopies = copies.map((c) =>
      c.id === copy.id ? { ...c, status: 'loaned' as const, reservedBy: undefined } : c
    );
    const newLoan: Loan = {
      id: `LN-${Date.now().toString().slice(-4)}`,
      userId: user.id,
      userName: user.name,
      bookCopyId: copy.id,
      bookId: book.id,
      issueDate: todayIso(),
      dueDate: addDaysIso(14),
      status: 'active',
    };
    const nextLoans = [newLoan, ...loans];

    setCopies(nextCopies);
    setLoans(nextLoans);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    await kairoDataStore.catalog.saveLoans(nextLoans);

    const notifs = await kairoDataStore.operations.getNotifications();
    await kairoDataStore.operations.saveNotifications([
      {
        id: `NTF-${Date.now()}`,
        userId: user.id,
        title: 'Book Checked Out',
        message: `"${book.title}" (${copy.barcode}) is due on ${newLoan.dueDate}.`,
        category: 'due',
        createdAt: new Date().toISOString(),
        actionPath: '/dashboard',
      },
      ...notifs,
    ]);

    notify(`Borrowed "${book.title}" — due ${newLoan.dueDate}`, 'success');
  };

  const handleReserveOrWaitlist = async (book: Book, copy: BookCopy) => {
    if (!user) return;
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ copy: BookCopy; notification: NotificationItem }>(
          `/api/copies/${copy.id}/reserve`,
          { userId: user.id }
        );
        const nextCopies = copies.map((c) => (c.id === copy.id ? res.copy : c));
        setCopies(nextCopies);
        await localDataStore.catalog.saveCopies(nextCopies);
        notify(res.notification.message, 'success');
        return;
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not reserve copy.', 'warning');
      return;
    }

    const isAvail = copy.status === 'available';
    const nextCopies = copies.map((c) =>
      c.id === copy.id
        ? isAvail
          ? { ...c, status: 'reserved' as const, reservedBy: user.id }
          : { ...c, waitlistUserId: user.id }
        : c
    );
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveCopies(nextCopies);

    const notifs = await kairoDataStore.operations.getNotifications();
    const message = isAvail
      ? `"${book.title}" (${copy.barcode}) is held for pickup at the Help Desk.`
      : `You are on the waitlist for "${book.title}" (${copy.barcode}). You'll be alerted when returned.`;
    await kairoDataStore.operations.saveNotifications([
      {
        id: `NTF-${Date.now()}`,
        userId: user.id,
        title: isAvail ? 'Book Copy Reserved' : 'Added to Availability Waitlist',
        message,
        category: 'availability',
        createdAt: new Date().toISOString(),
        actionPath: '/discover',
      },
      ...notifs,
    ]);
    notify(message, 'success');
  };

  const handleSaveToReadingList = async (book: Book) => {
    if (!user) return;
    if (savedBookIds.has(book.id)) {
      notify('Already in your reading list.', 'info');
      return;
    }
    const current = await kairoDataStore.operations.getReadingList();
    const next = [
      {
        id: `RL-${Date.now()}`,
        userId: user.id,
        bookId: book.id,
        addedAt: todayIso(),
        note: `Saved from discovery (${book.subject})`,
      },
      ...current,
    ];
    setReadingList(next);
    await kairoDataStore.operations.saveReadingList(next);
    notify(`Saved "${book.title}" to your reading list.`, 'success');
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Book Discovery</h1>
          <p className="kairo-page-subtitle">
            Search by title, author, ISBN, subject, branch, category, or DDC and locate shelf positions.
          </p>
        </div>
        <Badge tone="primary">{filteredBooks.length} of {books.length} titles</Badge>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-subtle)',
                }}
              />
              <input
                className="kairo-input"
                style={{ paddingLeft: '36px' }}
                placeholder="Search title, author, ISBN, DDC (e.g., 005.1), subject, or rack..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              <span>Available copies only</span>
            </label>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={clearFilters}>
                <RotateCcw size={14} /> Clear Filters
              </Button>
            )}
          </div>

          <div className="kairo-grid kairo-grid-4">
            <select aria-label="Filter by branch" className="kairo-select" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Branches / Depts' : b}
                </option>
              ))}
            </select>

            <select aria-label="Filter by semester" className="kairo-select" value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
              {semesters.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Semesters' : `Semester ${s}`}
                </option>
              ))}
            </select>

            <select aria-label="Filter by subject" className="kairo-select" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub === 'All' ? 'All Subjects' : sub}
                </option>
              ))}
            </select>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <select aria-label="Filter by category" className="kairo-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'Category' : cat}
                  </option>
                ))}
              </select>
              <select aria-label="Filter by year" className="kairo-select" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y === 'All' ? 'Year' : y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Card>

      {filteredBooks.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)' }}>
            No books matched your filters. Try clearing your search or dropdown filters.
          </div>
        </Card>
      ) : (
        <div className="kairo-grid kairo-grid-3">
          {filteredBooks.map((book) => {
            const stats = copySummary.get(book.id) ?? { available: 0, total: 0, list: [] };
            const firstCopy = stats.list[0];
            const isSaved = savedBookIds.has(book.id);
            const isBorrowed = activeBorrowedBookIds.has(book.id);
            return (
              <Card key={book.id} padded={false} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ height: '6px', background: book.coverColor }} />
                <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <Badge tone="primary">{book.branch} · Sem {book.semester}</Badge>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', fontWeight: 600 }}>
                      <Star size={14} fill="#f59e0b" color="#f59e0b" />
                      {book.rating.toFixed(1)}
                    </span>
                  </div>

                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, lineHeight: 1.3 }}>{book.title}</h3>
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {book.authors.join(', ')}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-subtle)', marginTop: '2px' }}>
                      {book.edition} · ISBN {book.isbn} · DDC {book.ddc}
                    </div>
                  </div>

                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    <strong>Subject:</strong> {book.subject} ({book.category}, {book.year})
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: 'auto' }}>
                    <Badge tone={stats.available > 0 ? 'success' : 'warning'}>
                      {stats.available}/{stats.total} available
                    </Badge>
                    <Badge tone="neutral">
                      Floor {firstCopy?.floor ?? 1} · {firstCopy?.section ?? 'Stacks'} · {book.rackId} · {book.shelf}
                    </Badge>
                    {isBorrowed && <Badge tone="info">Borrowed by you</Badge>}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                    <Button variant="primary" size="sm" style={{ flex: 1 }} onClick={() => setSelectedBook(book)}>
                      Details
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isSaved}
                      onClick={() => handleSaveToReadingList(book)}
                      title="Save to reading list"
                    >
                      {isSaved ? <BookmarkCheck size={15} /> : <BookmarkPlus size={15} />}
                      {isSaved ? 'Saved' : 'Save'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/library-twin?rack=${book.rackId}&book=${book.id}`)}
                      title="Locate on Library Twin Map"
                    >
                      <MapPin size={15} /> Locate
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selectedBook)}
        onClose={() => setSelectedBook(null)}
        title={selectedBook?.title ?? ''}
        footer={
          selectedBook && (
            <>
              <Button variant="ghost" disabled={savedBookIds.has(selectedBook.id)} onClick={() => handleSaveToReadingList(selectedBook)}>
                {savedBookIds.has(selectedBook.id) ? <BookmarkCheck size={15} /> : <BookmarkPlus size={15} />}
                {savedBookIds.has(selectedBook.id) ? 'Saved' : 'Save'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const b = selectedBook;
                  setSelectedBook(null);
                  navigate(`/library-twin?rack=${b.rackId}&book=${b.id}`);
                }}
              >
                <MapPin size={15} /> Locate on Twin Map
              </Button>
            </>
          )
        }
      >
        {selectedBook && (
          <div style={{ display: 'grid', gap: '14px' }}>
            <div style={{ fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              <strong>Authors:</strong> {selectedBook.authors.join(', ')} <br />
              <strong>Edition:</strong> {selectedBook.edition} · <strong>Year:</strong> {selectedBook.year} <br />
              <strong>ISBN:</strong> {selectedBook.isbn} · <strong>DDC:</strong> {selectedBook.ddc} <br />
              <strong>Branch / Sem:</strong> {selectedBook.branch} · Semester {selectedBook.semester} <br />
              <strong>Location:</strong> Floor 1 · {selectedBook.rackId} · Shelf {selectedBook.shelf}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>Physical Copies</h4>
              <div style={{ display: 'grid', gap: '8px' }}>
                {(copySummary.get(selectedBook.id)?.list ?? []).map((copy) => {
                  const isReservedForMe = copy.status === 'reserved' && copy.reservedBy === user?.id;
                  const isWaitlistedByMe = copy.waitlistUserId === user?.id;
                  return (
                    <div
                      key={copy.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{copy.barcode}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Floor {copy.floor} · {copy.section} · {copy.rack} Shelf {copy.shelf}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        {(copy.status === 'available' || isReservedForMe) && (
                          <>
                            <Button size="sm" onClick={() => handleBorrowCopy(selectedBook, copy)}>
                              <CheckCircle2 size={14} /> Borrow
                            </Button>
                            {copy.status === 'available' && (
                              <Button size="sm" variant="secondary" onClick={() => handleReserveOrWaitlist(selectedBook, copy)}>
                                Reserve
                              </Button>
                            )}
                          </>
                        )}
                        {copy.status === 'loaned' && (
                          <>
                            <Badge tone="warning">loaned</Badge>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isWaitlistedByMe}
                              onClick={() => handleReserveOrWaitlist(selectedBook, copy)}
                            >
                              <BellRing size={13} /> {isWaitlistedByMe ? 'Waitlisted' : 'Notify Me'}
                            </Button>
                          </>
                        )}
                        {copy.status !== 'available' && copy.status !== 'loaned' && !isReservedForMe && (
                          <Badge tone="neutral">{copy.status}</Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
