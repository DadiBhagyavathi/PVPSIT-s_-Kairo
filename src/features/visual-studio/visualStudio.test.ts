import { describe, expect, it } from 'vitest';
import { buildLocalVisualBundle } from './visualEngine';

describe('Visual Studio Engine', () => {
  it('converts study text into mind map, tree diagram, bar graph, and acronyms', () => {
    const sample = `Operating Systems Architecture
CPU Scheduling: FCFS, SJF, Round Robin
Memory Management: Paging, Segmentation, Virtual Memory
Benchmarks: FCFS: 62%, SJF: 88%, Round Robin: 81%
Acronyms: CPU (Central Processing Unit), PCB (Process Control Block)`;

    const result = buildLocalVisualBundle(sample, 'OS Study Notes');

    expect(result.mindMap.root).toBe('OS Study Notes');
    expect(result.mindMap.branches.length).toBeGreaterThanOrEqual(3);
    expect(result.treeDiagram.branches[0].children.length).toBeGreaterThan(0);

    expect(result.barGraph.mode).toBe('extracted-metrics');
    expect(result.barGraph.bars.some((b) => b.label === 'SJF' && b.value === 88)).toBe(true);

    expect(result.acronyms.some((a) => a.acronym === 'CPU')).toBe(true);
    expect(result.acronyms.some((a) => a.kind === 'Generated Study Mnemonic')).toBe(true);
  });
});
