/* Clears ephemeral rate-limit counters (dev/test helper). Usage: node tools/reset-rate-limits.cjs */
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
const { MongoClient } = require('mongodb');
(async () => {
  const client = new MongoClient(process.env.MONGO_URI || process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 });
  await client.connect();
  const db = client.db(process.env.MONGO_DB || process.env.MONGODB_DB);
  const result = await db.collection('rate_limits').deleteMany({});
  console.log(`cleared ${result.deletedCount} rate-limit counters`);
  await client.close();
})().catch(error => { console.error(error.message); process.exit(1); });
