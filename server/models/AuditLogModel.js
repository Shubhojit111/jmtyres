/** Event-dependent audit document fields remain unchanged.
 * Audit entries expire after 180 days (TTL on createdAt). */
export const auditLogs = db => db.collection('audit_logs');
export const auditIndexes = [
  {key:{createdAt:-1}},
  {key:{createdAt:1},expireAfterSeconds:180*24*60*60},
];
