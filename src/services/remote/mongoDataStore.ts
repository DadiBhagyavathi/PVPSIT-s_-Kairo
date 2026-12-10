import { KairoDataStore } from '@/services/repositories';
import { NationalLibraryData, PrintPricingConfig, PvpsitPortalData } from '@/types';

async function apiGet<T>(collection: string): Promise<T[]> {
  const res = await fetch(`/api/${collection}`);
  if (!res.ok) {
    throw new Error(`GET /api/${collection} failed (${res.status})`);
  }
  return (await res.json()) as T[];
}

async function apiPut<T>(collection: string, items: T[]): Promise<void> {
  const res = await fetch(`/api/${collection}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  if (!res.ok) {
    throw new Error(`PUT /api/${collection} failed (${res.status})`);
  }
}

export async function apiGetJson<TResponse>(path: string): Promise<TResponse> {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `GET ${path} failed (${res.status})`);
  }
  return data as TResponse;
}

export async function apiPost<TResponse>(path: string, body?: unknown): Promise<TResponse> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `POST ${path} failed (${res.status})`);
  }
  return data as TResponse;
}

export interface ApiHealthResponse {
  ok: boolean;
  database?: string;
  backend?: 'mongodb-atlas' | 'local-json-db' | string;
  stats?: Record<string, number>;
}

export async function checkMongoHealth(): Promise<ApiHealthResponse> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false };
    return (await res.json()) as ApiHealthResponse;
  } catch {
    return { ok: false };
  }
}

export async function fetchPvpsitPortalSnapshot(): Promise<PvpsitPortalData | null> {
  try {
    const res = await fetch('/api/portal/pvpsit');
    if (!res.ok) return null;
    return (await res.json()) as PvpsitPortalData;
  } catch {
    return null;
  }
}

export async function triggerPvpsitPortalSync(): Promise<PvpsitPortalData> {
  const res = await fetch('/api/portal/pvpsit/sync', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`Sync failed (${res.status})`);
  }
  return (await res.json()) as PvpsitPortalData;
}

export async function fetchNationalLibrarySnapshot(): Promise<NationalLibraryData | null> {
  try {
    const res = await fetch('/api/portal/national-library');
    if (!res.ok) return null;
    return (await res.json()) as NationalLibraryData;
  } catch {
    return null;
  }
}

export async function triggerNationalLibrarySync(): Promise<NationalLibraryData> {
  const res = await fetch('/api/portal/national-library/sync', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`National Library sync failed (${res.status})`);
  }
  return (await res.json()) as NationalLibraryData;
}

export const mongoDataStore: KairoDataStore = {
  catalog: {
    getBooks: () => apiGet('books'),
    saveBooks: (books) => apiPut('books', books),
    getCopies: () => apiGet('copies'),
    saveCopies: (copies) => apiPut('copies', copies),
    getLoans: () => apiGet('loans'),
    saveLoans: (loans) => apiPut('loans', loans),
  },
  documents: {
    getDocuments: () => apiGet('documents'),
    saveDocuments: (docs) => apiPut('documents', docs),
    getDigitalResources: () => apiGet('digital_resources'),
    saveDigitalResources: (resources) => apiPut('digital_resources', resources),
  },
  operations: {
    getPrintJobs: () => apiGet('print_jobs'),
    savePrintJobs: (jobs) => apiPut('print_jobs', jobs),
    getPrintPricing: async () => {
      const list = await apiGet<PrintPricingConfig>('print_pricing');
      return list[0] ?? { bwSingle: 2, bwDouble: 1.5, colorSingle: 8, colorDouble: 7 };
    },
    savePrintPricing: (config) => apiPut('print_pricing', [config]),
    getSeats: () => apiGet('study_spaces'),
    getBookings: () => apiGet('bookings'),
    saveBookings: (bookings) => apiPut('bookings', bookings),
    getNotifications: () => apiGet('notifications'),
    saveNotifications: (items) => apiPut('notifications', items),
    getStaff: () => apiGet('staff'),
    saveStaff: (staff) => apiPut('staff', staff),
    getReadingList: () => apiGet('reading_list'),
    saveReadingList: (items) => apiPut('reading_list', items),
    getResearchWorkspace: () => apiGet('research_workspace'),
    saveResearchWorkspace: (items) => apiPut('research_workspace', items),
  },
  async resetAll() {
    const res = await fetch('/api/reset', { method: 'POST' });
    if (!res.ok) {
      throw new Error(`POST /api/reset failed (${res.status})`);
    }
  },
};
