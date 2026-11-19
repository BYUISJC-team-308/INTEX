import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const app = express();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

let pool;
function database() {
  if (!pool) {
    const secret = process.env.DB_SECRET ? JSON.parse(process.env.DB_SECRET) : null;
    pool = new pg.Pool(secret ? {
      host: process.env.DB_HOST,
      port: 5432,
      database: 'intex',
      user: secret.username,
      password: secret.password,
      ssl: { ca: fs.readFileSync(path.join(root, 'certs/us-west-2-bundle.pem'), 'utf8'), rejectUnauthorized: true },
      connectionTimeoutMillis: 5000
    } : { connectionString: process.env.DATABASE_URL });
  }
  return pool;
}
app.get('/api/db-health', async (_req, res) => {
  try {
    await database().query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (error) {
    console.error('Database health check failed:', error.message);
    res.status(503).json({ status: 'unavailable' });
  }
});
app.use(express.static(path.join(root, 'client/dist')));
app.get('/{*path}', (_req, res) => res.sendFile(path.join(root, 'client/dist/index.html')));
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));
