import { describe, expect, it } from 'vitest';
import { calculatePrintCost } from './EPrintPage';
import { parsePageRangeCount } from '@/utils/pdf';

describe('E-Print Cost & Page Range', () => {
  const pricing = { bwSingle: 2, bwDouble: 1.5, colorSingle: 8, colorDouble: 7 };

  it('parses page ranges accurately without exceeding total pages', () => {
    expect(parsePageRangeCount('1-3, 5', 10)).toBe(4);
    expect(parsePageRangeCount('all', 12)).toBe(12);
    expect(parsePageRangeCount('8-20', 10)).toBe(3);
  });

  it('computes live cost from demo pricing table', () => {
    expect(calculatePrintCost(10, 2, 'bw', 'double', pricing)).toBe(30);
    expect(calculatePrintCost(5, 1, 'color', 'single', pricing)).toBe(40);
  });
});
