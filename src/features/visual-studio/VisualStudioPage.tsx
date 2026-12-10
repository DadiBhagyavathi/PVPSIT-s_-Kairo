import React, { useEffect, useRef, useState } from 'react';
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
  BarChart3,
  Download,
  ExternalLink,
  FileText,
  GitFork,
  KeyRound,
  Network,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { apiGetJson, apiPost, isRemoteReady } from '@/services/dataStore';
import { VisualBundle } from '@/types';
import { extractPdfText } from '@/utils/pdf';
import { resolvePublicUrl } from '@/utils/url';
import { MindMapSvg } from './MindMapSvg';
import { TreeDiagramSvg } from './TreeDiagramSvg';
import { buildLocalVisualBundle } from './visualEngine';

type VisualTab = 'all' | 'mindmap' | 'tree' | 'bar' | 'acronyms';

const PRESETS = [
  {
    label: 'Operating Systems & CPU Scheduling',
    title: 'Operating Systems Architecture',
    text: `Operating Systems Architecture
CPU Scheduling: FCFS, Shortest Job First, Round Robin, Priority Scheduling
Memory Management: Paging, Segmentation, Virtual Memory, Page Replacement
Process Synchronization: Mutex Locks, Semaphores, Monitors, Deadlock Prevention
File Systems: Inodes, Directory Tree, NTFS, EXT4
Performance Benchmarks: FCFS: 62%, SJF: 88%, Round Robin: 81%, Priority: 76%, Virtual Memory Hit: 94%
Acronyms: CPU (Central Processing Unit), OS (Operating System), PCB (Process Control Block), TLB (Translation Lookaside Buffer), FIFO (First In First Out)`,
  },
  {
    label: 'Machine Learning & Evaluation Metrics',
    title: 'Machine Learning Pipeline',
    text: `Machine Learning Pipeline
Data Preprocessing: Feature Scaling, Missing Value Imputation, One-Hot Encoding
Supervised Models: Linear Regression, Random Forest, Gradient Boosting, Support Vector Machines
Deep Learning: Convolutional Neural Networks, Transformers, Attention Mechanism
Model Accuracy Comparison: Logistic Regression: 79%, SVM: 86%, Random Forest: 91%, XGBoost: 94%, Transformer: 96%
Acronyms: ML (Machine Learning), CNN (Convolutional Neural Network), NLP (Natural Language Processing), ROC (Receiver Operating Characteristic)`,
  },
  {
    label: 'DBMS & ACID Transactions',
    title: 'Database Management Systems',
    text: `Database Management Systems
ACID Properties: Atomicity, Consistency, Isolation, Durability
Normalization: First Normal Form, Second Normal Form, Third Normal Form, BCNF
Indexing: B+ Trees, Hash Indexing, Bitmap Index, Clustered Index
Query Throughput: Sequential Scan: 35, Hash Index: 88, B+ Tree: 92, Materialized View: 97
Acronyms: DBMS (Database Management System), SQL (Structured Query Language), ACID (Atomicity Consistency Isolation Durability), BCNF (Boyce-Codd Normal Form)`,
  },
];

const SAMPLE_PDFS = [
  { label: 'OS Kernel Lab Manual PDF', url: resolvePublicUrl('/sample-files/os-kernel-lab-manual.pdf') },
  { label: 'Distributed Consensus Thesis PDF', url: resolvePublicUrl('/sample-files/distributed-consensus-thesis.pdf') },
  { label: 'AI402 ML Exam PDF', url: resolvePublicUrl('/sample-files/ai402-ml-exam-2025.pdf') },
];

interface NapkinStatusResponse {
  configured: boolean;
  endpoint: string;
}

interface NapkinVisualResponse {
  id?: string;
  request_id?: string;
  status?: string;
  generated_files?: Array<{ id?: string; file_id?: string; url?: string; format?: string }>;
  files?: Array<{ id?: string; file_id?: string; url?: string; format?: string }>;
}

