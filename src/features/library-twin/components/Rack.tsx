import React from 'react';
import { RackNode } from '../types';

export interface RackProps {
  rack: RackNode;
  isSelected: boolean;
  availableCount: number;
  totalCount: number;
  highlightShelf?: string;
  onSelect: (rackId: string) => void;
}

export const Rack: React.FC<RackProps> = ({
  rack,
  isSelected,
  availableCount,
  totalCount,
  highlightShelf,
  onSelect,
}) => {
  const fill = isSelected
    ? 'rgba(245, 158, 11, 0.28)'
    : availableCount > 0
      ? 'rgba(99, 102, 241, 0.14)'
      : 'rgba(148, 163, 184, 0.18)';
  const stroke = isSelected ? '#f59e0b' : availableCount > 0 ? '#a78bfa' : '#94a3b8';
  const badgeBg = isSelected ? '#f59e0b' : availableCount > 0 ? '#10b981' : '#64748b';

  return (
    <g
      role="button"
      tabIndex={0}
      data-rack-node="true"
      aria-label={`Select ${rack.label} (${availableCount} of ${totalCount} copies available)`}
      data-testid={`rack-${rack.id}`}
      onClick={() => onSelect(rack.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(rack.id);
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect
        x={rack.x}
        y={rack.y}
        width={rack.width}
        height={rack.height}
        rx={14}
        fill={fill}
        stroke={stroke}
        strokeWidth={isSelected ? 5 : 2.5}
      />

      {/* Availability pill */}
      <rect
        x={rack.x + rack.width - 78}
        y={rack.y + rack.height - 26}
        width={72}
        height={22}
        rx={11}
        fill={badgeBg}
      />
      <text
        x={rack.x + rack.width - 42}
        y={rack.y + rack.height - 11}
        textAnchor="middle"
        fontSize={12}
        fontWeight={800}
        fill="#ffffff"
      >
        {availableCount}/{totalCount}
      </text>

      {/* Shelf indicator dots when selected */}
      {isSelected &&
        rack.shelves.map((shelf, idx) => {
          const isShelfHot = highlightShelf === shelf;
          const sx = rack.x + 12 + idx * 34;
          const sy = rack.y + rack.height - 26;
          return (
            <g key={shelf}>
              <rect
                x={sx}
                y={sy}
                width={28}
                height={20}
                rx={6}
                fill={isShelfHot ? '#f59e0b' : '#1e1b4b'}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
              <text
                x={sx + 14}
                y={sy + 14}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#ffffff"
              >
                {shelf}
              </text>
            </g>
          );
        })}
    </g>
  );
};
