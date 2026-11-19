import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use(express.static(path.join(root, 'client/dist')));
app.get('/{*path}', (_req, res) => res.sendFile(path.join(root, 'client/dist/index.html')));
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));
