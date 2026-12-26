import nodemailer from 'nodemailer';
import { env } from './env.js';

/** Real SMTP delivery needs a host, sender, username and password. */
export const emailConfigured = () => Boolean(
  env.smtp.host && env.smtp.from && env.smtp.user && env.smtp.pass
  && Number.isInteger(env.smtp.port) && env.smtp.port > 0 && env.smtp.port <= 65535,
);
export const notificationMode = () => ({
  email: emailConfigured() ? 'configured' : 'demo_log_only',
  whatsApp: 'redirect_only',
});

let transport;
export function mailTransport() {
  if (!transport) {
    // Pooled transport with short timeouts: a slow or misconfigured SMTP host
    // must never hang an order request or hold a socket open indefinitely.
    transport = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure || env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
      connectionTimeout: 12_000,
      greetingTimeout: 12_000,
      socketTimeout: 25_000,
      tls: { minVersion: 'TLSv1.2' },
    });
  }
  return transport;
}
