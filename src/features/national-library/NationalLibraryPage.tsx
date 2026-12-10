import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { fetchNationalLibrarySnapshot, triggerNationalLibrarySync } from '@/services/dataStore';
import { NationalLibraryData } from '@/types';
import { formatDateTime } from '@/utils/date';

export const NationalLibraryPage: React.FC = () => {
  const { notify } = useToast();
  const [data, setData] = useState<NationalLibraryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchNationalLibrarySnapshot()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const fresh = await triggerNationalLibrarySync();
      setData(fresh);
      notify('Synced latest portal data from nationallibrary.gov.in.', 'success');
    } catch {
      notify('Could not reach nationallibrary.gov.in right now; showing cached snapshot.', 'warning');
    } finally {
      setSyncing(false);
    }
  };

  if (loading || !data) {
    return (
      <Card>
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading National Library of India portal data...
        </div>
      </Card>
    );
  }

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">{data.institution}</h1>
            <Badge tone="info">{data.ministry}</Badge>
          </div>
          <p className="kairo-page-subtitle">
            Official National Library portal integration (<code>nationallibrary.gov.in</code>) · Last synced{' '}
            {formatDateTime(data.syncedAt)}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={handleSync} disabled={syncing}>
            <RefreshCw size={15} />
            <span>{syncing ? 'Syncing…' : 'Sync nationallibrary.gov.in'}</span>
          </Button>
          <a
            href={data.portalUrl}
            target="_blank"
            rel="noreferrer"
            className="kairo-btn kairo-btn-primary kairo-btn-md"
          >
            <ExternalLink size={15} />
            <span>Official Website</span>
          </a>
        </div>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ flex: '1 1 420px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
              <Landmark size={18} style={{ color: 'var(--primary)' }} />
              <strong style={{ fontSize: '15px' }}>About the National Library of India</strong>
            </div>
            {data.about.map((para, i) => (
              <p key={i} style={{ margin: '0 0 10px', fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                {para}
              </p>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--text)' }}>
              <MapPin size={15} style={{ color: 'var(--primary)' }} />
              <span>{data.location}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '250px' }}>
            <a
              href={data.opacUrl}
              target="_blank"
              rel="noreferrer"
              className="kairo-btn kairo-btn-primary kairo-btn-md"
            >
              <BookOpen size={15} /> Open NVLI Library Catalogue (OPAC)
            </a>
            <a
              href={data.remoteAccessUrl}
              target="_blank"
              rel="noreferrer"
              className="kairo-btn kairo-btn-secondary kairo-btn-md"
            >
              <ExternalLink size={15} /> Remote Access E-Resources (Knimbus)
            </a>
            <a
              href={data.indianCultureUrl}
              target="_blank"
              rel="noreferrer"
              className="kairo-btn kairo-btn-secondary kairo-btn-md"
            >
              <ExternalLink size={15} /> Digitized Archives (Indian Culture)
            </a>
          </div>
        </div>
      </Card>

      <div className="kairo-grid-2" style={{ marginBottom: '20px' }}>
        <Card title="Reading Room & Division Timings" subtitle="Official operating schedule">
          <div style={{ display: 'grid', gap: '10px' }}>
            {data.timings.map((item) => (
              <div
                key={item.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border)',
                  fontSize: '13.5px',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                  <Clock size={14} /> {item.label}
                </span>
                <strong style={{ whiteSpace: 'nowrap' }}>{item.value}</strong>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Major Divisions & Collections" subtitle="Delivery of Books Act & Specialized Holdings">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {data.collections.map((col) => (
              <Badge key={col} tone="primary">
                {col}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <div className="kairo-grid-2">
        <Card
          title="Official E-Resources, Catalogues & PDFs"
          subtitle="Direct links extracted from nationallibrary.gov.in"
        >
          <div style={{ display: 'grid', gap: '10px' }}>
            {data.eResources.map((res) => (
              <a
                key={`${res.url}-${res.title}`}
                href={res.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-muted)',
                  textDecoration: 'none',
                  color: 'var(--text)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <FileText size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <span style={{ fontWeight: 600, fontSize: '13.5px' }}>{res.title}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <Badge tone="neutral">{res.category}</Badge>
                  <ExternalLink size={14} />
                </div>
              </a>
            ))}
          </div>
        </Card>

        <Card
          title="Official Notices & Circulars"
          subtitle="Latest circulars fetched from nationallibrary.gov.in"
        >
          <div style={{ display: 'grid', gap: '10px' }}>
            {data.notices.map((notice, idx) => (
              <a
                key={`${notice.title}-${idx}`}
                href={notice.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-muted)',
                  textDecoration: 'none',
                  color: 'var(--text)',
                  fontSize: '13.5px',
                }}
              >
                <span>{notice.title}</span>
                <ExternalLink size={14} style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
