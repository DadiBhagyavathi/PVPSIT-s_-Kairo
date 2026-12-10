import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Copy,
  ExternalLink,
  FileSearch,
  FlaskConical,
  Search,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { apiGetJson, isRemoteReady, kairoDataStore } from '@/services/dataStore';
import { ResearchPaper, ResearchWorkspaceItem } from '@/types';

interface ResearchSearchResponse {
  query: string;
  totalCount: number;
  source: string;
  works: ResearchPaper[];
}

const SUGGESTED_TOPICS = [
  'Machine Learning',
  'Distributed Systems',
  'Low Power VLSI',
  'Natural Language Processing',
  'Smart Microgrid',
  'Cybersecurity',
];

const FALLBACK_PAPERS: ResearchPaper[] = [
  {
    id: 'W-FALLBACK-01',
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit'],
    publicationYear: 2017,
    journal: 'Advances in Neural Information Processing Systems (NeurIPS)',
    type: 'proceedings-article',
    citedByCount: 118400,
    isOpenAccess: true,
    oaUrl: 'https://arxiv.org/abs/1706.03762',
    doi: 'https://doi.org/10.48550/arXiv.1706.03762',
    abstractSnippet:
      'Introduces the Transformer architecture based solely on self-attention mechanisms for sequence transduction and language modeling.',
    concepts: ['Machine Learning', 'Natural Language Processing', 'Transformers'],
    sourceApi: 'Offline Research Cache',
  },
  {
    id: 'W-FALLBACK-02',
    title: 'In Search of an Understandable Consensus Algorithm (Raft)',
    authors: ['Diego Ongaro', 'John Ousterhout'],
    publicationYear: 2014,
    journal: 'USENIX Annual Technical Conference',
    type: 'proceedings-article',
    citedByCount: 6850,
    isOpenAccess: true,
    oaUrl: 'https://raft.github.io/raft.pdf',
    doi: 'https://doi.org/10.5555/2643634.2643666',
    abstractSnippet:
      'Presents Raft, a consensus algorithm for replicated logs separating leader election, log replication, and safety.',
    concepts: ['Distributed Systems', 'Consensus', 'Fault Tolerance'],
    sourceApi: 'Offline Research Cache',
  },
  {
    id: 'W-FALLBACK-04',
    title: 'A Survey on Federated Learning: Systems, Challenges, and Future Directions',
    authors: ['Tian Li', 'Anit Kumar Sahu', 'Ameet Talwalkar', 'Virginia Smith'],
    publicationYear: 2020,
    journal: 'IEEE Signal Processing Magazine',
    type: 'article',
    citedByCount: 9420,
    isOpenAccess: true,
    oaUrl: 'https://arxiv.org/abs/1908.07873',
    doi: 'https://doi.org/10.1109/MSP.2020.2975749',
    abstractSnippet:
      'Reviews federated learning architectures that train models across decentralized devices while keeping training data local.',
    concepts: ['Federated Learning', 'Machine Learning', 'Distributed Systems'],
    sourceApi: 'Offline Research Cache',
  },
];

function formatBibtex(paper: ResearchPaper): string {
  const firstAuthor = (paper.authors[0] || 'Author').split(' ').pop()?.toLowerCase() || 'author';
  const key = `${firstAuthor}${paper.publicationYear}`;
  return `@article{${key},\n  title={${paper.title}},\n  author={${paper.authors.join(' and ')}},\n  journal={${paper.journal}},\n  year={${paper.publicationYear}}${paper.doi ? `,\n  doi={${paper.doi}}` : ''}\n}`;
}

