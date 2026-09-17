import { createApp } from './app.js';
import { openDb } from './db.js';
import { seedSampleData } from './seed.js';

const DB_PATH = process.env.DB_PATH ?? new URL('../data/expo-ops.db', import.meta.url).pathname;
const PORT = process.env.PORT ?? 3101;

const db = openDb(DB_PATH);
if (!db.prepare('SELECT 1 FROM events LIMIT 1').get()) {
  seedSampleData(db, { live: true });
  console.log('seeded sample data (live state)');
}

createApp(db).listen(PORT, () => console.log(`api on http://localhost:${PORT}`));
