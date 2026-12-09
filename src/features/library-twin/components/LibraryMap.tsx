import React, { useState } from 'react';
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Badge, Button } from '@/components/common';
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
        <Badge tone="warning">Prototype map — not an architectural survey</Badge>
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
          background: 'var(--surface-muted)',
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
            style={{ width: '100%', minWidth: '620px', height: 'auto', display: 'block' }}
            role="img"
            aria-label={layout.floorName}
          >
            <rect
              x={12}
              y={10}
              width={layout.width - 24}
              height={layout.height - 20}
              rx={16}
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth={2}
            />

            {/* Aisles */}
            {layout.aisles.map((aisle) => (
              <line
                key={aisle.id}
                x1={aisle.x1}
                y1={aisle.y1}
                x2={aisle.x2}
                y2={aisle.y2}
                stroke="#e2e8f0"
                strokeWidth={14}
                strokeLinecap="round"
              />
            ))}

            {/* Zones */}
            {layout.zones.map((zone) => (
              <g key={zone.id}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  rx={12}
                  fill={zone.color}
                  stroke={zone.borderColor}
                  strokeWidth={1.5}
                />
                <text
                  x={zone.x + 12}
                  y={zone.y + 20}
                  fontSize={11.5}
                  fontWeight={700}
                  fill="#1e293b"
                >
                  {zone.name}
                </text>
              </g>
            ))}

            {/* Reading desks visual */}
            {[75, 165, 255, 345, 435].map((rx, i) => (
              <g key={rx}>
                <rect x={rx} y={55} width={68} height={36} rx={7} fill="#ffffff" stroke="#93c5fd" strokeWidth={1.5} />
                <text x={rx + 34} y={77} textAnchor="middle" fontSize={10} fontWeight={600} fill="#1d4ed8">
                  DESK {i + 1}
                </text>
              </g>
            ))}

            {/* Landmarks */}
            {layout.landmarks.map((lm) => (
              <g key={lm.id}>
                <rect
                  x={lm.x - 74}
                  y={lm.y - 14}
                  width={148}
                  height={26}
                  rx={13}
                  fill={lm.kind === 'entrance' ? '#0f1f44' : '#e2e8f0'}
                />
                <text
                  x={lm.x}
                  y={lm.y + 3}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={700}
                  fill={lm.kind === 'entrance' ? '#ffffff' : '#0f172a'}
                >
                  {lm.label}
                </text>
              </g>
            ))}

            {/* Racks */}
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

            {/* Shortest Route Polyline */}
            {polylinePoints && (
              <g data-testid="twin-route-overlay">
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth={4}
                  strokeDasharray="8 6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {startPoint && (
                  <circle cx={startPoint.x} cy={startPoint.y} r={6} fill="#10b981" stroke="#ffffff" strokeWidth={2} />
                )}
              </g>
            )}
          </svg>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--text-subtle)', marginTop: '6px' }}>
          <Move size={12} /> Drag background to pan · Click any rack to inspect shelves and walking route
        </div>
      </div>
    </div>
  );
};
