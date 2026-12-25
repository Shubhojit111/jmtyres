import { getDb } from '../../config/db.js';
import {
  OEM_BRANDS,
  getSettings,
  syncSettingsCol,
  syncAlertsCol,
  warrantyRunsCol,
  startBrandSyncInBackground,
  computeNextRunAt,
  scheduleIntervalMs,
  intervalToMs,
} from './syncService.js';

let timer = null;
let ticking = false;

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    const db = await getDb();
    const settings = await getSettings(db);
    const sched = settings.schedule;
    if (!sched?.enabled) return;

    const now = new Date();
    // Apply a small safety buffer (0.9x) so the configured IST window isn't skipped by a few minutes.
    const minGap = Math.max(60 * 60 * 1000, Math.round(scheduleIntervalMs(sched) * 0.9));
    const lastMs = sched.lastAutoRunAt ? new Date(sched.lastAutoRunAt).getTime() : 0;
    if (lastMs > 0 && now.getTime() - lastMs < minGap) return;

    // Check if the current IST minute matches the configured window (within 5 min grace).
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(now.getTime() + istOffsetMs);
    const targetMins = sched.hourIst * 60 + sched.minuteIst;
    const currentMins = nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
    const dayMatches =
      sched.frequency === 'daily' ||
      sched.frequency === 'custom' ||
      sched.frequency === 'quarterly' ||
      (sched.frequency === 'monthly' && nowIst.getUTCDate() === 1) ||
      ((sched.frequency === 'weekly' || sched.frequency === 'biweekly') && nowIst.getUTCDay() === sched.dayOfWeek);
    if (!dayMatches || currentMins < targetMins || currentMins > targetMins + 5) return;

    const disabled = new Set(settings.disabledBrands || []);
    const targets = OEM_BRANDS.filter((b) => !disabled.has(b));
    if (!targets.length) return;

    await syncSettingsCol(db).updateOne(
      { _id: 'default' },
      { $set: { 'schedule.lastAutoRunAt': now.toISOString(), updatedAt: now } },
      { upsert: true },
    );

    for (const brand of targets) {
      startBrandSyncInBackground(db, brand, targets.length);
    }

    if (sched.autoCheckWarranty) {
      const lastWMs = sched.lastAutoWarrantyAt ? new Date(sched.lastAutoWarrantyAt).getTime() : 0;
      const wGap = Math.max(24 * 60 * 60 * 1000, Math.round(intervalToMs(sched.warrantyEveryValue, sched.warrantyEveryUnit) * 0.9));
      if (now.getTime() - lastWMs >= wGap) {
        const [{ getRawContextKey, getRawGroqKey }, { checkAllWarrantyPolicies }] = await Promise.all([
          import('./syncService.js'),
          import('./warrantyChecker.js'),
        ]);
        const [contextApiKey, groqApiKey] = await Promise.all([getRawContextKey(db), getRawGroqKey(db)]);
        if (contextApiKey || groqApiKey) {
          await syncSettingsCol(db).updateOne(
            { _id: 'default' },
            { $set: { 'schedule.lastAutoWarrantyAt': now.toISOString() } },
          );
          const results = await checkAllWarrantyPolicies({
            brands: targets,
            urls: settings.warrantyPolicyUrls,
            policies: settings.warrantyPolicies,
            contextApiKey,
            groqApiKey,
            provider: settings.warrantyProvider,
          });
          const checkedAt = new Date();
          if (results.length) {
            await warrantyRunsCol(db).insertMany(
              results.map((r) => ({
                brand: r.brand,
                url: r.url || null,
                source: 'scheduled',
                providerUsed: r.providerUsed || null,
                changed: Boolean(r.changed),
                diffs: Array.isArray(r.diffs) ? r.diffs : [],
                evidence: r.evidence || '',
                evidenceVerified: Boolean(r.evidenceVerified),
                error: r.error || null,
                checkedAt,
              })),
            );
          }
          for (const r of results) {
            if (r.changed) {
              await syncAlertsCol(db).insertOne({
                brand: r.brand,
                alertType: 'warranty_change_detected',
                severity: 'warning',
                message: `Official warranty change detected: ${r.diffs.map((d) => `${d.label} ${d.from}y → ${d.to}y`).join(', ')}`,
                createdAt: new Date(),
                resolvedAt: null,
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('[oem-sync-scheduler] tick error:', err?.message || err);
  } finally {
    ticking = false;
  }
}

export function startOemSyncScheduler() {
  if (timer) return;
  timer = setInterval(() => {
    void tick();
  }, 60 * 1000);
  timer.unref?.();
}

export function stopOemSyncScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export { computeNextRunAt };
