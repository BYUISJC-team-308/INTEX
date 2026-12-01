import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let pool;

export function database() {
  if (!pool) {
    const secret = process.env.DB_SECRET ? JSON.parse(process.env.DB_SECRET) : null;
    pool = new pg.Pool(secret ? {
      host: process.env.DB_HOST,
      port: 5432,
      database: 'intex',
      user: secret.username,
      password: secret.password,
      ssl: {
        ca: fs.readFileSync(path.join(root, 'certs/us-west-2-bundle.pem'), 'utf8'),
        rejectUnauthorized: true,
      },
      connectionTimeoutMillis: 5000,
    } : { connectionString: process.env.DATABASE_URL });
  }
  return pool;
}
