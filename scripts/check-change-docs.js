import { execFileSync } from 'node:child_process';

const base = process.env.BASE_SHA;
if (!base) {
  console.log('No PR base SHA; architecture note check is skipped.');
  process.exit(0);
}
const changed = execFileSync('git', ['diff', '--name-only', base, 'HEAD'], { encoding: 'utf8' })
  .trim().split('\n').filter(Boolean);
const influential = changed.filter((file) =>
  file === 'client/App.jsx'
  || file === 'client/vite.config.js'
  || file === 'server/index.js'
  || file === 'server/lib/database.js'
  || file === 'package.json'
  || file.startsWith('server/routes/')
  || file.startsWith('db/migrations/')
  || file.startsWith('.github/workflows/'));
if (influential.length === 0) {
  console.log('No architecture or deployment changes found.');
  process.exit(0);
}
const required = ['DECISIONS.md', 'STATUS.md'];
const missing = required.filter((file) => !changed.includes(file));
if (missing.length) {
  console.error('Architecture or deployment changed in: ' + influential.join(', '));
  console.error('Update these team notes in the same PR: ' + missing.join(', '));
  process.exitCode = 1;
} else {
  console.log('Architecture decision and status notes are included.');
}
