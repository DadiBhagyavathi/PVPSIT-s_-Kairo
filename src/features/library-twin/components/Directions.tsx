import React from 'react';
import { Clock, Footprints, MapPin, Navigation } from 'lucide-react';
import { Badge, Card } from '@/components/common';
import { Book, BookCopy } from '@/types';
import { RouteResult } from '../types';

export interface DirectionsProps {
  route: RouteResult | null;
  rackBooks: Book[];
  copies: BookCopy[];
  selectedBookId?: string;
  onSelectBook: (bookId: string) => void;
}

export const Directions: React.FC<DirectionsProps> = ({
  route,
  rackBooks,
  copies,
  selectedBookId,
  onSelectBook,
}) => {
  if (!route) {
    return (
      <Card title="Turn-by-Turn Navigation">
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          Select any rack on the floor map to compute walking directions.
        </p>
      </Card>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <Card
        title={`Route to ${route.targetRack.label}`}
        subtitle={`Floor ${route.targetRack.floor} · ${route.targetRack.zone} · ${route.targetRack.subjectRange}`}
        action={<Badge tone="primary">{route.targetRack.id}</Badge>}
      >
        <div style={{ display: 'flex', gap: '16px', marginBottom: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
            <Footprints size={15} color="var(--primary)" />
            <span>{route.totalDistanceMeters} m walk</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
            <Clock size={15} color="var(--accent)" />
            <span>~{route.estimatedSeconds} sec</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text-muted)' }}>
            <Navigation size={15} />
            <span>From {route.startLabel}</span>
          </div>
        </div>

        <ol style={{ margin: 0, paddingLeft: '20px', display: 'grid', gap: '8px', fontSize: '13.5px' }}>
          {route.steps.map((step, idx) => (
            <li key={`${step.waypointId}-${idx}`} style={{ color: 'var(--text)' }}>
              <span>{step.instruction}</span>{' '}
              <span style={{ color: 'var(--text-subtle)', fontSize: '12px' }}>({step.distanceMeters}m)</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card title={`Books on ${route.targetRack.label}`} subtitle="Click a title to highlight its shelf">
        {rackBooks.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13.5px' }}>No cataloged books on this rack.</p>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {rackBooks.map((book) => {
              const bookCopies = copies.filter((c) => c.bookId === book.id);
              const available = bookCopies.filter((c) => c.status === 'available').length;
              const isHighlighted = book.id === selectedBookId;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onSelectBook(book.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: isHighlighted ? '2px solid var(--primary)' : '1px solid var(--border)',
                    background: isHighlighted ? 'var(--primary-soft)' : 'var(--surface)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{book.title}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                      <MapPin size={12} />
                      <span>Shelf {book.shelf} · {book.authors[0]}</span>
                    </div>
                  </div>
                  <Badge tone={available > 0 ? 'success' : 'warning'}>
                    {available}/{bookCopies.length} avail
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
