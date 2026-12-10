import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, FileText, Info, Printer, Receipt, Upload, XCircle } from 'lucide-react';
import { Badge, Button, Card, Modal, Table, TableColumn, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { apiPost, isRemoteReady, kairoDataStore, localDataStore } from '@/services/dataStore';
import { idbSaveFile } from '@/services/local';
import { NotificationItem, PrintJob, PrintPricingConfig, PrintStatus } from '@/types';
import { formatDateTime } from '@/utils/date';
import { inspectPdfBlob, parsePageRangeCount } from '@/utils/pdf';

const MAX_PDF_BYTES = 15 * 1024 * 1024;

const STATUS_TONE: Record<PrintStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral'> = {
  'awaiting-payment': 'warning',
  'awaiting-otp': 'info',
  printing: 'primary' as 'info',
  completed: 'success',
  failed: 'danger',
  cancelled: 'neutral',
};

export function calculatePrintCost(
  selectedPages: number,
  copies: number,
  colourMode: 'bw' | 'color',
  printSides: 'single' | 'double',
  pricing: PrintPricingConfig
): number {
  const rate =
    colourMode === 'bw'
      ? printSides === 'double'
        ? pricing.bwDouble
        : pricing.bwSingle
      : printSides === 'double'
        ? pricing.colorDouble
        : pricing.colorSingle;
  return Number((selectedPages * copies * rate).toFixed(2));
}

