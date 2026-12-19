/** Persist attempts before delivery; status demo_log_only is not a sent message.
 * Logs are retained for 30 days (TTL on createdAt) to limit PII/secret exposure. */
export const notificationLogs = db => db.collection('notification_logs');
export const notificationIndexes = [
  {key:{key:1},unique:true},
  {key:{createdAt:-1}},
  {key:{createdAt:1},expireAfterSeconds:30*24*60*60},
];
