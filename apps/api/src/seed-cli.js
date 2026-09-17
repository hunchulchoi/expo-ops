import { openDb } from './db.js';
import { seedSampleData } from './seed.js';

const DB_PATH = process.env.DB_PATH ?? new URL('../data/expo-ops.db', import.meta.url).pathname;
const db = openDb(DB_PATH);
const { event, badges, matches } = seedSampleData(db, { live: true });
console.log(`seeded event=${event.id} badges=${badges.length} matches=${matches.length} (live state 포함)`);
for (const b of badges) console.log(`  ${b.role.padEnd(11)} ${b.display_name.padEnd(12)} publicId=${b.public_id}`);
