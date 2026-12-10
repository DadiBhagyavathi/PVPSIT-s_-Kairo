import {
  SEED_BOOKINGS,
  SEED_BOOKS,
  SEED_COPIES,
  SEED_DIGITAL_RESOURCES,
  SEED_DOCUMENTS,
  SEED_LOANS,
  SEED_NOTIFICATIONS,
  SEED_PRINT_JOBS,
  SEED_PRINT_PRICING,
  SEED_READING_LIST,
  SEED_RESEARCH_WORKSPACE,
  SEED_STAFF,
  SEED_STUDY_SEATS,
} from '@/data';
import { KairoDataStore } from '@/services/repositories';
import { idbClear, idbGet, idbSet } from './indexedDb';
import { clearKairoStorage, readStorage, writeStorage } from './storage';

const STORAGE_SCHEMA_VERSION = 'v2';

function ensureSchemaVersion(): void {
  const current = readStorage<string | null>('schema_version', null);
  if (current !== STORAGE_SCHEMA_VERSION) {
    clearKairoStorage();
    writeStorage('schema_version', STORAGE_SCHEMA_VERSION);
  }
}

async function loadCollection<T>(key: string, fallback: T): Promise<T> {
  ensureSchemaVersion();
  const fromStorage = readStorage<T | null>(key, null);
  if (fromStorage !== null) return fromStorage;

  const fromIdb = await idbGet<T>(key);
  if (fromIdb !== null) {
    writeStorage(key, fromIdb);
    return fromIdb;
  }

  writeStorage(key, fallback);
  await idbSet(key, fallback);
  return fallback;
}

async function saveCollection<T>(key: string, value: T): Promise<void> {
  ensureSchemaVersion();
  writeStorage(key, value);
  await idbSet(key, value);
}

export const localDataStore: KairoDataStore = {
  catalog: {
    getBooks: () => loadCollection('books', SEED_BOOKS),
    saveBooks: (books) => saveCollection('books', books),
    getCopies: () => loadCollection('copies', SEED_COPIES),
    saveCopies: (copies) => saveCollection('copies', copies),
    getLoans: () => loadCollection('loans', SEED_LOANS),
    saveLoans: (loans) => saveCollection('loans', loans),
  },
  documents: {
    getDocuments: () => loadCollection('documents', SEED_DOCUMENTS),
    saveDocuments: (docs) => saveCollection('documents', docs),
    getDigitalResources: () => loadCollection('digital_resources', SEED_DIGITAL_RESOURCES),
    saveDigitalResources: (resources) => saveCollection('digital_resources', resources),
  },
  operations: {
    getPrintJobs: () => loadCollection('print_jobs', SEED_PRINT_JOBS),
    savePrintJobs: (jobs) => saveCollection('print_jobs', jobs),
    getPrintPricing: () => loadCollection('print_pricing', SEED_PRINT_PRICING),
    savePrintPricing: (config) => saveCollection('print_pricing', config),
    getSeats: async () => SEED_STUDY_SEATS,
    getBookings: () => loadCollection('bookings', SEED_BOOKINGS),
    saveBookings: (bookings) => saveCollection('bookings', bookings),
    getNotifications: () => loadCollection('notifications', SEED_NOTIFICATIONS),
    saveNotifications: (items) => saveCollection('notifications', items),
    getStaff: () => loadCollection('staff', SEED_STAFF),
    saveStaff: (staff) => saveCollection('staff', staff),
    getReadingList: () => loadCollection('reading_list', SEED_READING_LIST),
    saveReadingList: (items) => saveCollection('reading_list', items),
    getResearchWorkspace: () => loadCollection('research_workspace', SEED_RESEARCH_WORKSPACE),
    saveResearchWorkspace: (items) => saveCollection('research_workspace', items),
  },
  async resetAll() {
    clearKairoStorage();
    writeStorage('schema_version', STORAGE_SCHEMA_VERSION);
    await idbClear();
  },
};
