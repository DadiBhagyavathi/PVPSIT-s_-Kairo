import React, { useState } from 'react';
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Badge, Button } from '@/components/common';
import { resolvePublicUrl } from '@/utils/url';
import { FloorLayout, RouteResult } from '../types';
import { Rack } from './Rack';

export interface LibraryMapProps {
  layout: FloorLayout;
  selectedRackId: string;
  onSelectRack: (rackId: string) => void;
  rackStats: Map<string, { totalCopies: number; availableCopies: number; bookCount: number }>;
  route: RouteResult | null;
  highlightShelf?: string;
}

export const LibraryMap: React.FC<LibraryMapProps> = ({
  layout,
  selectedRackId,
  onSelectRack,
  rackStats,
  route,
  highlightShelf,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  const polylinePoints = route ? route.points.map((p) => `${p.x},${p.y}`).join(' ') : '';
  const startPoint = route?.points[0];
  const endPoint = route?.points[route.points.length - 1];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-rack-node]')) return;
    setDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
  };

  const handlePointerUp = () => setDragging(false);

  return (
    <div style={{ display: 'grid', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <Badge tone="warning">Interactive Blueprint Map — Click any rack for walking route</Badge>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out map"
          >
            <ZoomOut size={14} />
          </Button>
          <span style={{ fontSize: '12px', fontWeight: 600, minWidth: '46px', textAlign: 'center' }}>
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in map"
          >
            <ZoomIn size={14} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Reset map view"
          >
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </div>

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{
          background: '#0b132b',
          border: '1px solid var(--border)',
          borderRadius: '14px',
          padding: '10px',
          overflow: 'hidden',
          cursor: dragging ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragging ? 'none' : 'transform 0.12s ease',
          }}
        >
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ width: '100%', maxHeight: '720px', height: 'auto', display: 'block', margin: '0 auto' }}
            role="img"
            aria-label={layout.floorName}
          >
            {/* Actual Library Blueprint Image */}
            <image
              href={resolvePublicUrl('/library-blueprint.png')}
              x={0}
              y={0}
              width={layout.width}
              height={layout.height}
              preserveAspectRatio="xMidYMid meet"
            />

            {/* Interactive Rack Hotspots aligned to the blueprint */}
            {layout.racks.map((rack) => {
              const stats = rackStats.get(rack.id) ?? { totalCopies: 0, availableCopies: 0, bookCount: 0 };
              return (
                <Rack
                  key={rack.id}
                  rack={rack}
                  isSelected={rack.id === selectedRackId}
                  availableCount={stats.availableCopies}
                  totalCount={stats.totalCopies}
                  highlightShelf={highlightShelf}
                  onSelect={onSelectRack}
                />
              );
            })}

            {/* Shortest Walking Route Polyline */}
            {polylinePoints && (
              <g data-testid="twin-route-overlay">
                {/* Soft dark halo for high contrast over blueprint */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="rgba(15, 23, 42, 0.78)"
                  strokeWidth={16}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth={8}
                  strokeDasharray="18 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {startPoint && (
                  <g>
                    <circle cx={startPoint.x} cy={startPoint.y} r={16} fill="#10b981" stroke="#ffffff" strokeWidth={4} />
                    <text
                      x={startPoint.x}
                      y={startPoint.y + 34}
                      textAnchor="middle"
                      fontSize={16}
                      fontWeight={800}
                      fill="#ffffff"
                      stroke="#0f172a"
                      strokeWidth={4}
                      paintOrder="stroke"
                    >
                      START
                    </text>
                  </g>
                )}
                {endPoint && (
                  <g>
                    <circle cx={endPoint.x} cy={endPoint.y} r={18} fill="#f59e0b" stroke="#ffffff" strokeWidth={4} />
                    <circle cx={endPoint.x} cy={endPoint.y} r={7} fill="#ffffff" />
                  </g>
                )}
              </g>
            )}
          </svg>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#cbd5e1', marginTop: '6px' }}>
          <Move size={12} /> Drag background to pan · Click any rack on the blueprint to inspect shelves and walking route
        </div>
      </div>
    </div>
  );
};
