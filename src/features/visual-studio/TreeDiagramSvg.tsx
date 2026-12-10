import React from 'react';
import { VisualBranchNode } from '@/types';

const PALETTE = ['#6d28d9', '#2563eb', '#0f766e', '#d97706', '#dc2626', '#7c3aed'];

interface TreeDiagramSvgProps {
  root: string;
  branches: VisualBranchNode[];
  svgRef?: React.RefObject<SVGSVGElement>;
}

export const TreeDiagramSvg: React.FC<TreeDiagramSvgProps> = ({ root, branches, svgRef }) => {
  const cols = Math.max(branches.length, 1);
  const colWidth = 190;
  const width = Math.max(820, cols * colWidth + 60);
  const maxChildren = Math.max(...branches.map((b) => b.children.length), 1);
  const height = 240 + maxChildren * 52;

  const rootX = width / 2;
  const rootY = 48;
  const branchY = 160;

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
      aria-label={`Tree diagram for ${root}`}
    >
      {branches.map((branch, idx) => {
        const color = PALETTE[idx % PALETTE.length];
        const bx = (width / (cols + 1)) * (idx + 1);
        const pathToBranch = `M ${rootX} ${rootY + 22} L ${rootX} ${rootY + 56} L ${bx} ${rootY + 56} L ${bx} ${branchY - 18}`;

        return (
          <g key={branch.id}>
            <path d={pathToBranch} fill="none" stroke={color} strokeWidth={2.4} strokeOpacity={0.8} />

            {branch.children.map((child, cIdx) => {
              const cy = branchY + 62 + cIdx * 48;
              const label = child.length > 24 ? `${child.slice(0, 22)}…` : child;
              return (
                <g key={`${branch.id}-leaf-${cIdx}`}>
                  <line
                    x1={bx}
                    y1={branchY + 18}
                    x2={bx}
                    y2={cy - 14}
                    stroke={color}
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                  />
                  <rect
                    x={bx - 80}
                    y={cy - 15}
                    width={160}
                    height={30}
                    rx={8}
                    fill="#ffffff"
                    stroke={color}
                    strokeWidth={1.4}
                  />
                  <text
                    x={bx}
                    y={cy + 4}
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

            <rect x={bx - 80} y={branchY - 18} width={160} height={36} rx={10} fill={color} />
            <text
              x={bx}
              y={branchY + 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#ffffff"
            >
              {branch.label.length > 20 ? `${branch.label.slice(0, 18)}…` : branch.label}
            </text>
          </g>
        );
      })}

      <rect
        x={rootX - 130}
        y={rootY - 22}
        width={260}
        height={44}
        rx={12}
        fill="#0f172a"
        stroke="#6d28d9"
        strokeWidth={2.5}
      />
      <text
        x={rootX}
        y={rootY + 5}
        textAnchor="middle"
        fontSize="13.5"
        fontWeight="800"
        fill="#ffffff"
      >
        {root.length > 30 ? `${root.slice(0, 28)}…` : root}
      </text>
    </svg>
  );
};
