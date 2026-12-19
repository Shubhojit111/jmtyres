/* One-time production catalogue loader: upserts tools/zetta-products.json
 * (81 Zetta Alloys products with isDemo:false) into MongoDB. Not part of
 * routine seeding — run deliberately only when loading the live catalogue. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jmtyres';
const jsonPath = path.join(__dirname, 'zetta-products.json');

const items = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

async function main() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db();
  const col = db.collection('products');
  const now = new Date();

  console.log(`Connected to MongoDB. Ingesting ${items.length} products...`);
  let upserted = 0;

  for (const item of items) {
    const doc = {
      ...item,
      createdAt: now,
      updatedAt: now,
    };
    await col.updateOne(
      { sku: item.sku },
      { $set: doc },
      { upsert: true }
    );
    upserted++;
  }

  const count = await col.countDocuments({ brand: 'Zetta Alloys' });
  console.log(`Success! Upserted ${upserted} items. Total Zetta Alloys products in DB: ${count}`);
  await client.close();
}

main().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
