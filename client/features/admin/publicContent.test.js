import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { publicContent } from '../public/publicContent.js';
import { publicRoutes, resolvePublicPath } from '../public/publicRoutes.js';
import { isPreviewLink } from './contentPreviewStore.js';

const catalog = Object.values(publicContent).flatMap((page) => Object.values(page).flat());
const ids = new Set(catalog.map(({ id }) => id));

test('the editor has one catalog for all public routes and unique field IDs', () => {
  assert.deepEqual(Object.values(publicRoutes).map(({ path }) => path), ['/', '/about', '/contact']);
  assert.deepEqual(resolvePublicPath('/our-work'), { path: '/about', redirected: true });
  assert.deepEqual(resolvePublicPath('/our-work.html'), { path: '/about', redirected: true });
  assert.equal(catalog.length, ids.size);
  for (const page of Object.keys(publicRoutes)) assert.ok(publicContent[page]);
});

test('public renderers use existing catalog fields, including the single mission statement', () => {
  const renderers = ['HomePage', 'AboutPage', 'OurWorkPage', 'ContactPage', 'PublicLayout', 'ImpactMap'];
  for (const name of renderers) {
    const jsx = readFileSync(new URL('../public/' + name + '.jsx', import.meta.url), 'utf8');
    for (const [, id] of jsx.matchAll(/content\("([^"]+)"\)/g)) assert.ok(ids.has(id), name + ' is missing ' + id);
    if (['HomePage', 'AboutPage', 'PublicLayout'].includes(name)) assert.match(jsx, /shared\.identity\.mission/);
  }
});

test('editable buttons accept safe paths and HTTPS but not script or network-path URLs', () => {
  for (const url of ['/our-work#jobs', '#education', 'https://example.org/about']) assert.equal(isPreviewLink(url), true);
  for (const url of ['//example.org', '/\\example.org', 'javascript:alert(1)', 'data:text/html,example']) {
    assert.equal(isPreviewLink(url), false);
  }
  for (const field of catalog.filter(({ kind }) => kind === 'link')) assert.ok(isPreviewLink(field.value));
});
