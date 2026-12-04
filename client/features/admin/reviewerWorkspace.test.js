import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('reviewer login exposes every staff section while keeping protected data in preview components', () => {
  const app = fs.readFileSync(new URL('./AdminApp.jsx', import.meta.url), 'utf8');
  const login = fs.readFileSync(new URL('./ReviewerSignIn.jsx', import.meta.url), 'utf8');
  const website = fs.readFileSync(new URL('./WebsiteContent.jsx', import.meta.url), 'utf8');
  for (const section of ['overview', 'field-reports', 'website-content', 'crm', 'staff']) {
    assert.match(app, new RegExp(`\\['${section}'`));
  }
  assert.doesNotMatch(app, /\['university',/);
  assert.match(app, /universityPreview=\{preview\}/);
  assert.match(website, /universityPreview \? <UniversityPreview \/>/);
  assert.match(app, /preview \? <StaffAccountsPreview \/>/);
  assert.match(login, /<AdminApp role="admin"/);
  assert.match(login, /Website edits stay in this browser/);
  assert.match(website, /if \(allowLocalPagePreview\) \{[\s\S]*setSharedPosts\(null\)/);
  assert.match(website, /if \(allowLocalPagePreview\) \{[\s\S]*setLocalPagePreview\(true\)/);
});
