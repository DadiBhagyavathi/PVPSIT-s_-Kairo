import { useEffect, useMemo, useState } from 'react';
import { kairoDataStore } from '@/services/dataStore';
import { Book, BookCopy } from '@/types';
import { computeRouteToRack, floorLayout } from '../service';

export function useLibraryTwin(initialRackId?: string, initialBookId?: string) {
  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [selectedRackId, setSelectedRackId] = useState<string>(initialRackId || 'RACK-A1');
  const [selectedBookId, setSelectedBookId] = useState<string | undefined>(initialBookId);
  const [startWaypointId, setStartWaypointId] = useState<string>('WP-ENTRANCE');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([kairoDataStore.catalog.getBooks(), kairoDataStore.catalog.getCopies()]).then(
      ([loadedBooks, loadedCopies]) => {
        if (!active) return;
        setBooks(loadedBooks);
        setCopies(loadedCopies);
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialRackId) setSelectedRackId(initialRackId);
  }, [initialRackId]);

  useEffect(() => {
    if (initialBookId) setSelectedBookId(initialBookId);
  }, [initialBookId]);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId),
    [books, selectedBookId]
  );

  const rackBooks = useMemo(
    () => books.filter((b) => b.rackId === selectedRackId),
    [books, selectedRackId]
  );

  const rackStats = useMemo(() => {
    const map = new Map<string, { totalCopies: number; availableCopies: number; bookCount: number }>();
    floorLayout.racks.forEach((rack) => {
      const booksOnRack = books.filter((b) => b.rackId === rack.id);
      const bookIds = new Set(booksOnRack.map((b) => b.id));
      const rackCopies = copies.filter((c) => bookIds.has(c.bookId));
      map.set(rack.id, {
        bookCount: booksOnRack.length,
        totalCopies: rackCopies.length,
        availableCopies: rackCopies.filter((c) => c.status === 'available').length,
      });
    });
    return map;
  }, [books, copies]);

  const route = useMemo(
    () => computeRouteToRack(selectedRackId, startWaypointId, selectedBook?.shelf),
    [selectedRackId, startWaypointId, selectedBook?.shelf]
  );

  return {
    layout: floorLayout,
    loading,
    books,
    copies,
    rackBooks,
    rackStats,
    selectedRackId,
    setSelectedRackId,
    selectedBook,
    setSelectedBookId,
    startWaypointId,
    setStartWaypointId,
    route,
  };
}
