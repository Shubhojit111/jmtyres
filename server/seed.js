import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { getDb } from './config/db.js';
import { users } from './models/UserModel.js';

/** One-time bootstrap: creates the first admin account from .env values. */
async function seedAdmin() {
  const db = await getDb();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'J.M. Tyres Owner').trim();
  const phone = (process.env.ADMIN_PHONE || '918336819093').trim();

  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12-72 UTF-8 bytes) in server/.env');
    process.exit(1);
  }

  const existing = await users(db).findOne({ email });
  if (existing) {
    console.log(`Admin ${email} already exists; no changes made.`);
    process.exit(0);
  }

  await users(db).insertOne({
    name,
    email,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    role: 'admin',
    accountStatus: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log(`Admin ${email} created successfully.`);
  process.exit(0);
}

seedAdmin().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
