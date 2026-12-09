import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { fetchPvpsitPortalSnapshot, triggerPvpsitPortalSync } from '@/services/dataStore';
import { PvpsitPortalData } from '@/types';
import { formatDateTime } from '@/utils/date';

export const PvpsitPortalPage: React.FC = () => {
  const { notify } = useToast();
  const [data, setData] = useState<PvpsitPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    setLoading(true);
    const snap = await fetchPvpsitPortalSnapshot();
    setData(snap);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const fresh = await triggerPvpsitPortalSync();
      setData(fresh);
      notify(
        fresh.source === 'live-portal'
          ? 'Live data synced from PVPSIT Central Library portal.'
          : 'Official site unreachable right now — refreshed cached PVPSIT baseline.',
        fresh.source === 'live-portal' ? 'success' : 'info'
      );
    } catch {
      notify('Unable to reach backend sync API right now.', 'warning');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading PVPSIT Central Library data...
        </div>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card title="PVPSIT Official Portal">
        <div style={{ display: 'grid', gap: '12px', justifyItems: 'start' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            No cached PVPSIT portal snapshot found yet. Click below to fetch live data from the official portal.
          </p>
          <Button onClick={handleSync} disabled={syncing}>
            <RefreshCw size={15} /> {syncing ? 'Syncing...' : 'Fetch Live PVPSIT Portal Data'}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <div className="kairo-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {data.logoUrl && (
            <img
              src={data.logoUrl}
              alt="PVPSIT Central Library"
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid var(--border)',
                background: 'var(--surface)',
              }}
            />
          )}
          <div>
            <h1 className="kairo-page-title">PVPSIT Central Library — Official Portal</h1>
            <p className="kairo-page-subtitle">
              {data.institution} · Last synced {formatDateTime(data.syncedAt)}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={handleSync} disabled={syncing}>
            <RefreshCw size={15} /> {syncing ? 'Syncing Live...' : 'Sync Live from Official Site'}
          </Button>
          <a
            href={data.portalUrl}
            target="_blank"
            rel="noreferrer"
            className="kairo-btn kairo-btn-secondary kairo-btn-md"
          >
            <ExternalLink size={15} /> Open pvpsiddhartha.ac.in
          </a>
        </div>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <Card
          title="Library Holdings & Infrastructure"
          subtitle="Holdings & operational data for the PVPSIT Central Library"
          action={
            <Badge tone={data.source === 'live-portal' ? 'success' : 'info'}>
              {data.source === 'live-portal' ? 'Live Portal API' : 'Cached Baseline'}
            </Badge>
          }
        >
          <div className="kairo-grid kairo-grid-4">
            {data.holdings.map((item) => (
              <div
                key={item.label}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-muted)',
                }}
              >
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.label}</div>
                <div style={{ fontSize: '21px', fontWeight: 800, color: 'var(--primary)', marginTop: '4px' }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="kairo-grid kairo-grid-2">
          <Card title="About Central Library" subtitle={data.classification}>
            <div style={{ display: 'grid', gap: '10px', fontSize: '13.5px', lineHeight: 1.6, color: 'var(--text-muted)' }}>
              {data.about.map((para, idx) => (
                <p key={idx} style={{ margin: 0 }}>
                  {para}
                </p>
              ))}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '6px' }}>
                <Badge tone="primary">{data.lms}</Badge>
                <Badge tone="info">{data.membership}</Badge>
              </div>
            </div>
          </Card>

          <div style={{ display: 'grid', gap: '16px' }}>
            <Card title="Library Timings" action={<Clock size={17} color="var(--primary)" />}>
              <div style={{ display: 'grid', gap: '8px', fontSize: '14px' }}>
                {data.timings.map((t) => (
                  <div
                    key={t.label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'var(--surface-muted)',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{t.label}</span>
                    <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{t.value}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Online e-Resources & Official PDFs" action={<Globe size={17} color="var(--accent)" />}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginBottom: '14px' }}>
                {data.eResources.map((er) => (
                  <Badge key={er} tone="info">
                    <BookOpen size={12} /> {er}
                  </Badge>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {data.officialDocuments.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="kairo-btn kairo-btn-secondary kairo-btn-sm"
                  >
                    <FileText size={14} /> {doc.title}
                  </a>
                ))}
              </div>
            </Card>
          </div>
        </div>

        <Card
          title="Staff @ Central Library"
          subtitle="PVPSIT library personnel directory"
          action={
            <Badge tone="primary">
              <Users size={12} /> {data.staff.length} Staff Members
            </Badge>
          }
        >
          <div className="kairo-grid kairo-grid-3">
            {data.staff.map((member) => (
              <div
                key={member.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                {member.photoUrl ? (
                  <img
                    src={member.photoUrl}
                    alt={member.name}
                    style={{
                      width: '58px',
                      height: '64px',
                      borderRadius: '10px',
                      objectFit: 'cover',
                      border: '1px solid var(--border)',
                      flexShrink: 0,
                    }}
                  />
                ) : null}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '14.5px' }}>{member.name}</div>
                  {member.qualification && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {member.qualification}
                    </div>
                  )}
                  <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <Badge tone="primary">{member.role}</Badge>
                    <Badge tone={member.status === 'on-duty' ? 'success' : 'neutral'}>{member.status}</Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {data.galleryUrls && data.galleryUrls.length > 0 && (
          <Card title="Central Library Gallery" subtitle="Photos from pvpsiddhartha.ac.in">
            <div className="kairo-grid kairo-grid-3">
              {data.galleryUrls.map((src, idx) => (
                <img
                  key={src}
                  src={src}
                  alt={`PVPSIT Central Library ${idx + 1}`}
                  style={{
                    width: '100%',
                    height: '190px',
                    objectFit: 'cover',
                    borderRadius: '12px',
                    border: '1px solid var(--border)',
                  }}
                />
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};
