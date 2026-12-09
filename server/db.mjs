import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { BASELINE_PVPSIT_PORTAL_DATA, fetchPvpsitPortalData } from './pvpsitPortal.mjs';
import { buildSeedCollections } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_DIR = path.resolve(__dirname, 'data');
const LOCAL_DB_FILE = path.join(LOCAL_DB_DIR, 'kairo-db.json');

let client = null;
let db = null;
let backendType = 'local-json-db';

function matchesFilter(doc, filter = {}) {
  for (const [k, v] of Object.entries(filter)) {
    if (doc[k] !== v) return false;
  }
  return true;
}

class LocalJsonCollection {
  constructor(store, name) {
    this.store = store;
    this.name = name;
  }

  _rows() {
    if (!Array.isArray(this.store.data[this.name])) {
      this.store.data[this.name] = [];
    }
    return this.store.data[this.name];
  }

  async countDocuments(filter = {}) {
    return this._rows().filter((d) => matchesFilter(d, filter)).length;
  }

  find(filter = {}) {
    const matched = this._rows()
      .filter((d) => matchesFilter(d, filter))
      .map((d) => structuredClone(d));
    return {
      toArray: async () => matched,
    };
  }

  async findOne(filter = {}) {
    const found = this._rows().find((d) => matchesFilter(d, filter));
    return found ? structuredClone(found) : null;
  }

  async insertOne(doc) {
    this._rows().push(structuredClone(doc));
    this.store.persist();
    return { acknowledged: true };
  }

  async insertMany(docs) {
    for (const doc of docs) {
      this._rows().push(structuredClone(doc));
    }
    this.store.persist();
    return { acknowledged: true, insertedCount: docs.length };
  }

  async updateOne(filter, update, options = {}) {
    const rows = this._rows();
    const idx = rows.findIndex((d) => matchesFilter(d, filter));
    const setData = update?.$set ?? update;
    if (idx >= 0) {
      rows[idx] = { ...rows[idx], ...structuredClone(setData) };
      this.store.persist();
      return { matchedCount: 1, modifiedCount: 1 };
    }
    if (options.upsert) {
      rows.push({ ...structuredClone(filter), ...structuredClone(setData) });
      this.store.persist();
      return { matchedCount: 0, upsertedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0 };
  }

  async deleteMany(filter = {}) {
    if (Object.keys(filter).length === 0) {
      const count = this._rows().length;
      this.store.data[this.name] = [];
      this.store.persist();
      return { deletedCount: count };
    }
    const before = this._rows().length;
    this.store.data[this.name] = this._rows().filter((d) => !matchesFilter(d, filter));
    this.store.persist();
    return { deletedCount: before - this.store.data[this.name].length };
  }
}

class LocalJsonDatabase {
  constructor(filePath) {
    this.filePath = filePath;
    this.databaseName = 'kairo-local-json';
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (err) {
      console.warn('Could not read local DB file, re-initializing:', err instanceof Error ? err.message : err);
    }
    return {};
  }

  persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  collection(name) {
    return new LocalJsonCollection(this, name);
  }

  async command() {
    return { ok: 1 };
  }
}

function isRealMongoUri(uri) {
  return Boolean(uri && !uri.includes('<username>') && !uri.includes('<password>') && !uri.includes('<cluster>'));
}

export function getBackendType() {
  return backendType;
}

export async function connectToDatabase() {
  if (db) return db;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'kairo';

  if (isRealMongoUri(uri)) {
    try {
      client = new MongoClient(uri, { serverSelectionTimeoutMS: 6000 });
      await client.connect();
      db = client.db(dbName);
      await db.command({ ping: 1 });
      backendType = 'mongodb-atlas';
      await seedIfEmpty(db);
      await ensurePortalSnapshot(db);
      return db;
    } catch (err) {
      console.warn('MongoDB Atlas unavailable, falling back to local JSON DB:', err instanceof Error ? err.message : err);
      client = null;
      db = null;
    }
  }

  const dbFile = process.env.KAIRO_DB_FILE || LOCAL_DB_FILE;
  db = new LocalJsonDatabase(dbFile);
  backendType = 'local-json-db';
  await seedIfEmpty(db);
  await ensurePortalSnapshot(db);
  return db;
}

// Keep export alias for backwards compatibility
export const connectToMongo = connectToDatabase;

export async function seedIfEmpty(database) {
  const seed = buildSeedCollections();
  for (const [name, docs] of Object.entries(seed)) {
    const col = database.collection(name);
    const count = await col.countDocuments();
    if (count === 0 && docs.length > 0) {
      await col.insertMany(docs);
    }
  }
}

export async function syncPvpsitIntoMongo(database) {
  let snapshot;
  try {
    snapshot = await fetchPvpsitPortalData();
  } catch (err) {
    console.warn('Live PVPSIT portal fetch failed, using baseline cache:', err instanceof Error ? err.message : err);
    snapshot = { ...BASELINE_PVPSIT_PORTAL_DATA, syncedAt: new Date().toISOString() };
  }

  const snapCol = database.collection('portal_snapshots');
  await snapCol.deleteMany({ id: snapshot.id });
  await snapCol.insertOne({ ...snapshot });

  if (snapshot.staff.length > 0) {
    const staffCol = database.collection('staff');
    await staffCol.deleteMany({});
    await staffCol.insertMany(snapshot.staff);
  }

  if (snapshot.officialDocuments.length > 0) {
    const docsCol = database.collection('documents');
    for (const offDoc of snapshot.officialDocuments) {
      await docsCol.updateOne(
        { id: offDoc.id },
        {
          $set: {
            id: offDoc.id,
            title: offDoc.title,
            documentType: offDoc.category || 'official-form',
            department: 'Central Library (PVPSIT)',
            branch: 'All Branches',
            semester: 'All',
            subject: 'Official Portal',
            academicYear: '2026-27',
            fileName: offDoc.url.split('/').pop() || 'official.pdf',
            fileUrl: offDoc.url,
            uploadedBy: 'PVPSIT Central Library',
            uploadedAt: '2026-12-01',
            accessLevel: 'students',
            verified: true,
          },
        },
        { upsert: true }
      );
    }
  }

  return snapshot;
}

export async function ensurePortalSnapshot(database) {
  const snapCol = database.collection('portal_snapshots');
  const existing = await snapCol.findOne({ id: 'pvpsit-central-library' }, { projection: { _id: 0 } });
  if (existing) return existing;
  const baseline = { ...BASELINE_PVPSIT_PORTAL_DATA, syncedAt: new Date().toISOString() };
  await snapCol.insertOne({ ...baseline });
  return baseline;
}

export async function resetAllCollections() {
  const database = await connectToDatabase();
  const seed = buildSeedCollections();
  for (const [name, docs] of Object.entries(seed)) {
    const col = database.collection(name);
    await col.deleteMany({});
    if (docs.length > 0) {
      await col.insertMany(docs);
    }
  }
  await syncPvpsitIntoMongo(database).catch(() => {});
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = null;
  }
  db = null;
}
