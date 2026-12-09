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
  const fill = isSelected ? '#4338ca' : availableCount > 0 ? '#ffffff' : '#f8fafc';
  const stroke = isSelected ? '#312e81' : availableCount > 0 ? '#6366f1' : '#94a3b8';
  const textFill = isSelected ? '#ffffff' : '#0f172a';
  const subFill = isSelected ? '#e0e7ff' : '#475569';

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
        rx={7}
        fill={fill}
        stroke={stroke}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />
      <text
        x={rack.x + 10}
        y={rack.y + 15}
        fontSize={11}
        fontWeight={700}
        fill={textFill}
      >
        {rack.label}
      </text>
      <text
        x={rack.x + 10}
        y={rack.y + 27}
        fontSize={9.5}
        fill={subFill}
      >
        {availableCount}/{totalCount} avail
      </text>

      {rack.shelves.map((shelf, idx) => {
        const isShelfHot = isSelected && highlightShelf === shelf;
        const sx = rack.x + rack.width - 14;
        const sy = rack.y + 5 + idx * 8;
        return (
          <rect
            key={shelf}
            x={sx}
            y={sy}
            width={9}
            height={6}
            rx={1.5}
            fill={isShelfHot ? '#f59e0b' : isSelected ? '#818cf8' : '#cbd5e1'}
          />
        );
      })}
    </g>
  );
};
