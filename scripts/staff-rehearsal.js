import { randomBytes } from 'node:crypto';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createApp } from '../server/index.js';
import { authenticatorSecret, createStaffRehearsal } from '../server/lib/staff-rehearsal.js';
import { createPostgresInquiryRateLimiter } from '../server/lib/inquiry-rate-limit.js';

const database = new URL(process.env.INTEX_REHEARSAL_DATABASE_URL ?? 'postgresql://localhost/invalid');
const port = Number(process.env.INTEX_REHEARSAL_PORT ?? 4189);
if (process.env.NODE_ENV === 'production' || database.protocol !== 'postgresql:'
  || database.hostname !== '127.0.0.1' || database.pathname !== '/intex_staff_rehearsal'
  || database.search || database.hash || !Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('Use a disposable loopback PostgreSQL database named intex_staff_rehearsal and a local preview port.');
}

const origin = 'http://127.0.0.1:' + port;
const pool = new pg.Pool({ connectionString: database.href });
const { rows: fixtures } = await pool.query(`
  SELECT staff_email AS email, auth_subject AS "staffId", staff_role AS role FROM staff_user
  WHERE (staff_email, auth_subject, staff_role) IN (
    ('staff@example.test', 'rehearsal-staff', 'editor'),
    ('admin@example.test', 'rehearsal-admin', 'admin')
  ) ORDER BY staff_role DESC
`);
if (fixtures.length !== 2) throw new Error('Install the two rehearsal staff fixtures before starting.');
const fixedCode = process.env.INTEX_REHEARSAL_CODE;
const fixedPassword = process.env.INTEX_REHEARSAL_PASSWORD;
if (fixedPassword !== undefined && (!fixedCode || !fixedPassword || fixedPassword.length > 256)) {
  throw new Error('A shared rehearsal password requires fixed-code mode and a nonempty password of up to 256 characters.');
}
const accounts = fixtures.map((fixture) => ({
  ...fixture, password: fixedPassword ?? randomBytes(21).toString('base64url'), secret: randomBytes(20),
}));
const { router, verifyStaff } = await createStaffRehearsal({ origin, accounts, fixedCode });
const app = createApp({
  staffRehearsal: router,
  healthPool: pool,
  fieldReview: { pool, verifyStaff },
  crm: { pool, verifyStaff, intakeEnabled: true,
    rateLimiter: createPostgresInquiryRateLimiter(pool, { secret: randomBytes(32) }) },
  university: { pool, verifyStaff, intakeEnabled: true },
});
const server = createServer((req, res) => {
  if (req.headers.host !== '127.0.0.1:' + port || req.headers.forwarded || req.headers['x-forwarded-host']) {
    res.writeHead(403).end();
    return;
  }
  app(req, res);
});
const accessDir = await mkdtemp(join(tmpdir(), 'intex-rehearsal-access-'));
const accessFile = join(accessDir, 'Staff rehearsal sign-in.txt');
const instructions = [
  'Local INTEX rehearsal • Fictional accounts',
  origin + '/admin',
  '',
  fixedCode ? 'Fixed verification code for both rehearsal accounts: ' + fixedCode
    : 'Set up a time-based entry for each account in your authenticator app using the corresponding key below.',
  'Choose an account on the sign-in page, enter its password, then enter its six-digit code.',
  'Use Switch account to sign out and verify the other account.',
  'These credentials are for this local server run. Keep this file private.',
  '',
];
for (const { email, password, secret } of accounts) {
  instructions.push(email, 'Password: ' + password);
  if (!fixedCode) instructions.push('Authenticator setup key: ' + authenticatorSecret(secret));
  instructions.push('');
}
await writeFile(accessFile, instructions.join('\r\n'), { flag: 'wx', mode: 0o600 });
server.listen(port, '127.0.0.1', () => {
  console.log('Staff rehearsal: ' + origin + '/admin');
  console.log('Private local sign-in instructions: ' + accessFile);
});