function downloadSvgElement(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgEl);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const VisualStudioPage: React.FC = () => {
  const { notify } = useToast();

  const [titleHint, setTitleHint] = useState(PRESETS[0].title);
  const [textInput, setTextInput] = useState(PRESETS[0].text);
  const [pdfLabel, setPdfLabel] = useState('');
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<VisualTab>('all');
  const [bundle, setBundle] = useState<VisualBundle>(() => buildLocalVisualBundle(PRESETS[0].text, PRESETS[0].title));

  // Napkin AI API state
  const [napkinServerConfigured, setNapkinServerConfigured] = useState(false);
  const [napkinApiKey, setNapkinApiKey] = useState('');
  const [napkinFormat, setNapkinFormat] = useState<'svg' | 'png' | 'ppt'>('svg');
  const [napkinVisualType, setNapkinVisualType] = useState<'mind map' | 'tree diagram' | 'bar graph' | 'infographic'>('mind map');
  const [napkinLoading, setNapkinLoading] = useState(false);
  const [napkinResult, setNapkinResult] = useState<NapkinVisualResponse | null>(null);
  const [napkinPreviewSvg, setNapkinPreviewSvg] = useState('');

  const mindMapRef = useRef<SVGSVGElement | null>(null);
  const treeRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    isRemoteReady().then((ready) => {
      if (!ready) return;
      apiGetJson<NapkinStatusResponse>('/api/napkin/status')
        .then((res) => setNapkinServerConfigured(res.configured))
        .catch(() => {});
    });
  }, []);

  const handleGenerate = async (sourceText = textInput, sourceTitle = titleHint) => {
    if (!sourceText.trim()) {
      notify('Upload a PDF or enter study text first.', 'warning');
      return;
    }
    setGenerating(true);
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<VisualBundle>('/api/visuals/generate', {
          text: sourceText,
          title: sourceTitle,
        });
        setBundle(res);
        notify('Generated Mind Map, Tree Diagram, Bar Graph & Acronyms.', 'success');
        return;
      }
    } catch {
      // Fall back to local engine
    } finally {
      setGenerating(false);
    }

    setBundle(buildLocalVisualBundle(sourceText, sourceTitle));
    notify('Generated visuals locally.', 'success');
  };

  const handlePdfUpload = async (file: File) => {
    setExtractingPdf(true);
    try {
      const { pageCount, text } = await extractPdfText(file);
      if (!text.trim()) {
        notify(`Loaded ${file.name} (${pageCount} pages), but no selectable text was found (scanned PDF).`, 'warning');
        return;
      }
      const cleanTitle = file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
      setPdfLabel(`${file.name} (${pageCount} pages extracted)`);
      setTitleHint(cleanTitle);
      setTextInput(text);
      await handleGenerate(text, cleanTitle);
    } catch {
      notify('Could not extract text from this PDF file.', 'warning');
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleLoadSamplePdf = async (sample: { label: string; url: string }) => {
    setExtractingPdf(true);
    try {
      const res = await fetch(sample.url);
      if (!res.ok) throw new Error('Sample PDF not found');
      const blob = await res.blob();
      const { pageCount, text } = await extractPdfText(blob);
      const cleanTitle = sample.label.replace(/ PDF$/i, '');
      setPdfLabel(`${sample.label} (${pageCount} pages)`);
      setTitleHint(cleanTitle);
      setTextInput(text || `${cleanTitle}\nCore Concepts: Distributed Consensus, Leader Election, Log Replication, Safety`);
      await handleGenerate(text || `${cleanTitle}\nCore Concepts: Distributed Consensus, Leader Election, Log Replication, Safety`, cleanTitle);
    } catch {
      notify('Could not load sample PDF.', 'warning');
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleGenerateWithNapkin = async () => {
    if (!textInput.trim()) {
      notify('Provide PDF or text content first.', 'warning');
      return;
    }
    if (!napkinServerConfigured && !napkinApiKey.trim()) {
      notify('Paste your Napkin AI API Bearer Token (from app.napkin.ai > Settings > Developers) or set NAPKIN_API_KEY in .env.', 'warning');
      return;
    }

    setNapkinLoading(true);
    setNapkinPreviewSvg('');
    try {
      const created = await apiPost<NapkinVisualResponse>('/api/napkin/visual', {
        content: textInput.slice(0, 4000),
        context: `Create a clean ${napkinVisualType} for "${titleHint || 'Study Notes'}"`,
        format: napkinFormat,
        apiKey: napkinApiKey.trim() || undefined,
      });
      setNapkinResult(created);

      const reqId = created.id || created.request_id;
      const files = created.generated_files || created.files || [];
      const firstFileId = files[0]?.id || files[0]?.file_id;
      if (reqId && firstFileId && napkinFormat === 'svg') {
        const assetUrl = `/api/napkin/visual/${encodeURIComponent(reqId)}/file/${encodeURIComponent(firstFileId)}${
          napkinApiKey.trim() ? `?key=${encodeURIComponent(napkinApiKey.trim())}` : ''
        }`;
        const svgRes = await fetch(assetUrl);
        if (svgRes.ok) {
          setNapkinPreviewSvg(await svgRes.text());
        }
      }
      notify(`Napkin AI request submitted (status: ${created.status || 'processing'}).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Napkin AI generation failed.', 'warning');
    } finally {
      setNapkinLoading(false);
    }
  };

  const napkinFiles = napkinResult?.generated_files || napkinResult?.files || [];
  const napkinRequestId = napkinResult?.id || napkinResult?.request_id;

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">PDF &amp; Text Visual Studio</h1>
            <Badge tone="primary">
              <Sparkles size={12} /> Napkin AI + Instant Diagram Engine
            </Badge>
          </div>
          <p className="kairo-page-subtitle">
            Upload a PDF or paste study text to generate interactive <strong>Mind Maps</strong>, <strong>Tree Diagrams</strong>, <strong>Bar Graphs</strong>, and <strong>Acronyms</strong> — or export via Napkin AI API.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadSvgElement(mindMapRef.current, 'kairo-mindmap.svg')}
          >
            <Download size={14} /> Mind Map SVG
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadSvgElement(treeRef.current, 'kairo-tree-diagram.svg')}
          >
            <Download size={14} /> Tree SVG
          </Button>
        </div>
      </div>

      <div className="kairo-grid-2" style={{ marginBottom: '20px' }}>
        <Card
          title="1. PDF & Text Input"
          subtitle="Upload any PDF (text extracted via pdfjs-dist) or paste notes/metrics"
        >
          <div style={{ display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="kairo-btn kairo-btn-secondary kairo-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                <span>{extractingPdf ? 'Extracting PDF…' : 'Upload PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handlePdfUpload(file);
                  }}
                />
              </label>

              {SAMPLE_PDFS.map((sample) => (
                <Button
                  key={sample.url}
                  size="sm"
                  variant="ghost"
                  onClick={() => handleLoadSamplePdf(sample)}
                  disabled={extractingPdf}
                >
                  <FileText size={13} /> {sample.label}
                </Button>
              ))}
            </div>

            {pdfLabel && (
              <Badge tone="success">
                <FileText size={12} /> Extracted: {pdfLabel}
              </Badge>
            )}

            <input
              className="kairo-input"
              placeholder="Central topic / title (e.g., Operating Systems Architecture)"
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
            />

            <textarea
              className="kairo-input"
              rows={7}
              style={{ height: 'auto', padding: '10px', fontFamily: 'inherit', lineHeight: 1.5 }}
              placeholder="Paste lecture notes, PDF text, metrics (e.g., CNN: 92%, SVM: 85%), or acronyms..."
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <Button onClick={() => handleGenerate()} disabled={generating}>
                <Sparkles size={15} />
                <span>{generating ? 'Generating…' : 'Convert to All 4 Visuals'}</span>
              </Button>
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setPdfLabel('');
                    setTitleHint(p.title);
                    setTextInput(p.text);
                    handleGenerate(p.text, p.title);
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
        </Card>

        <Card
          title="2. Napkin AI Official API Integration"
          subtitle="https://api.napkin.ai/v1/visual · Export editable SVG, PNG, or PPT"
          action={
            <a
              href="https://app.napkin.ai"
              target="_blank"
              rel="noreferrer"
              className="kairo-btn kairo-btn-secondary kairo-btn-sm"
            >
              <ExternalLink size={14} /> Open Napkin AI
            </a>
          }
        >
          <div style={{ display: 'grid', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge tone={napkinServerConfigured || napkinApiKey ? 'success' : 'info'}>
                <KeyRound size={12} />{' '}
                {napkinServerConfigured
                  ? 'Server NAPKIN_API_KEY configured'
                  : napkinApiKey
                    ? 'Using session API token'
                    : 'Optional: Paste API token (local engine always active)'}
              </Badge>
            </div>

            <input
              type="password"
              className="kairo-input"
              placeholder="Napkin AI Bearer Token (app.napkin.ai > Settings > Developers)"
              value={napkinApiKey}
              onChange={(e) => setNapkinApiKey(e.target.value)}
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                className="kairo-select"
                style={{ flex: '1 1 160px' }}
                value={napkinVisualType}
                onChange={(e) => setNapkinVisualType(e.target.value as typeof napkinVisualType)}
              >
                <option value="mind map">Mind Map</option>
                <option value="tree diagram">Tree Diagram</option>
                <option value="bar graph">Bar Graph</option>
                <option value="infographic">Acronyms / Infographic</option>
              </select>

              <select
                className="kairo-select"
                style={{ width: '120px' }}
                value={napkinFormat}
                onChange={(e) => setNapkinFormat(e.target.value as typeof napkinFormat)}
              >
                <option value="svg">SVG</option>
                <option value="png">PNG</option>
                <option value="ppt">PPT</option>
              </select>

              <Button variant="primary" onClick={handleGenerateWithNapkin} disabled={napkinLoading}>
                <Sparkles size={14} />
                <span>{napkinLoading ? 'Calling Napkin AI…' : 'Generate via Napkin AI'}</span>
              </Button>
            </div>

            {napkinResult && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border)',
                  fontSize: '12.5px',
                }}
              >
                <div>
                  <strong>Request ID:</strong> {napkinRequestId} · <strong>Status:</strong>{' '}
                  {napkinResult.status || 'submitted'}
                </div>
                {napkinFiles.length > 0 && napkinRequestId && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {napkinFiles.map((f, idx) => {
                      const fid = f.id || f.file_id;
                      if (!fid) return null;
                      const href = `/api/napkin/visual/${encodeURIComponent(napkinRequestId)}/file/${encodeURIComponent(fid)}${
                        napkinApiKey.trim() ? `?key=${encodeURIComponent(napkinApiKey.trim())}` : ''
                      }`;
                      return (
                        <a
                          key={fid}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="kairo-btn kairo-btn-secondary kairo-btn-sm"
                        >
                          <Download size={13} /> Download Variation {idx + 1} ({napkinFormat.toUpperCase()})
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {napkinPreviewSvg && (
              <div
                style={{
                  padding: '10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: '#fff',
                  overflow: 'auto',
                }}
                dangerouslySetInnerHTML={{ __html: napkinPreviewSvg }}
              />
            )}
          </div>
        </Card>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <Button size="sm" variant={activeTab === 'all' ? 'primary' : 'secondary'} onClick={() => setActiveTab('all')}>
          All 4 Visuals
        </Button>
        <Button size="sm" variant={activeTab === 'mindmap' ? 'primary' : 'secondary'} onClick={() => setActiveTab('mindmap')}>
          <Network size={14} /> Mind Map
        </Button>
        <Button size="sm" variant={activeTab === 'tree' ? 'primary' : 'secondary'} onClick={() => setActiveTab('tree')}>
          <GitFork size={14} /> Tree Diagram
        </Button>
        <Button size="sm" variant={activeTab === 'bar' ? 'primary' : 'secondary'} onClick={() => setActiveTab('bar')}>
          <BarChart3 size={14} /> Bar Graph
        </Button>
        <Button size="sm" variant={activeTab === 'acronyms' ? 'primary' : 'secondary'} onClick={() => setActiveTab('acronyms')}>
          <Type size={14} /> Acronyms &amp; Mnemonics ({bundle.acronyms.length})
        </Button>
        <Badge tone="neutral" style={{ marginLeft: 'auto' }}>
          {bundle.wordCount} words analyzed
        </Badge>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        {(activeTab === 'all' || activeTab === 'mindmap') && (
          <Card
            title={`Mind Map · ${bundle.mindMap.root}`}
            subtitle={`${bundle.mindMap.branches.length} main concept branches`}
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadSvgElement(mindMapRef.current, 'kairo-mindmap.svg')}
              >
                <Download size={14} /> Export SVG
              </Button>
            }
          >
            <MindMapSvg root={bundle.mindMap.root} branches={bundle.mindMap.branches} svgRef={mindMapRef} />
          </Card>
        )}

        {(activeTab === 'all' || activeTab === 'tree') && (
          <Card
            title={`Tree Diagram · ${bundle.treeDiagram.root}`}
            subtitle="Hierarchical parent → topic → sub-topic breakdown"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadSvgElement(treeRef.current, 'kairo-tree-diagram.svg')}
              >
                <Download size={14} /> Export SVG
              </Button>
            }
          >
            <TreeDiagramSvg root={bundle.treeDiagram.root} branches={bundle.treeDiagram.branches} svgRef={treeRef} />
          </Card>
        )}

        {(activeTab === 'all' || activeTab === 'bar') && (
          <Card
            title="Bar Graph Analysis"
            subtitle={
              bundle.barGraph.mode === 'extracted-metrics'
                ? `Extracted numeric metrics (${bundle.barGraph.metricLabel})`
                : 'Concept frequency distribution across input text'
            }
          >
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bundle.barGraph.bars}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="value" name={bundle.barGraph.metricLabel} fill="#6d28d9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {(activeTab === 'all' || activeTab === 'acronyms') && (
          <Card
            title="Acronyms & Study Mnemonics"
            subtitle="Extracted domain acronyms + generated memory mnemonics for quick revision"
          >
            {bundle.acronyms.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                No acronyms found — add uppercase terms or more study keywords to synthesize mnemonics.
              </div>
            ) : (
              <div className="kairo-grid kairo-grid-2">
                {bundle.acronyms.map((item, idx) => (
                  <div
                    key={`${item.acronym}-${idx}`}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-muted)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '18px', color: 'var(--primary)', letterSpacing: '0.06em' }}>
                        {item.acronym}
                      </strong>
                      <Badge tone={item.kind.includes('Mnemonic') ? 'primary' : 'info'}>{item.kind}</Badge>
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, marginBottom: '8px' }}>
                      {item.expansion}
                    </div>
                    {item.kind.includes('Mnemonic') && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {item.letters.map((l, lIdx) => (
                          <Badge key={lIdx} tone="neutral">
                            <strong>{l.letter}</strong> = {l.term}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};
