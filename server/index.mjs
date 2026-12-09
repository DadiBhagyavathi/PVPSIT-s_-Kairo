import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectToMongo, ensurePortalSnapshot, resetAllCollections, syncPvpsitIntoMongo } from './db.mjs';

const ALLOWED_COLLECTIONS = new Set([
  'books',
  'copies',
  'loans',
  'documents',
  'digital_resources',
  'study_spaces',
  'bookings',
  'print_pricing',
  'print_jobs',
  'notifications',
  'staff',
  'reading_list',
]);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    const db = await connectToMongo();
    await db.command({ ping: 1 });
    res.json({
      ok: true,
      backend: 'mongodb-atlas',
      database: db.databaseName,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'MongoDB connection failed',
    });
  }
});

app.get('/api/portal/pvpsit', async (_req, res) => {
  try {
    const db = await connectToMongo();
    const snapshot = await ensurePortalSnapshot(db);
    if (!snapshot) {
      return res.status(502).json({ error: 'Unable to fetch PVPSIT portal snapshot.' });
    }
    return res.json(snapshot);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load PVPSIT portal data',
    });
  }
});

app.post('/api/portal/pvpsit/sync', async (_req, res) => {
  try {
    const db = await connectToMongo();
    const snapshot = await syncPvpsitIntoMongo(db);
    return res.json(snapshot);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to sync PVPSIT portal',
    });
  }
});

app.get('/api/:collection', async (req, res) => {
  const { collection } = req.params;
  if (!ALLOWED_COLLECTIONS.has(collection)) {
    return res.status(404).json({ error: `Unknown collection: ${collection}` });
  }
  try {
    const db = await connectToMongo();
    const docs = await db.collection(collection).find({}, { projection: { _id: 0 } }).toArray();
    return res.json(docs);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to read collection',
    });
  }
});

app.put('/api/:collection', async (req, res) => {
  const { collection } = req.params;
  if (!ALLOWED_COLLECTIONS.has(collection)) {
    return res.status(404).json({ error: `Unknown collection: ${collection}` });
  }
  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Expected JSON array payload.' });
  }

  try {
    const db = await connectToMongo();
    const col = db.collection(collection);
    await col.deleteMany({});
    if (req.body.length > 0) {
      const sanitized = req.body.map(({ _id, ...rest }) => rest);
      await col.insertMany(sanitized);
    }
    return res.json({ ok: true, count: req.body.length });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to save collection',
    });
  }
});

app.post('/api/reset', async (_req, res) => {
  try {
    await resetAllCollections();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to reset collections',
    });
  }
});

const PORT = Number(process.env.PORT || 4000);

connectToMongo()
  .then((db) => {
    console.log(`Connected to MongoDB Atlas database "${db.databaseName}"`);
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`Kairo API listening on http://127.0.0.1:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });
