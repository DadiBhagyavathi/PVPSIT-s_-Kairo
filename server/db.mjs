import { MongoClient } from 'mongodb';
import { fetchPvpsitPortalData } from './pvpsitPortal.mjs';
import { buildSeedCollections } from './seed.mjs';

let client = null;
let db = null;

export async function connectToMongo() {
  if (db) return db;
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'kairo';

  if (!uri) {
    throw new Error('MONGODB_URI is missing in environment variables.');
  }

  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  await client.connect();
  db = client.db(dbName);
  await db.command({ ping: 1 });
  await seedIfEmpty(db);
  await ensurePortalSnapshot(db);
  return db;
}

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
  const snapshot = await fetchPvpsitPortalData();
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
            type: offDoc.category,
            department: 'Central Library (PVPSIT)',
            courseCode: 'LIB-PVPSIT',
            semester: 'Official Portal',
            author: 'PVPSIT Central Library',
            year: 2026,
            fileUrl: offDoc.url,
            pages: 12,
            sizeLabel: 'Official PDF',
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
  try {
    return await syncPvpsitIntoMongo(database);
  } catch (err) {
    console.warn('Initial PVPSIT portal fetch skipped:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function resetAllCollections() {
  const database = await connectToMongo();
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
    db = null;
  }
}
