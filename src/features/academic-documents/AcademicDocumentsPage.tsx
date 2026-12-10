import React, { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, Eye, Lock, Search } from 'lucide-react';
import { Badge, Button, Card, Modal, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { kairoDataStore } from '@/services/dataStore';
import { idbGetFile } from '@/services/local';
import { AcademicDocument, DocumentKind } from '@/types';
import { resolvePublicUrl } from '@/utils/url';

export const AcademicDocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const [docs, setDocs] = useState<AcademicDocument[]>([]);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentKind>('all');
  const [branchFilter, setBranchFilter] = useState('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [previewDoc, setPreviewDoc] = useState<AcademicDocument | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string>('');
  const [previewIsBlob, setPreviewIsBlob] = useState(false);

  useEffect(() => {
    kairoDataStore.documents.getDocuments().then(setDocs);
  }, []);

  const branches = useMemo(() => ['All', ...Array.from(new Set(docs.map((d) => d.branch)))], [docs]);
  const semesters = useMemo(() => ['All', ...Array.from(new Set(docs.map((d) => d.semester)))], [docs]);
  const years = useMemo(() => ['All', ...Array.from(new Set(docs.map((d) => d.academicYear)))], [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs
      .filter((d) => {
        if (categoryFilter !== 'all' && d.documentType !== categoryFilter) return false;
        if (branchFilter !== 'All' && d.branch !== branchFilter) return false;
        if (semesterFilter !== 'All' && d.semester !== semesterFilter) return false;
        if (yearFilter !== 'All' && d.academicYear !== yearFilter) return false;
        if (!q) return true;
        return `${d.title} ${d.subject} ${d.department} ${d.branch} ${d.uploadedBy}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }, [docs, query, categoryFilter, branchFilter, semesterFilter, yearFilter]);

  const canAccess = (doc: AcademicDocument): boolean => {
    if (doc.accessLevel !== 'faculty') return true;
    return user?.role === 'faculty' || user?.role === 'staff';
  };

  const closePreview = () => {
    if (previewIsBlob && previewSrc) {
      URL.revokeObjectURL(previewSrc);
    }
    setPreviewDoc(null);
    setPreviewSrc('');
    setPreviewIsBlob(false);
  };

  const openPreview = async (doc: AcademicDocument) => {
    if (!canAccess(doc)) {
      notify('This document is restricted to Faculty and Staff accounts.', 'warning');
      return;
    }
    if (previewIsBlob && previewSrc) {
      URL.revokeObjectURL(previewSrc);
    }
    setPreviewDoc(doc);
    if (doc.fileBlobId) {
      const stored = await idbGetFile(doc.fileBlobId);
      if (stored) {
        setPreviewSrc(URL.createObjectURL(stored.blob));
        setPreviewIsBlob(true);
        return;
      }
    }
    setPreviewSrc(resolvePublicUrl(doc.fileUrl));
    setPreviewIsBlob(false);
  };

  const handleDownload = async (doc: AcademicDocument) => {
    if (!canAccess(doc)) {
      notify('This document is restricted to Faculty and Staff accounts.', 'warning');
      return;
    }
    let href = resolvePublicUrl(doc.fileUrl);
    let revokeUrl = false;
    if (doc.fileBlobId) {
      const stored = await idbGetFile(doc.fileBlobId);
      if (stored) {
        href = URL.createObjectURL(stored.blob);
        revokeUrl = true;
      }
    }
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = doc.fileName || 'document.pdf';
    anchor.target = '_blank';
    anchor.rel = 'noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    if (revokeUrl) {
      window.setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Academic Repository</h1>
          <p className="kairo-page-subtitle">
            Question papers, notices, study materials, newspaper clippings, and department documents.
          </p>
        </div>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }}
            />
            <input
              className="kairo-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search by title, subject, department, or uploader..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="kairo-grid kairo-grid-4">
            <select aria-label="Filter by category" className="kairo-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentKind)}>
              <option value="all">All Categories</option>
              <option value="question-paper">Question Papers</option>
              <option value="study-material">Study Materials</option>
              <option value="notice">Notices</option>
              <option value="newspaper-clipping">Newspaper Clippings</option>
              <option value="department-document">Department Documents</option>
              <option value="official-form">Official Forms</option>
            </select>
            <select aria-label="Filter by branch" className="kairo-select" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              {branches.map((b) => (
                <option key={b} value={b}>{b === 'All' ? 'All Branches' : b}</option>
              ))}
            </select>
            <select aria-label="Filter by semester" className="kairo-select" value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
              {semesters.map((s) => (
                <option key={s} value={s}>{s === 'All' ? 'All Semesters' : `Semester ${s}`}</option>
              ))}
            </select>
            <select aria-label="Filter by academic year" className="kairo-select" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              {years.map((y) => (
                <option key={y} value={y}>{y === 'All' ? 'All Academic Years' : y}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
            No documents matched your search filters.
          </div>
        </Card>
      ) : (
        <div className="kairo-grid kairo-grid-2">
          {filtered.map((doc) => {
            const allowed = canAccess(doc);
            return (
              <Card key={doc.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <Badge tone="primary">{doc.documentType}</Badge>
                    <Badge tone="info">{doc.branch} · Sem {doc.semester}</Badge>
                    <Badge tone="neutral">{doc.academicYear}</Badge>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>{doc.uploadedAt}</span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700 }}>{doc.title}</h3>
                <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--text-muted)' }}>
                  {doc.subject} · Uploaded by {doc.uploadedBy} ({doc.accessLevel})
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {allowed ? (
                    <>
                      <Button size="sm" onClick={() => openPreview(doc)}>
                        <Eye size={14} /> Preview
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => handleDownload(doc)}>
                        <Download size={14} /> Download
                      </Button>
                    </>
                  ) : (
                    <Badge tone="warning">
                      <Lock size={12} /> Faculty &amp; Staff Only
                    </Badge>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(previewDoc)}
        onClose={closePreview}
        title={previewDoc?.title ?? ''}
        footer={
          previewDoc && (
            <a href={previewSrc || previewDoc.fileUrl} target="_blank" rel="noreferrer" className="kairo-btn kairo-btn-primary kairo-btn-md">
              <ExternalLink size={15} /> Open in New Tab
            </a>
          )
        }
      >
        {previewDoc &&
          (/\.(png|jpe?g|webp|svg)(\?|$)/i.test(previewSrc || previewDoc.fileUrl) ? (
            <img
              src={previewSrc || previewDoc.fileUrl}
              alt={previewDoc.title}
              style={{ width: '100%', maxHeight: '460px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--border)' }}
            />
          ) : (
            <iframe
              title={previewDoc.title}
              src={previewSrc || previewDoc.fileUrl}
              style={{ width: '100%', height: '420px', border: '1px solid var(--border)', borderRadius: '8px' }}
            />
          ))}
      </Modal>
    </div>
  );
};