export const ResearchPapersPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();

  const [topic, setTopic] = useState('Machine Learning');
  const [sortBy, setSortBy] = useState<'relevance' | 'cited' | 'recent'>('relevance');
  const [openAccessOnly, setOpenAccessOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'article' | 'proceedings'>('all');
  const [loading, setLoading] = useState(false);
  const [sourceLabel, setSourceLabel] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [papers, setPapers] = useState<ResearchPaper[]>(FALLBACK_PAPERS);
  const [workspace, setWorkspace] = useState<ResearchWorkspaceItem[]>([]);
  const [activeTab, setActiveTab] = useState<'search' | 'workspace'>('search');

  const runSearch = async (queryText: string, sortMode = sortBy, oaOnly = openAccessOnly) => {
    const q = queryText.trim();
    setLoading(true);
    try {
      if (await isRemoteReady()) {
        const params = new URLSearchParams({
          q,
          sort: sortMode,
          oa: String(oaOnly),
        });
        const res = await apiGetJson<ResearchSearchResponse>(`/api/research/search?${params.toString()}`);
        setPapers(res.works);
        setTotalCount(res.totalCount);
        setSourceLabel(res.source);
        return;
      }
    } catch {
      // Fallback below
    } finally {
      setLoading(false);
    }

    const lower = q.toLowerCase();
    const matched = FALLBACK_PAPERS.filter((p) => {
      if (oaOnly && !p.isOpenAccess) return false;
      if (!lower) return true;
      return `${p.title} ${p.journal} ${p.abstractSnippet} ${p.concepts.join(' ')}`.toLowerCase().includes(lower);
    });
    setPapers(matched);
    setTotalCount(matched.length);
    setSourceLabel('Offline Research Cache');
  };

  useEffect(() => {
    kairoDataStore.operations.getResearchWorkspace().then(setWorkspace);
    runSearch('Machine Learning', 'relevance', false);
  }, []);

  const visiblePapers = useMemo(() => {
    return papers.filter((p) => {
      if (typeFilter === 'article') return p.type === 'article';
      if (typeFilter === 'proceedings') return p.type.includes('proceedings');
      return true;
    });
  }, [papers, typeFilter]);

  const savedIds = useMemo(
    () => new Set(workspace.filter((w) => !user || w.userId === user.id).map((w) => w.paper.id)),
    [workspace, user]
  );

  const myWorkspace = useMemo(
    () => workspace.filter((w) => !user || w.userId === user.id),
    [workspace, user]
  );

  // Analytics over displayed papers for scholar trend analysis
  const yearStats = useMemo(() => {
    const map = new Map<number, { year: string; papers: number; citations: number }>();
    visiblePapers.forEach((p) => {
      const existing = map.get(p.publicationYear) ?? {
        year: String(p.publicationYear),
        papers: 0,
        citations: 0,
      };
      existing.papers += 1;
      existing.citations += p.citedByCount;
      map.set(p.publicationYear, existing);
    });
    return Array.from(map.values()).sort((a, b) => Number(a.year) - Number(b.year));
  }, [visiblePapers]);

  const topJournals = useMemo(() => {
    const counts = new Map<string, number>();
    visiblePapers.forEach((p) => {
      counts.set(p.journal, (counts.get(p.journal) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [visiblePapers]);

  const totalCitations = useMemo(
    () => visiblePapers.reduce((sum, p) => sum + p.citedByCount, 0),
    [visiblePapers]
  );

  const openAccessCount = useMemo(
    () => visiblePapers.filter((p) => p.isOpenAccess).length,
    [visiblePapers]
  );

  const toggleSavePaper = async (paper: ResearchPaper) => {
    if (!user) return;
    const exists = workspace.find((w) => w.userId === user.id && w.paper.id === paper.id);
    const next = exists
      ? workspace.filter((w) => !(w.userId === user.id && w.paper.id === paper.id))
      : [
          {
            id: `RW-${Date.now().toString().slice(-5)}`,
            userId: user.id,
            paper,
            note: '',
            savedAt: new Date().toISOString().slice(0, 10),
          },
          ...workspace,
        ];
    setWorkspace(next);
    await kairoDataStore.operations.saveResearchWorkspace(next);
    notify(
      exists ? `Removed "${paper.title}" from Research Workspace.` : `Saved "${paper.title}" for analysis.`,
      exists ? 'info' : 'success'
    );
  };

  const updateNote = async (itemId: string, note: string) => {
    const next = workspace.map((w) => (w.id === itemId ? { ...w, note } : w));
    setWorkspace(next);
    await kairoDataStore.operations.saveResearchWorkspace(next);
  };

  const copyBibtex = async (paper: ResearchPaper) => {
    try {
      await navigator.clipboard.writeText(formatBibtex(paper));
      notify('Copied BibTeX citation to clipboard.', 'success');
    } catch {
      notify('Clipboard unavailable; citation formatted in console.', 'info');
    }
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">Research Papers &amp; Journals Hub</h1>
            <Badge tone="primary">
              <FlaskConical size={12} /> Faculty &amp; Research Scholars
            </Badge>
          </div>
          <p className="kairo-page-subtitle">
            Enter any research topic to discover published journal articles &amp; conference papers, analyze citation trends, and save notes in your workspace.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            variant={activeTab === 'search' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab('search')}
          >
            <FileSearch size={14} /> Search &amp; Analyze ({visiblePapers.length})
          </Button>
          <Button
            variant={activeTab === 'workspace' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setActiveTab('workspace')}
          >
            <BookmarkCheck size={14} /> Saved Workspace ({myWorkspace.length})
          </Button>
        </div>
      </div>

      {activeTab === 'search' && (
        <>
          <Card style={{ marginBottom: '20px' }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(topic, sortBy, openAccessOnly);
              }}
              style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}
            >
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '11px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-subtle)',
                  }}
                />
                <input
                  className="kairo-input"
                  style={{ paddingLeft: '34px' }}
                  placeholder="Enter research topic (e.g., Federated Learning, VLSI, Consensus, Microgrid)..."
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>

              <select
                className="kairo-select"
                style={{ width: 'auto' }}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
              >
                <option value="all">All Venues (Journals &amp; Conf.)</option>
                <option value="article">Journal Articles Only</option>
                <option value="proceedings">Conference Proceedings</option>
              </select>

              <select
                className="kairo-select"
                style={{ width: 'auto' }}
                value={sortBy}
                onChange={(e) => {
                  const nextSort = e.target.value as typeof sortBy;
                  setSortBy(nextSort);
                  runSearch(topic, nextSort, openAccessOnly);
                }}
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="cited">Sort: Most Cited</option>
                <option value="recent">Sort: Most Recent</option>
              </select>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={openAccessOnly}
                  onChange={(e) => {
                    setOpenAccessOnly(e.target.checked);
                    runSearch(topic, sortBy, e.target.checked);
                  }}
                />
                Open Access PDFs
              </label>

              <Button type="submit" disabled={loading}>
                {loading ? 'Searching…' : 'Find Papers & Journals'}
              </Button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Quick topics:</span>
              {SUGGESTED_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTopic(t);
                    runSearch(t, sortBy, openAccessOnly);
                  }}
                  style={{
                    border: '1px solid var(--border-strong)',
                    background: topic === t ? 'var(--primary-soft)' : 'var(--surface-muted)',
                    color: topic === t ? 'var(--primary)' : 'var(--text-muted)',
                    borderRadius: '999px',
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t}
                </button>
              ))}
              {sourceLabel && (
                <Badge tone="neutral" style={{ marginLeft: 'auto' }}>
                  {sourceLabel} · {totalCount.toLocaleString()} indexed works
                </Badge>
              )}
            </div>
          </Card>

          {visiblePapers.length > 0 && (
            <div className="kairo-grid-2" style={{ marginBottom: '20px' }}>
              <Card
                title="Literature Analysis Snapshot"
                subtitle={`Citation & publication overview for "${topic || 'All Topics'}"`}
              >
                <div className="kairo-grid-3" style={{ marginBottom: '12px' }}>
                  <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-muted)' }}>
                    <div className="kairo-stat-label">Displayed</div>
                    <div style={{ fontSize: '20px', fontWeight: 800 }}>{visiblePapers.length}</div>
                  </div>
                  <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-muted)' }}>
                    <div className="kairo-stat-label">Total Citations</div>
                    <div style={{ fontSize: '20px', fontWeight: 800 }}>{totalCitations.toLocaleString()}</div>
                  </div>
                  <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-muted)' }}>
                    <div className="kairo-stat-label">Open Access</div>
                    <div style={{ fontSize: '20px', fontWeight: 800 }}>{openAccessCount}</div>
                  </div>
                </div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Top Journals &amp; Venues in Results
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {topJournals.map(([journal, count]) => (
                    <Badge key={journal} tone="info">
                      {journal} ({count})
                    </Badge>
                  ))}
                </div>
              </Card>

              <Card title="Publication Timeline" subtitle="Papers published by year in current result set">
                <div style={{ width: '100%', height: 185 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={yearStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="year" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="papers" name="Papers" fill="#6d28d9" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          {visiblePapers.length === 0 ? (
            <Card>
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No matching papers or journals found for "{topic}". Try another keyword or uncheck Open Access.
              </div>
            </Card>
          ) : (
            <div style={{ display: 'grid', gap: '14px' }}>
              {visiblePapers.map((paper) => {
                const isSaved = savedIds.has(paper.id);
                return (
                  <Card key={paper.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 500px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                          <Badge tone="primary">{paper.publicationYear}</Badge>
                          <Badge tone="info">{paper.journal}</Badge>
                          <Badge tone="neutral">{paper.citedByCount.toLocaleString()} citations</Badge>
                          {paper.isOpenAccess && <Badge tone="success">Open Access</Badge>}
                        </div>

                        <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700 }}>{paper.title}</h3>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                          {paper.authors.join(', ')}
                        </div>
                        {paper.abstractSnippet && (
                          <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                            {paper.abstractSnippet}
                          </p>
                        )}
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {paper.concepts.map((c) => (
                            <Badge key={c} tone="neutral">
                              {c}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '175px' }}>
                        <Button
                          size="sm"
                          variant={isSaved ? 'primary' : 'secondary'}
                          onClick={() => toggleSavePaper(paper)}
                        >
                          {isSaved ? <BookmarkCheck size={14} /> : <BookmarkPlus size={14} />}
                          <span>{isSaved ? 'Saved for Analysis' : 'Save to Workspace'}</span>
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => copyBibtex(paper)}>
                          <Copy size={14} /> Copy BibTeX
                        </Button>
                        {(paper.oaUrl || paper.doi) && (
                          <a
                            href={paper.oaUrl || paper.doi}
                            target="_blank"
                            rel="noreferrer"
                            className="kairo-btn kairo-btn-secondary kairo-btn-sm"
                          >
                            <ExternalLink size={14} /> {paper.oaUrl ? 'Read / Open PDF' : 'Open DOI'}
                          </a>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'workspace' && (
        <div style={{ display: 'grid', gap: '14px' }}>
          {myWorkspace.length === 0 ? (
            <Card>
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <BookOpen size={24} style={{ marginBottom: '8px', color: 'var(--primary)' }} />
                <div>No papers saved yet. Search a topic and click <strong>Save to Workspace</strong> to record analysis notes.</div>
              </div>
            </Card>
          ) : (
            myWorkspace.map((item) => (
              <Card
                key={item.id}
                title={item.paper.title}
                subtitle={`${item.paper.authors.join(', ')} · ${item.paper.journal} (${item.paper.publicationYear})`}
                action={
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <Button size="sm" variant="secondary" onClick={() => copyBibtex(item.paper)}>
                      <Copy size={14} /> BibTeX
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleSavePaper(item.paper)}>
                      <Trash2 size={14} /> Remove
                    </Button>
                  </div>
                }
              >
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-muted)' }}>
                  Research Scholar / Faculty Analysis Notes
                </label>
                <textarea
                  className="kairo-input"
                  rows={3}
                  style={{ height: 'auto', padding: '10px' }}
                  placeholder="Write methodology notes, research gaps, baseline comparison metrics, or dataset notes..."
                  value={item.note}
                  onChange={(e) => updateNote(item.id, e.target.value)}
                />
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
};