export const EPrintPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();

  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [pricing, setPricing] = useState<PrintPricingConfig>({
    bwSingle: 2,
    bwDouble: 1.5,
    colorSingle: 8,
    colorDouble: 7,
  });

  const [fileName, setFileName] = useState('cs301-algorithms-exam-2025.pdf');
  const [fileBlobId, setFileBlobId] = useState<string | undefined>(undefined);
  const [totalPages, setTotalPages] = useState(6);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
  const [uploadError, setUploadError] = useState('');
  const [pageRange, setPageRange] = useState('1-6');
  const [copies, setCopies] = useState(1);
  const [colourMode, setColourMode] = useState<'bw' | 'color'>('bw');
  const [printSides, setPrintSides] = useState<'single' | 'double'>('double');
  const [station, setStation] = useState('E-Print Kiosk #1 (Digital Library Zone)');

  const [payingJob, setPayingJob] = useState<PrintJob | null>(null);
  const [receiptJob, setReceiptJob] = useState<PrintJob | null>(null);

  useEffect(() => {
    Promise.all([kairoDataStore.operations.getPrintJobs(), kairoDataStore.operations.getPrintPricing()]).then(
      ([loadedJobs, loadedPricing]) => {
        setJobs(loadedJobs);
        setPricing(loadedPricing);
      }
    );
  }, []);

  const visibleJobs = useMemo(
    () => (user?.role === 'staff' ? jobs : jobs.filter((j) => !user || j.userId === user.id)),
    [jobs, user]
  );

  const selectedPageCount = useMemo(
    () => parsePageRangeCount(pageRange, totalPages),
    [pageRange, totalPages]
  );

  const estimatedCost = useMemo(
    () => calculatePrintCost(selectedPageCount, copies, colourMode, printSides, pricing),
    [selectedPageCount, copies, colourMode, printSides, pricing]
  );

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF files (.pdf) are supported.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setUploadError('File exceeds the 15 MB maximum demo limit.');
      return;
    }

    try {
      const info = await inspectPdfBlob(file);
      const blobId = `pdf-${Date.now()}`;
      await idbSaveFile({
        id: blobId,
        name: file.name,
        type: file.type || 'application/pdf',
        size: file.size,
        blob: file,
        uploadedAt: new Date().toISOString(),
      });

      setFileName(file.name);
      setFileBlobId(blobId);
      setTotalPages(info.pageCount);
      setPageRange(`1-${info.pageCount}`);
      setPreviewUrl(info.previewDataUrl);
      notify(`Loaded "${file.name}" (${info.pageCount} pages) into IndexedDB.`, 'success');
    } catch {
      setUploadError('Could not parse this PDF file. Please choose a valid PDF.');
    }
  };

  const createPrintOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ job: PrintJob }>('/api/print-jobs', {
          userId: user.id,
          userName: user.name,
          fileName,
          fileBlobId,
          totalPages,
          selectedPages: selectedPageCount,
          pageRange,
          copies,
          colourMode,
          printSides,
          station,
        });
        const next = [res.job, ...jobs];
        setJobs(next);
        await localDataStore.operations.savePrintJobs(next);
        setPayingJob(res.job);
        return;
      } catch {
        // Fallback to local creation
      }
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const newJob: PrintJob = {
      id: `PRT-${Date.now().toString().slice(-4)}`,
      userId: user.id,
      userName: user.name,
      fileName,
      fileBlobId,
      totalPages,
      pageRange,
      copies,
      colourMode,
      printSides,
      estimatedCost,
      paymentStatus: 'pending',
      otp,
      status: 'awaiting-payment',
      station,
      createdAt: new Date().toISOString(),
    };
    const next = [newJob, ...jobs];
    setJobs(next);
    await kairoDataStore.operations.savePrintJobs(next);
    setPayingJob(newJob);
  };

  const confirmSimulatedPayment = async (job: PrintJob) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ job: PrintJob; notification: NotificationItem }>(
          `/api/print-jobs/${job.id}/pay`
        );
        const next = jobs.map((j) => (j.id === job.id ? res.job : j));
        setJobs(next);
        await localDataStore.operations.savePrintJobs(next);
        setPayingJob(null);
        setReceiptJob(res.job);
        notify(`Simulated payment confirmed. Your release OTP is ${res.job.otp}.`, 'success');
        return;
      } catch {
        // Fallback below
      }
    }

    const updated: PrintJob = {
      ...job,
      paymentStatus: 'paid',
      status: 'awaiting-otp',
      receiptId: `RCPT-${job.id.replace('PRT-', '')}`,
    };
    const next = jobs.map((j) => (j.id === job.id ? updated : j));
    setJobs(next);
    await kairoDataStore.operations.savePrintJobs(next);

    if (user) {
      const notifs = await kairoDataStore.operations.getNotifications();
      await kairoDataStore.operations.saveNotifications([
        {
          id: `NTF-${Date.now()}`,
          userId: user.id,
          title: 'E-Print Paid — OTP Generated',
          message: `${updated.fileName} (${updated.id}) paid ₹${updated.estimatedCost}. OTP: ${updated.otp}`,
          category: 'eprint',
          createdAt: new Date().toISOString(),
          actionPath: '/eprint',
        },
        ...notifs,
      ]);
    }

    setPayingJob(null);
    setReceiptJob(updated);
    notify(`Simulated payment confirmed. Your release OTP is ${updated.otp}.`, 'success');
  };

  const cancelBeforePrinting = async (job: PrintJob) => {
    if (job.status !== 'awaiting-payment' && job.status !== 'awaiting-otp') return;
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ job: PrintJob }>(`/api/print-jobs/${job.id}/status`, {
          status: 'cancelled',
        });
        const next = jobs.map((j) => (j.id === job.id ? res.job : j));
        setJobs(next);
        await localDataStore.operations.savePrintJobs(next);
        notify(`Cancelled job ${job.id}.`, 'info');
        return;
      } catch {
        // Fallback below
      }
    }

    const next = jobs.map((j) =>
      j.id === job.id
        ? {
            ...j,
            status: 'cancelled' as const,
            paymentStatus: j.paymentStatus === 'paid' ? ('refunded' as const) : ('pending' as const),
          }
        : j
    );
    setJobs(next);
    await kairoDataStore.operations.savePrintJobs(next);
    notify(`Cancelled job ${job.id}.`, 'info');
  };

  const columns: TableColumn<PrintJob>[] = [
    {
      key: 'id',
      header: 'Job ID',
      sortValue: (j) => j.id,
      render: (j) => (
        <div>
          <strong>{j.id}</strong>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{j.fileName}</div>
        </div>
      ),
    },
    {
      key: 'spec',
      header: 'Print Settings',
      render: (j) => (
        <span style={{ fontSize: '12.5px' }}>
          Pages {j.pageRange} × {j.copies} · {j.colourMode === 'color' ? 'Colour' : 'B&W'} · {j.printSides}
        </span>
      ),
    },
    {
      key: 'cost',
      header: 'Cost',
      sortValue: (j) => j.estimatedCost,
      render: (j) => (
        <div>
          <strong>₹{j.estimatedCost.toFixed(2)}</strong>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{j.paymentStatus}</div>
        </div>
      ),
    },
    {
      key: 'otp',
      header: 'Release OTP',
      render: (j) =>
        j.paymentStatus === 'paid' || j.paymentStatus === 'refunded' ? (
          <Badge tone="primary">{j.otp}</Badge>
        ) : (
          <span style={{ color: 'var(--text-subtle)' }}>Pay first</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (j) => j.status,
      render: (j) => <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>,
    },
    {
      key: 'created',
      header: 'Created',
      sortValue: (j) => j.createdAt,
      render: (j) => <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatDateTime(j.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (j) => (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {j.status === 'awaiting-payment' && (
            <Button size="sm" onClick={() => setPayingJob(j)}>
              <CreditCard size={13} /> Pay
            </Button>
          )}
          {j.paymentStatus === 'paid' && (
            <Button size="sm" variant="secondary" onClick={() => setReceiptJob(j)}>
              <Receipt size={13} /> Receipt
            </Button>
          )}
          {(j.status === 'awaiting-payment' || j.status === 'awaiting-otp') && (
            <Button size="sm" variant="ghost" onClick={() => cancelBeforePrinting(j)}>
              <XCircle size={13} /> Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">E-Print Workflow</h1>
          <p className="kairo-page-subtitle">
            Upload PDF (IndexedDB) → Customize → Live Cost → Simulated Payment → OTP → Staff Release.
          </p>
        </div>
        <Badge tone="info">
          Demo Rates: B&amp;W ₹{pricing.bwSingle}/₹{pricing.bwDouble} · Colour ₹{pricing.colorSingle}/₹{pricing.colorDouble}
        </Badge>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(260px, 1fr)', gap: '16px', alignItems: 'start' }}>
          <Card title="1. Upload & Customize Print Job" subtitle="Files stay in your browser IndexedDB; no real printer or payment gateway connected">
            <form onSubmit={createPrintOrder} style={{ display: 'grid', gap: '14px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <label className="kairo-btn kairo-btn-secondary kairo-btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Upload PDF (max 15 MB)
                  <input type="file" accept="application/pdf,.pdf" onChange={handlePdfUpload} style={{ display: 'none' }} />
                </label>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>
                  <FileText size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  {fileName} ({totalPages} pages)
                </span>
              </div>

              {uploadError && (
                <div role="alert" style={{ fontSize: '13px', color: 'var(--danger)', background: 'var(--danger-soft)', padding: '8px 10px', borderRadius: '8px' }}>
                  {uploadError}
                </div>
              )}

              <div className="kairo-grid kairo-grid-3">
                <label style={{ display: 'grid', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Page Range (e.g. 1-4,6)</span>
                  <input className="kairo-input" value={pageRange} onChange={(e) => setPageRange(e.target.value)} />
                </label>
                <label style={{ display: 'grid', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Copies</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="kairo-input"
                    value={copies}
                    onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
                  />
                </label>
                <label style={{ display: 'grid', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Station</span>
                  <select className="kairo-select" value={station} onChange={(e) => setStation(e.target.value)}>
                    <option value="E-Print Kiosk #1 (Digital Library Zone)">E-Print Kiosk #1 (Digital Library Zone)</option>
                    <option value="E-Print Desk #2 (Help Desk)">E-Print Desk #2 (Help Desk)</option>
                  </select>
                </label>
              </div>

              <div className="kairo-grid kairo-grid-2">
                <label style={{ display: 'grid', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Colour Mode</span>
                  <select className="kairo-select" value={colourMode} onChange={(e) => setColourMode(e.target.value as 'bw' | 'color')}>
                    <option value="bw">Black &amp; White</option>
                    <option value="color">Full Colour</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Print Sides</span>
                  <select className="kairo-select" value={printSides} onChange={(e) => setPrintSides(e.target.value as 'single' | 'double')}>
                    <option value="double">Double-Sided</option>
                    <option value="single">Single-Sided</option>
                  </select>
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--surface-muted)',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '13.5px' }}>
                  <strong>Order Summary:</strong> {selectedPageCount} page(s) × {copies} copy(ies) ·{' '}
                  <span style={{ fontSize: '17px', fontWeight: 800, color: 'var(--primary)' }}>
                    ₹{estimatedCost.toFixed(2)}
                  </span>
                </div>
                <Button type="submit">
                  <CreditCard size={15} /> Proceed to Simulated Payment
                </Button>
              </div>
            </form>
          </Card>

          <Card title="PDF Preview (pdf.js)" subtitle="Page 1 thumbnail for uploaded PDFs">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="PDF page 1 preview"
                style={{ width: '100%', maxHeight: '260px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--border)' }}
              />
            ) : (
              <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', border: '1px dashed var(--border-strong)', borderRadius: '10px' }}>
                Upload a PDF to render a live page-1 preview with pdf.js, or proceed using the sample PDF metadata.
              </div>
            )}
          </Card>
        </div>

        <Card
          title="Print History & Receipts"
          subtitle="Release happens only after Staff verifies your 6-digit OTP in the Staff Portal"
          action={
            <Badge tone="primary">
              <Printer size={12} /> {visibleJobs.length} jobs
            </Badge>
          }
        >
          <Table columns={columns} data={visibleJobs} rowKey={(j) => j.id} />
        </Card>
      </div>

      <Modal
        open={Boolean(payingJob)}
        onClose={() => setPayingJob(null)}
        title={`Simulated Payment — ${payingJob?.id ?? ''}`}
        footer={
          payingJob && (
            <>
              <Button variant="ghost" onClick={() => setPayingJob(null)}>
                Cancel
              </Button>
              <Button onClick={() => confirmSimulatedPayment(payingJob)}>
                <CheckCircle2 size={15} /> Confirm Demo Payment (₹{payingJob.estimatedCost.toFixed(2)})
              </Button>
            </>
          )
        }
      >
        {payingJob && (
          <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: 'var(--warning-soft)', color: 'var(--warning)', fontSize: '13px' }}>
              <Info size={15} />
              <span>Simulated payment demonstration — no real gateway is called and no card details are stored.</span>
            </div>
            <div>
              <strong>Document:</strong> {payingJob.fileName} <br />
              <strong>Settings:</strong> Pages {payingJob.pageRange} × {payingJob.copies} ({payingJob.colourMode}, {payingJob.printSides}-sided) <br />
              <strong>Station:</strong> {payingJob.station} <br />
              <strong>Total Payable:</strong> ₹{payingJob.estimatedCost.toFixed(2)} (Demo Price Table)
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(receiptJob)}
        onClose={() => setReceiptJob(null)}
        title={`E-Print Receipt — ${receiptJob?.receiptId ?? receiptJob?.id ?? ''}`}
      >
        {receiptJob && (
          <div style={{ display: 'grid', gap: '10px', fontSize: '14px' }}>
            <div><strong>Job ID:</strong> {receiptJob.id}</div>
            <div><strong>Student:</strong> {receiptJob.userName}</div>
            <div><strong>File:</strong> {receiptJob.fileName}</div>
            <div><strong>Amount Paid (Simulated):</strong> ₹{receiptJob.estimatedCost.toFixed(2)}</div>
            <div><strong>Status:</strong> {receiptJob.status}</div>
            <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--primary-soft)', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 700 }}>STAFF VERIFICATION OTP</div>
              <div style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '0.18em', color: 'var(--primary)' }}>
                {receiptJob.otp}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Present this OTP at {receiptJob.station}. Staff must verify before printing/release.
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
