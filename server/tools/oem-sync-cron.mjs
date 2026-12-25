#!/usr/bin/env node
/**
 * Standalone OEM catalogue sync cron for Node 20+/24+ (cPanel cron, VPS, or
 * GitHub Actions). Syncs directly into MongoDB using the exact same engine as
 * the Admin UI's "Sync Now" buttons.
 *
 * Usage:
 *   node server/tools/oem-sync-cron.mjs                 # all 10 OEM brands
 *   node server/tools/oem-sync-cron.mjs --brand=CEAT    # single brand
 */
import 'dotenv/config';
import { getDb, closeDb } from '../config/db.js';
import { OEM_BRANDS, syncBrand } from '../services/oemSync/syncService.js';

const brandArg = (process.argv.find((a) => a.startsWith('--brand=')) || '').split('=')[1];
const targets = brandArg ? [brandArg] : OEM_BRANDS;

async function main() {
  const db = await getDb();
  let failed = 0;
  for (const brand of targets) {
    process.stdout.write(`[oem-sync] ${brand}... `);
    const out = await syncBrand(db, brand);
    console.log(
      `${out.status} items=${out.items} upserted=${out.upserted} deleted=${out.deleted} reqs=${out.requests} fails=${out.failures}${out.error ? ` note="${out.error}"` : ''}`,
    );
    if (out.status === 'error') failed += 1;
  }
  await closeDb?.();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
