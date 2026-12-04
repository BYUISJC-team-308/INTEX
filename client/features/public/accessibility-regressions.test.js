import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

test('public accessibility fixes remain wired to their live components', () => {
  const about = source('./CombinedAboutPage.jsx');
  const app = source('./PublicApp.jsx');
  const updates = source('./UpdatesPages.jsx');
  const map = source('./ImpactMap.jsx');
  const university = source('./UniversityBoardPages.jsx');
  const css = source('./public.css');

  assert.match(about, /href=\{content\('about\.closing-callout\.4'\)\}/);
  assert.doesNotMatch(about, /href=<PageCopy/);
  assert.match(app, /routeFocusPending\.current = true/);
  assert.match(app, /document\.getElementById\('main-content'\)/);
  assert.match(updates, /titleAs: Title = 'h3'/);
  assert.match(updates, /titleAs="h2"/);
  assert.match(map, /className="impact-map-filters" role="group"/);
  assert.match(university, /<section className="src-detail-section" aria-labelledby="open-problems-heading">/);
  assert.match(css, /\.src-cta-band \.src-eyebrow \{\s*color: var\(--color-bg\);/);
});

test('the staff account control is a keyboard-safe disclosure, not a partial ARIA menu', () => {
  const staff = source('../admin/StaffSignIn.jsx');

  assert.match(staff, /event\.key !== 'Escape'/);
  assert.match(staff, /menuTriggerRef\.current\?\.focus\(\)/);
  assert.match(staff, /aria-controls="staff-account-popover"/);
  assert.doesNotMatch(staff, /role="menu(?:item)?"/);
});

test('signed-out staff can email Lot to request an admin invitation', () => {
  const staff = source('../admin/StaffSignIn.jsx');

  assert.match(staff, /const accessRequestEmail = 'lotstarr@gmail\.com'/);
  assert.match(staff, /mailto:\$\{accessRequestEmail\}/);
  assert.match(staff, /Lot will review your request before granting access to the admin site\./);
});
