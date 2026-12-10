import React from 'react';
import { VisualBranchNode } from '@/types';

const PALETTE = ['#6d28d9', '#2563eb', '#0f766e', '#d97706', '#dc2626', '#7c3aed'];

interface MindMapSvgProps {
  root: string;
  branches: VisualBranchNode[];
  svgRef?: React.RefObject<SVGSVGElement>;
}

export const MindMapSvg: React.FC<MindMapSvgProps> = ({ root, branches, svgRef }) => {
  const width = 920;
  const height = Math.max(460, branches.length * 95);
  const cx = width / 2;
  const cy = height / 2;

  const leftBranches = branches.filter((_, idx) => idx % 2 === 1);
  const rightBranches = branches.filter((_, idx) => idx % 2 === 0);

  const renderSide = (items: VisualBranchNode[], side: 'left' | 'right', offsetStart: number) => {
    const count = items.length;
    return items.map((branch, idx) => {
      const color = PALETTE[(idx + offsetStart) % PALETTE.length];
      const spacing = height / (count + 1);
      const by = spacing * (idx + 1);
      const bx = side === 'right' ? cx + 210 : cx - 210;
      const ctrlX = side === 'right' ? cx + 100 : cx - 100;
      const pathD = `M ${cx} ${cy} C ${ctrlX} ${cy}, ${ctrlX} ${by}, ${bx} ${by}`;

      return (
        <g key={branch.id}>
          <path d={pathD} fill="none" stroke={color} strokeWidth={3} strokeOpacity={0.75} />

          {branch.children.map((child, cIdx) => {
            const cSpread = (cIdx - (branch.children.length - 1) / 2) * 32;
            const childY = by + cSpread;
            const childX = side === 'right' ? bx + 165 : bx - 165;
            const cCtrlX = side === 'right' ? bx + 85 : bx - 85;
            const cPath = `M ${bx} ${by} C ${cCtrlX} ${by}, ${cCtrlX} ${childY}, ${childX} ${childY}`;
            const label = child.length > 26 ? `${child.slice(0, 24)}…` : child;

            return (
              <g key={`${branch.id}-c-${cIdx}`}>
                <path d={cPath} fill="none" stroke={color} strokeWidth={1.8} strokeOpacity={0.55} />
                <rect
                  x={side === 'right' ? childX : childX - 150}
                  y={childY - 13}
                  width={150}
                  height={26}
                  rx={8}
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth={1.4}
                />
                <text
                  x={side === 'right' ? childX + 75 : childX - 75}
                  y={childY + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#1e293b"
                >
                  {label}
                </text>
              </g>
            );
          })}

          <rect
            x={bx - 76}
            y={by - 18}
            width={152}
            height={36}
            rx={18}
            fill={color}
          />
          <text
            x={bx}
            y={by + 4}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#ffffff"
          >
            {branch.label.length > 20 ? `${branch.label.slice(0, 18)}…` : branch.label}
          </text>
        </g>
      );
    });
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        background: '#f8fafc',
        borderRadius: '12px',
        border: '1px solid var(--border)',
      }}
      role="img"
      aria-label={`Mind map for ${root}`}
    >
      {renderSide(rightBranches, 'right', 0)}
      {renderSide(leftBranches, 'left', 1)}

      <rect
        x={cx - 105}
        y={cy - 28}
        width={210}
        height={56}
        rx={28}
        fill="#0f172a"
        stroke="#6d28d9"
        strokeWidth={3}
      />
      <text
        x={cx}
        y={cy + 5}
        textAnchor="middle"
        fontSize="13.5"
        fontWeight="800"
        fill="#ffffff"
      >
        {root.length > 26 ? `${root.slice(0, 24)}…` : root}
      </text>
    </svg>
  );
};
