import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { APPROVED_BANNER_OPTIONS } from '../../../server/lib/website-fields.js';
import { findForbiddenOrgAbbreviations, ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';
import { editablePublicContent, homeIntroBody, homeIntroBodyId, publicContent } from '../public/publicContent.js';
import { publicRoutes } from '../public/publicRoutes.js';
import { isPreviewLink, pageDraftIssue, publishPageDraft } from './contentPreviewStore.js';
import { canEditWebsite, canPublishWebsite } from './sampleWebsite.js';

const catalog = Object.values(publicContent).flatMap((page) => Object.values(page).flat());
const ids = new Set(catalog.map(({ id }) => id));

const PUBLIC_RENDERERS = [
  'HomePage',
  'CombinedAboutPage',
  'BusinessesPage',
  'UniversityBoardPages',
  'UpdatesPages',
  'ContactPage',
  'AccountabilityPage',
  'PrivacyPage',
  'CreditsPage',
  'PublicLayout',
  'ImpactMap',
];

test('the editor has one catalog for all public routes and unique field IDs', () => {
  assert.deepEqual(
    Object.values(publicRoutes).map(({ path }) => path),
    ['/', '/about', '/our-work', '/businesses', '/university-projects', '/updates', '/contact', '/accountability', '/privacy', '/credits']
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
  assert.equal(publishPageDraft(preview, 'viewer'), null);
  assert.equal(canEditWebsite('viewer'), false);
  assert.equal(canPublishWebsite('viewer'), false);
  assert.equal(publishPageDraft(preview, 'admin').changes[employeeField], '0');
  for (const value of ['-1', '2.5', '1e3']) assert.match(pageDraftIssue({ [employeeField]: { value } }), /employee count/);
  assert.match(pageDraftIssue({ [dateField]: { value: '2026-02-29' } }), /start date/);
});

test('empty optional fields validate cleanly so staff can clear and hide elements', () => {
  const emptyOptionalDraft = {
    'home.map.base-summary': { value: '' },
    'university.university-intro.funding-range': { value: '' },
    'university.university-intro.deadline': { value: '' },
    'privacy.policy.contact-email': { value: '' },
    'about.founders.8': { value: '' },
    'work.education.19': { value: '' },
  };
  assert.equal(pageDraftIssue(emptyOptionalDraft), '');
  const published = publishPageDraft({ changes: {}, posts: [], pageDraft: emptyOptionalDraft }, 'admin');
  assert.equal(published.changes['home.map.base-summary'], '');
  assert.equal(published.history.length, 1);
});

test('public renderers use existing catalog fields, including the single mission statement', () => {
  for (const name of PUBLIC_RENDERERS) {
    const jsx = readFileSync(new URL('../public/' + name + '.jsx', import.meta.url), 'utf8');
    for (const [, id] of jsx.matchAll(/content\(['"]([^'"]+)['"]\)/g)) assert.ok(ids.has(id), name + ' is missing ' + id);
    for (const [, id] of jsx.matchAll(/(?:fieldId|data-preview-field)="([^"]+)"/g)) assert.ok(ids.has(id), name + ' is missing ' + id);
    if (['CombinedAboutPage', 'PublicLayout'].includes(name)) assert.match(jsx, /shared\.identity\.mission/);
  }
});

test('the Home introduction combines previous copy and saves as one formatted field', () => {
  const fields = editablePublicContent.home['home-intro'];
  assert.deepEqual(fields.filter(({ id }) => !id.startsWith('home.home-intro.photo')).map(({ id }) => id),
    ['home.home-intro.2', homeIntroBodyId]);
  assert.equal(fields.find(({ id }) => id === 'home.home-intro.photo-upload')?.kind, 'photo');
  const legacy = homeIntroBody({ 'home.home-intro.3': 'Earlier first paragraph.', 'home.home-intro.7': 'Earlier emphasis.' });
  assert.match(legacy, /^Earlier first paragraph\.\n\n/);
  assert.match(legacy, /\*\*Earlier emphasis\.\*\*/);
  const body = '**Our work**\n\n- Education\n- Clean water';
  const draft = { [homeIntroBodyId]: { value: body } };
  const publication = publishPageDraft({ changes: {}, posts: [], pageDraft: draft }, 'admin');
  assert.equal(homeIntroBody(publication.changes), body);
  assert.ok(pageDraftIssue({ [homeIntroBodyId]: { value: '' } }));
});

test('every About title card field stays available in the page editor', () => {
  const rendered = readFileSync(new URL('../public/CombinedAboutPage.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(rendered, /=\s*<PageCopy/, 'PageCopy elements cannot be used as href or alt attribute values');
  const edited = new Set(Object.values(editablePublicContent.about).flat().map(({ id }) => id));
  for (const [, id] of rendered.matchAll(/content\(['"](about\.title-card\.[^'"]+)['"]\)/g)) {
    assert.ok(edited.has(id), `About title card field ${id} is missing from the editor`);
  }
});

test('no bracketed all-caps placeholder or coming-soon apology appears in public content or public pages', () => {
  const bracketToken = /\[[A-Z][A-Z0-9_]{3,}\]/;
  const comingSoon = /coming soon|figures will appear here|will appear when approved records are available/i;

  for (const field of catalog) {
    assert.doesNotMatch(field.value, bracketToken, `Catalog field ${field.id} contains a bracketed placeholder`);
    assert.doesNotMatch(field.value, comingSoon, `Catalog field ${field.id} contains a coming-soon/apology string`);
  }

  for (const name of PUBLIC_RENDERERS) {
    const jsx = readFileSync(new URL('../public/' + name + '.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(jsx, bracketToken, `${name}.jsx contains a bracketed placeholder`);
    assert.doesNotMatch(jsx, comingSoon, `${name}.jsx contains a coming-soon/apology string`);
  }

  const businesses = readFileSync(new URL('../public/BusinessesPage.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(businesses, /PhotoPlaceholder/, 'Business profiles must hide missing photos instead of showing placeholders');
});

test('Home intro copy stays aligned with the client presentation', () => {
  const byId = new Map(catalog.map((f) => [f.id, f.value]));
  assert.equal(
    byId.get('shared.identity.mission'),
    'Uplift families in the Solomon Islands by bridging the gap between need and opportunity, with dignity, faith and self-reliance.'
  );
  assert.equal(
    byId.get('home.home-intro.3'),
    "Solomon Rise & Care began in Honiara in 2025, serving members of The Church of Jesus Christ of Latter-day Saints and others in the community as local Church leaders direct. We're a young organization, and we're grateful for every family who has welcomed us in and taught us lessons along the way."
  );
  assert.equal(
    byId.get('home.home-intro.4'),
    "The families here in the Solomon Islands work hard. Still, school fees can be more than a family can manage, many homes don't have clean water, and there aren't enough jobs for all the young people who need one."
  );
  assert.equal(
    byId.get('home.home-intro.5'),
    'After working with more than 600 families through small business microloans, we learned what truly sets people up to succeed: the steady experience of a job comes before running a business of your own. That insight shaped our model today—'
  );
  assert.equal(byId.get('home.home-intro.7'), 'a job first, then a business.');
  assert.equal(
    byId.get('home.home-intro.6'),
    ' Alongside education, clean water, and shelter, we’re building a stronger foundation for a place and people we love.'
  );
});

test('public footer links to admin sign in, omits other staff links, and robots.txt omits /admin and /field', () => {
  const layout = readFileSync(new URL('../public/PublicLayout.jsx', import.meta.url), 'utf8');
  assert.match(layout, /fieldId="shared\.footer\.staff-heading"/);
  assert.equal(editablePublicContent.shared.footer.find(({ id }) => id === 'shared.footer.staff-heading').value, 'Part of our team?');
  assert.match(layout, /className="src-footer__staff-link" href="\/admin"/);
  assert.match(layout, /fieldId="shared\.footer\.staff-button"/);
  assert.equal(editablePublicContent.shared.footer.find(({ id }) => id === 'shared.footer.staff-button').value, 'Go to admin sign in');
  assert.doesNotMatch(layout, /href="\/field"/);
  const footerBlock = layout.slice(layout.indexOf('FOOTER_EXPLORE_ITEMS'), layout.indexOf('];', layout.indexOf('FOOTER_EXPLORE_ITEMS')));
  assert.doesNotMatch(footerBlock, /\/businesses/);
  assert.doesNotMatch(footerBlock, /\/university-projects/);

  const robots = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8');
  assert.doesNotMatch(robots, /\/admin/i);
  assert.doesNotMatch(robots, /\/field/i);
});

test('N1: user-visible strings across public, admin, and field app use ORG_SHORT_NAME with zero deprecated variants', () => {
  assert.equal(ORG_SHORT_NAME, 'SR&C');
  for (const field of catalog) {
    assert.deepEqual(
      findForbiddenOrgAbbreviations(field.value),
      [],
      `Catalog field ${field.id} still contains a deprecated abbreviation: ${field.value}`
    );
  }
  const filesToCheck = [
    '../public/HomePage.jsx',
    '../public/CombinedAboutPage.jsx',
    '../public/BusinessesPage.jsx',
    '../public/UniversityBoardPages.jsx',
    '../public/UpdatesPages.jsx',
    '../public/ContactPage.jsx',
    '../public/ImpactMap.jsx',
    '../public/imageCredits.js',
    './AdminApp.jsx',
    './StaffSignIn.jsx',
    '../../field/index.html',
    '../../../field-app-expo/app.json',
    '../../../field-app-expo/src/app/_layout.tsx',
  ];
  for (const rel of filesToCheck) {
    const source = readFileSync(new URL(rel, import.meta.url), 'utf8');
    // Strip comments so only user-visible code/JSON strings are checked
    const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    assert.deepEqual(
      findForbiddenOrgAbbreviations(withoutComments),
      [],
      `${rel} still contains a deprecated organization abbreviation`
    );
  }
});

test('approved banner selector excludes photos of children, and public headlines are parallel and accurate', () => {
  const bannerPaths = APPROVED_BANNER_OPTIONS.map((item) => item.value);
  for (const excluded of ['/assets/about/founders.webp', '/assets/about/education.webp', 'children-community']) {
    assert.ok(!bannerPaths.some((value) => value.includes(excluded)), `Excluded child photo ${excluded} must not appear in banner selector`);
  }

  const byId = new Map(catalog.map((f) => [f.id, f.value]));
  assert.equal(byId.get('home.home-hero.2'), 'Rising together in the Solomon Islands.');
  assert.doesNotMatch(byId.get('home.closing-callout.2'), /\bour schools\b/i);
  assert.doesNotMatch(byId.get('about.meta.description'), /\bin schools\b/i);
  assert.match(byId.get('accountability.money.body'), /Orchard Charities/);
  assert.equal(byId.get('accountability.docs.1-title'), 'SR&C Company Profile');
  assert.equal(byId.get('accountability.docs.1-url'), '/assets/srca-company-profile-2026.pdf');
  assert.ok(existsSync(new URL('../../public/assets/srca-company-profile-2026.pdf', import.meta.url)));
  assert.match(byId.get('accountability.availability.body'), /do not include an annual report/);

  const homeJsx = readFileSync(new URL('../public/HomePage.jsx', import.meta.url), 'utf8');
  const waterIdx = homeJsx.indexOf("type: 'water'");
  const educationIdx = homeJsx.indexOf("type: 'education'");
  const jobsIdx = homeJsx.indexOf("type: 'jobs'");
  assert.ok(waterIdx > 0 && waterIdx < educationIdx && educationIdx < jobsIdx, 'Home pillars should follow incremental order: water -> education -> jobs');
});

test('editable buttons accept safe paths and HTTPS but not script or network-path URLs', () => {
  for (const url of ['/our-work#jobs', '#education', 'https://example.org/about']) assert.equal(isPreviewLink(url), true);
  for (const url of ['//example.org', '/\\example.org', 'javascript:alert(1)', 'data:text/html,example']) {
    assert.equal(isPreviewLink(url), false);
  }
  for (const field of catalog.filter(({ kind }) => kind === 'link')) assert.ok(isPreviewLink(field.value));
});
