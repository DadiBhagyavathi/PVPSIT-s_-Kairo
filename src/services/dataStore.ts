import { SEED_NATIONAL_LIBRARY_BASELINE, SEED_PVPSIT_PORTAL_BASELINE } from '@/data';
import { localDataStore } from '@/services/local';
import {
  apiGetJson,
  apiPost,
  checkMongoHealth,
  fetchNationalLibrarySnapshot as fetchRemoteNationalLibrary,
  fetchPvpsitPortalSnapshot as fetchRemotePortalSnapshot,
  mongoDataStore,
  triggerNationalLibrarySync as triggerRemoteNationalLibrarySync,
  triggerPvpsitPortalSync as triggerRemotePortalSync,
} from '@/services/remote';
import { KairoDataStore } from '@/services/repositories';
import { NationalLibraryData, PvpsitPortalData } from '@/types';

export type ActiveDatabaseLabel = 'MongoDB Atlas' | 'Express API (JSON DB)' | 'Local Storage';

let remoteAvailable: boolean | null = null;
let remoteCheckedAt = 0;
const HEALTH_TTL_MS = 5000;

export async function isRemoteReady(): Promise<boolean> {
  if (typeof window === 'undefined' || window.location.protocol === 'about:') {
    return false;
  }
  const now = Date.now();
  if (remoteAvailable !== null && now - remoteCheckedAt < HEALTH_TTL_MS) {
    return remoteAvailable;
  }
  const health = await checkMongoHealth();
  remoteAvailable = health.ok;
  remoteCheckedAt = now;
  return remoteAvailable;
}

async function withFallback<T>(remoteCall: () => Promise<T>, localCall: () => Promise<T>): Promise<T> {
  if (await isRemoteReady()) {
    try {
      return await remoteCall();
    } catch {
      remoteAvailable = false;
      remoteCheckedAt = Date.now();
    }
  }
  return localCall();
}

export async function getActiveDatabaseLabel(): Promise<ActiveDatabaseLabel> {
  if (typeof window === 'undefined' || window.location.protocol === 'about:') {
    return 'Local Storage';
  }
  const health = await checkMongoHealth();
  remoteAvailable = health.ok;
  remoteCheckedAt = Date.now();
  if (!health.ok) return 'Local Storage';
  return health.backend === 'mongodb-atlas' ? 'MongoDB Atlas' : 'Express API (JSON DB)';
}

export async function fetchPvpsitPortalSnapshot(): Promise<PvpsitPortalData> {
  if (await isRemoteReady()) {
    const snap = await fetchRemotePortalSnapshot();
    if (snap) return snap;
  }
  return SEED_PVPSIT_PORTAL_BASELINE;
}

export async function triggerPvpsitPortalSync(): Promise<PvpsitPortalData> {
  if (await isRemoteReady()) {
    return triggerRemotePortalSync();
  }
  throw new Error('Backend API is offline');
}

export async function fetchNationalLibrarySnapshot(): Promise<NationalLibraryData> {
  if (await isRemoteReady()) {
    const snap = await fetchRemoteNationalLibrary();
    if (snap) return snap;
  }
  return SEED_NATIONAL_LIBRARY_BASELINE;
}

export async function triggerNationalLibrarySync(): Promise<NationalLibraryData> {
  if (await isRemoteReady()) {
    return triggerRemoteNationalLibrarySync();
  }
  throw new Error('Backend API is offline');
}

export { apiGetJson, apiPost, localDataStore };

