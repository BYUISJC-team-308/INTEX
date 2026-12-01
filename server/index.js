import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { database } from './lib/database.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { fieldRouter } from './routes/field.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/db-health', async (_req, res) => {
    try {
      await database().query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (error) {
      console.error('Database health check failed:', error.message);
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.use('/api/public', publicRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/field', fieldRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));
  app.use(express.static(path.join(root, 'client/dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(root, 'client/dist/index.html')));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log('Listening on ' + port));
}
