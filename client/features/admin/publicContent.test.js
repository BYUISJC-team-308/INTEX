import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { editablePublicContent, publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { isPreviewLink, pageDraftIssue, publishPageDraft } from './contentPreviewStore.js';

const catalog = Object.values(publicContent).flatMap((page) => Object.values(page).flat());
const ids = new Set(catalog.map(({ id }) => id));

test('the editor has one catalog for all public routes and unique field IDs', () => {
  assert.deepEqual(
    Object.values(publicRoutes).map(({ path }) => path),
    ['/', '/about', '/our-work', '/businesses', '/university-projects', '/contact']
  );
  assert.equal(catalog.length, ids.size);
  for (const page of Object.keys(publicRoutes)) assert.ok(publicContent[page]);
  assert.ok(publicContent.work['business-profiles'].some(({ value }) => value === 'Our pilot businesses'));
});

test('business profiles accept zero employees and valid dates and keep the admin publication rule', () => {
  const employeeField = 'work.business.cafe.employees';
  const dateField = 'work.business.cafe.start';
  const draft = { [employeeField]: { value: '0' }, [dateField]: { value: '2026-12-01' } };
  const preview = { changes: {}, posts: [], pageDraft: draft };
  assert.equal(pageDraftIssue(draft), '');
  assert.equal(publishPageDraft(preview, 'editor'), null);
  assert.equal(publishPageDraft(preview, 'admin').changes[employeeField], '0');
  for (const value of ['-1', '2.5', '1e3']) assert.match(pageDraftIssue({ [employeeField]: { value } }), /employee count/);
  assert.match(pageDraftIssue({ [dateField]: { value: '2026-02-29' } }), /start date/);
});

test('public renderers use existing catalog fields, including the single mission statement', () => {
  const renderers = [
    'HomePage',
    'CombinedAboutPage',
    'BusinessesPage',
    'UniversityBoardPages',
    'ContactPage',
    'PublicLayout',
    'ImpactMap',
  ];
  for (const name of renderers) {
    const jsx = readFileSync(new URL('../public/' + name + '.jsx', import.meta.url), 'utf8');
    for (const [, id] of jsx.matchAll(/content\(['"]([^'"]+)['"]\)/g)) assert.ok(ids.has(id), name + ' is missing ' + id);
    if (['HomePage', 'CombinedAboutPage', 'PublicLayout'].includes(name)) assert.match(jsx, /shared\.identity\.mission/);
  }
});

test('every About title card field stays available in the page editor', () => {
  const rendered = readFileSync(new URL('../public/CombinedAboutPage.jsx', import.meta.url), 'utf8');
  const edited = new Set(Object.values(editablePublicContent.about).flat().map(({ id }) => id));
  for (const [, id] of rendered.matchAll(/content\(['"](about\.title-card\.[^'"]+)['"]\)/g)) {
    assert.ok(edited.has(id), `About title card field ${id} is missing from the editor`);
  }
});

test('editable buttons accept safe paths and HTTPS but not script or network-path URLs', () => {
  for (const url of ['/our-work#jobs', '#education', 'https://example.org/about']) assert.equal(isPreviewLink(url), true);
  for (const url of ['//example.org', '/\\example.org', 'javascript:alert(1)', 'data:text/html,example']) {
    assert.equal(isPreviewLink(url), false);
  }
  for (const field of catalog.filter(({ kind }) => kind === 'link')) assert.ok(isPreviewLink(field.value));
});
