import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfInspectionResult {
  pageCount: number;
  previewDataUrl?: string;
}

export async function inspectPdfBlob(blob: Blob): Promise<PdfInspectionResult> {
  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  try {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.7 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const context = canvas.getContext('2d');
    if (context) {
      await page.render({ canvasContext: context, viewport, canvas }).promise;
      return { pageCount, previewDataUrl: canvas.toDataURL('image/png') };
    }
  } catch {
    // Canvas rendering may be unavailable in headless unit tests
  }

  return { pageCount };
}

export async function extractPdfText(blob: Blob, maxPages = 15): Promise<{ pageCount: number; text: string }> {
  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const limit = Math.min(pageCount, maxPages);
  const parts: string[] = [];

  for (let p = 1; p <= limit; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ('str' in item ? String(item.str) : ''))
      .filter(Boolean)
      .join(' ');
    if (lines.trim()) {
      parts.push(lines.trim());
    }
  }

  return {
    pageCount,
    text: parts.join('\n\n'),
  };
}

export function parsePageRangeCount(rangeStr: string, totalPages: number): number {
  const trimmed = rangeStr.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') return totalPages;

  const pages = new Set<number>();
  for (const part of trimmed.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aRaw, bRaw] = seg.split('-');
      const a = Number(aRaw);
      const b = Number(bRaw);
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= a) {
        for (let p = Math.floor(a); p <= Math.min(totalPages, Math.floor(b)); p++) {
          pages.add(p);
        }
      }
    } else {
      const n = Number(seg);
      if (Number.isFinite(n) && n >= 1 && n <= totalPages) {
        pages.add(Math.floor(n));
      }
    }
  }
  return pages.size > 0 ? pages.size : totalPages;
}
