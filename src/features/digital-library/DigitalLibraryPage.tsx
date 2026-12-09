import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Globe, Info, Search } from 'lucide-react';
import { Badge, Button, Card, Modal } from '@/components/common';
import { fetchPvpsitPortalSnapshot, kairoDataStore } from '@/services/dataStore';
import { DigitalResource, PvpsitPortalData } from '@/types';

export const DigitalLibraryPage: React.FC = () => {
  const [resources, setResources] = useState<DigitalResource[]>([]);
  const [portalData, setPortalData] = useState<PvpsitPortalData | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | DigitalResource['resourceType']>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DigitalResource | null>(null);

  useEffect(() => {
    kairoDataStore.documents.getDigitalResources().then(setResources);
    fetchPvpsitPortalSnapshot().then(setPortalData);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (typeFilter !== 'all' && r.resourceType !== typeFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.subject} ${r.branch} ${r.accessInstructions}`.toLowerCase().includes(q);
    });
  }, [resources, typeFilter, query]);

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Digital Library Portal</h1>
          <p className="kairo-page-subtitle">
            Subscribed e-books, e-journals, NPTEL video courses, DELNET, and research databases (no subscription bypassing).
          </p>
        </div>
      </div>

      {portalData && (
        <Card
          title="PVPSIT Official e-Resource Subscriptions"
          subtitle={portalData.membership}
          style={{ marginBottom: '20px' }}
          action={
            <a href={portalData.portalUrl} target="_blank" rel="noreferrer" className="kairo-btn kairo-btn-secondary kairo-btn-sm">
              <Globe size={14} /> Official Portal
            </a>
          }
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {portalData.eResources.map((er) => (
              <Badge key={er} tone="primary">
                {er}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }}
            />
            <input
              className="kairo-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search IEEE, Elsevier, NPTEL, DELNET, or subject..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="kairo-select"
            style={{ width: 'auto', minWidth: '180px' }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | DigitalResource['resourceType'])}
          >
            <option value="all">All Types</option>
            <option value="database">Databases</option>
            <option value="ejournal">E-Journals</option>
            <option value="ebook">E-Books</option>
            <option value="nptel">NPTEL Courses</option>
            <option value="research">Research / DELNET</option>
          </select>
        </div>
      </Card>

      <div className="kairo-grid kairo-grid-3">
        {filtered.map((res) => (
          <Card key={res.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <Badge tone="info">{res.resourceType}</Badge>
              <Badge tone={res.accessStatus === 'open' ? 'success' : 'warning'}>{res.accessStatus}</Badge>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '15.5px', fontWeight: 700 }}>{res.title}</h3>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--text-muted)' }}>
              {res.subject} · {res.branch}
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Button size="sm" variant="secondary" onClick={() => setSelected(res)}>
                <Info size={14} /> Access Info
              </Button>
              <a href={res.resourceUrl} target="_blank" rel="noreferrer" className="kairo-btn kairo-btn-primary kairo-btn-sm">
                <ExternalLink size={14} /> Visit Verified Link
              </a>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title ?? ''}>
        {selected && (
          <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
            <div><strong>Type:</strong> {selected.resourceType}</div>
            <div><strong>Subject / Branch:</strong> {selected.subject} ({selected.branch})</div>
            <div><strong>Access Status:</strong> {selected.accessStatus}</div>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--surface-muted)' }}>
              <strong>Access Instructions:</strong><br />
              {selected.accessInstructions}
            </div>
            <a href={selected.resourceUrl} target="_blank" rel="noreferrer" className="kairo-btn kairo-btn-primary kairo-btn-md">
              <ExternalLink size={15} /> Open Verified URL
            </a>
          </div>
        )}
      </Modal>
    </div>
  );
};