export const kairoDataStore: KairoDataStore = {
  catalog: {
    getBooks: () => withFallback(() => mongoDataStore.catalog.getBooks(), () => localDataStore.catalog.getBooks()),
    saveBooks: async (books) => {
      await localDataStore.catalog.saveBooks(books);
      if (await isRemoteReady()) await mongoDataStore.catalog.saveBooks(books);
    },
    getCopies: () => withFallback(() => mongoDataStore.catalog.getCopies(), () => localDataStore.catalog.getCopies()),
    saveCopies: async (copies) => {
      await localDataStore.catalog.saveCopies(copies);
      if (await isRemoteReady()) await mongoDataStore.catalog.saveCopies(copies);
    },
    getLoans: () => withFallback(() => mongoDataStore.catalog.getLoans(), () => localDataStore.catalog.getLoans()),
    saveLoans: async (loans) => {
      await localDataStore.catalog.saveLoans(loans);
      if (await isRemoteReady()) await mongoDataStore.catalog.saveLoans(loans);
    },
  },
  documents: {
    getDocuments: () =>
      withFallback(() => mongoDataStore.documents.getDocuments(), () => localDataStore.documents.getDocuments()),
    saveDocuments: async (docs) => {
      await localDataStore.documents.saveDocuments(docs);
      if (await isRemoteReady()) await mongoDataStore.documents.saveDocuments(docs);
    },
    getDigitalResources: () =>
      withFallback(
        () => mongoDataStore.documents.getDigitalResources(),
        () => localDataStore.documents.getDigitalResources()
      ),
    saveDigitalResources: async (resources) => {
      await localDataStore.documents.saveDigitalResources(resources);
      if (await isRemoteReady()) await mongoDataStore.documents.saveDigitalResources(resources);
    },
  },
  operations: {
    getPrintJobs: () =>
      withFallback(() => mongoDataStore.operations.getPrintJobs(), () => localDataStore.operations.getPrintJobs()),
    savePrintJobs: async (jobs) => {
      await localDataStore.operations.savePrintJobs(jobs);
      if (await isRemoteReady()) await mongoDataStore.operations.savePrintJobs(jobs);
    },
    getPrintPricing: () =>
      withFallback(
        () => mongoDataStore.operations.getPrintPricing(),
        () => localDataStore.operations.getPrintPricing()
      ),
    savePrintPricing: async (config) => {
      await localDataStore.operations.savePrintPricing(config);
      if (await isRemoteReady()) await mongoDataStore.operations.savePrintPricing(config);
    },
    getSeats: () =>
      withFallback(() => mongoDataStore.operations.getSeats(), () => localDataStore.operations.getSeats()),
    getBookings: () =>
      withFallback(() => mongoDataStore.operations.getBookings(), () => localDataStore.operations.getBookings()),
    saveBookings: async (bookings) => {
      await localDataStore.operations.saveBookings(bookings);
      if (await isRemoteReady()) await mongoDataStore.operations.saveBookings(bookings);
    },
    getNotifications: () =>
      withFallback(
        () => mongoDataStore.operations.getNotifications(),
        () => localDataStore.operations.getNotifications()
      ),
    saveNotifications: async (items) => {
      await localDataStore.operations.saveNotifications(items);
      if (await isRemoteReady()) await mongoDataStore.operations.saveNotifications(items);
    },
    getStaff: () =>
      withFallback(() => mongoDataStore.operations.getStaff(), () => localDataStore.operations.getStaff()),
    saveStaff: async (staff) => {
      await localDataStore.operations.saveStaff(staff);
      if (await isRemoteReady()) await mongoDataStore.operations.saveStaff(staff);
    },
    getReadingList: () =>
      withFallback(
        () => mongoDataStore.operations.getReadingList(),
        () => localDataStore.operations.getReadingList()
      ),
    saveReadingList: async (items) => {
      await localDataStore.operations.saveReadingList(items);
      if (await isRemoteReady()) await mongoDataStore.operations.saveReadingList(items);
    },
    getResearchWorkspace: () =>
      withFallback(
        () => mongoDataStore.operations.getResearchWorkspace(),
        () => localDataStore.operations.getResearchWorkspace()
      ),
    saveResearchWorkspace: async (items) => {
      await localDataStore.operations.saveResearchWorkspace(items);
      if (await isRemoteReady()) await mongoDataStore.operations.saveResearchWorkspace(items);
    },
  },
  async resetAll() {
    await localDataStore.resetAll();
    if (await isRemoteReady()) await mongoDataStore.resetAll();
  },
};
