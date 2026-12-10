import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Image, MapPin } from 'lucide-react';
import { Badge, Card } from '@/components/common';
import { resolvePublicUrl } from '@/utils/url';
import { Directions, LibraryMap } from '../components';
import { useLibraryTwin } from '../hooks/useLibraryTwin';

export const LibraryTwinPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const paramRack = searchParams.get('rack') ?? undefined;
  const paramBook = searchParams.get('book') ?? undefined;

  const {
    layout,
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
  } = useLibraryTwin(paramRack, paramBook);

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Library Digital Twin</h1>
          <p className="kairo-page-subtitle">
            Interactive floor map built from your library blueprint with live shelf occupancy and turn-by-turn routing.
          </p>
        </div>
        <a
          href={resolvePublicUrl('/library-blueprint.png')}
          target="_blank"
          rel="noreferrer"
          className="kairo-btn kairo-btn-secondary kairo-btn-md"
        >
          <Image size={16} />
          <span>View Blueprint Image</span>
        </a>
      </div>

      <Card style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <label style={{ display: 'grid', gap: '4px', minWidth: '210px', flex: 1 }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-subtle)' }}>Starting Point</span>
            <select
              className="kairo-select"
              value={startWaypointId}
              onChange={(e) => setStartWaypointId(e.target.value)}
            >
              <option value="WP-ENTRANCE">Main Entrance Gate</option>
              <option value="WP-LOBBY">Main Service Counter &amp; Lobby</option>
              <option value="WP-DIGITAL">Digital Library &amp; E-Print Zone</option>
            </select>
          </label>

          <label style={{ display: 'grid', gap: '4px', minWidth: '240px', flex: 1 }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-subtle)' }}>Jump to Book</span>
            <select
              className="kairo-select"
              value={selectedBook?.id ?? ''}
              onChange={(e) => {
                const book = books.find((b) => b.id === e.target.value);
                if (book) {
                  setSelectedBookId(book.id);
                  setSelectedRackId(book.rackId);
                }
              }}
            >
              <option value="">Select a book to locate...</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.rackId} · {b.shelf})
                </option>
              ))}
            </select>
          </label>

          {selectedBook && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '16px' }}>
              <Badge tone="warning">
                <MapPin size={12} /> Highlighting {selectedBook.rackId} · Shelf {selectedBook.shelf}
              </Badge>
            </div>
          )}
        </div>
      </Card>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(300px, 1fr)',
          gap: '16px',
          alignItems: 'start',
        }}
      >
        <Card title={layout.floorName} subtitle="Click any rack to inspect shelf availability and update walking route">
          <LibraryMap
            layout={layout}
            selectedRackId={selectedRackId}
            onSelectRack={(id) => {
              setSelectedRackId(id);
              setSelectedBookId(undefined);
            }}
            rackStats={rackStats}
            route={route}
            highlightShelf={selectedBook?.shelf}
          />
        </Card>

        <Directions
          route={route}
          rackBooks={rackBooks}
          copies={copies}
          selectedBookId={selectedBook?.id}
          onSelectBook={(id) => setSelectedBookId(id)}
        />
      </div>
    </div>
  );
};
