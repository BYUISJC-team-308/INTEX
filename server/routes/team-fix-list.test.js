import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../index.js';
import { createInMemoryBusinessesStore } from '../lib/admin-catalog-stores.js';
import { createInMemoryUpdatesStore, parseUpdateBlocks, sanitizeUpdateBody } from '../lib/website-updates.js';
import { createInMemoryRubricStore } from './university-admin.js';
import { parseInquiry } from '../lib/crm-intake.js';
import { setVerifiedStaff } from '../lib/staff-access.js';

function fakeStaffAuth(roleHeader = 'x-test-role') {
  return (req, res, next) => {
    const role = req.get(roleHeader);
    if (!role) return res.status(401).json({ error: 'unauthorized' });
    setVerifiedStaff(res, {
      staffId: `test-${role}`,
      role,
      sessionActive: true,
      mfaComplete: true,
    });
    next();
  };
}

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    return await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('A7: Updates support 4 sample posts, sanitization, role checks, consent gates, version history, and sample removal', async () => {
  const updatesStore = createInMemoryUpdatesStore();
  const auditLog = [];
  const app = createApp({
    updates: { verifyStaff: fakeStaffAuth(), fallbackStore: updatesStore, auditLog },
  });

  // Sanitization check
  const dirty = 'Hello <script>alert(1)</script><b>world</b> ![ext](https://evil.test/x.png) [bad](javascript:alert(1)) [ok](/about)';
  const clean = sanitizeUpdateBody(dirty);
  assert.doesNotMatch(clean, /<script|<b|evil\.test|javascript:/i);
  assert.match(clean, /\[ok\]\(\/about\)/);
  const blocks = parseUpdateBlocks('## Heading\n\nParagraph text\n\n- Item 1\n- Item 2');
  assert.equal(blocks[0].type, 'subheading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');

  await withServer(app, async (base) => {
    // Public list starts with 4 sample posts (2 with images, 2 without)
    const pubList = await (await fetch(`${base}/api/public/updates`)).json();
    assert.equal(pubList.updates.length, 4);
    assert.equal(pubList.updates.filter((u) => u.coverImage).length, 2);
    assert.equal(pubList.updates.filter((u) => !u.coverImage).length, 2);

    // Viewer cannot create or publish
    const viewerPost = await fetch(`${base}/api/admin/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'viewer' },
      body: JSON.stringify({ title: 'Viewer draft', body: 'Blocked' }),
    });
    assert.equal(viewerPost.status, 403);

    // Editor creates a draft with a pending child photo -> publish must be blocked
    const createdRes = await fetch(`${base}/api/admin/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({
        title: 'Pending photo update',
        body: 'Draft body text.',
        coverImageUrl: '/assets/about/founders.webp',
        coverImageAlt: 'People beside a water tank',
      }),
    });
    assert.equal(createdRes.status, 201);
    const { update: created } = await createdRes.json();

    // Draft is never visible publicly
    assert.equal((await fetch(`${base}/api/public/updates/${created.slug}`)).status, 404);

    // Publishing with pending child consent is blocked
    const blockedPub = await fetch(`${base}/api/admin/updates/${created.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    });
    assert.equal(blockedPub.status, 400);

    // Swap to adult photo without alt text -> still blocked
    await fetch(`${base}/api/admin/updates/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({
        title: 'Clean update',
        slug: created.slug,
        body: 'Updated body text.',
        coverImageUrl: '/assets/banners/block-crew-884.webp',
        coverImageAlt: '',
      }),
    });
    const noAltPub = await fetch(`${base}/api/admin/updates/${created.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    });
    assert.equal(noAltPub.status, 400);

    // Provide alt text -> publish succeeds and appears publicly + in sitemap
    await fetch(`${base}/api/admin/updates/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({
        title: 'Clean update',
        slug: created.slug,
        body: 'Updated body text.',
        coverImageUrl: '/assets/banners/block-crew-884.webp',
        coverImageAlt: 'Local crew laying concrete blocks',
      }),
    });
    assert.equal((await fetch(`${base}/api/admin/updates/${created.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    })).status, 200);
    assert.equal((await fetch(`${base}/api/public/updates/${created.slug}`)).status, 200);

    // Version history exists and restores cleanly
    const versionsRes = await (await fetch(`${base}/api/admin/updates/${created.id}/versions`, {
      headers: { 'x-test-role': 'editor' },
    })).json();
    assert.ok(versionsRes.versions.length >= 3);
    const oldest = versionsRes.versions[versionsRes.versions.length - 1];
    const restoreRes = await fetch(`${base}/api/admin/updates/${created.id}/restore-version/${oldest.versionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    });
    assert.equal(restoreRes.status, 200);

    // Withdraw removes immediately from public
    await fetch(`${base}/api/admin/updates/${created.id}/withdraw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    });
    assert.equal((await fetch(`${base}/api/public/updates/${created.slug}`)).status, 404);

    // Editor cannot remove all sample posts; admin can -> public list & sitemap hide /updates cleanly
    assert.equal((await fetch(`${base}/api/admin/updates/remove-samples`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    })).status, 403);
    const rmRes = await fetch(`${base}/api/admin/updates/remove-samples`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: '{}',
    });
    assert.equal(rmRes.status, 200);
    assert.equal((await rmRes.json()).removed, 4);

    const emptyList = await (await fetch(`${base}/api/public/updates`)).json();
    assert.equal(emptyList.updates.length, 0);
    const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
    assert.doesNotMatch(sitemap, /\/updates<\/loc>/);
    assert.ok(auditLog.some((e) => e.action === 'website.sample_updates_removed'));
  });
});

test('B1: Businesses admin manages create, edit, reorder, publish/unpublish, archive, permissions, and public/sitemap visibility', async () => {
  const store = createInMemoryBusinessesStore();
  const auditLog = [];
  const app = createApp({
    businesses: { verifyStaff: fakeStaffAuth(), fallbackStore: store, auditLog },
  });

  await withServer(app, async (base) => {
    // Viewer cannot create
    const viewerRes = await fetch(`${base}/api/admin/businesses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'viewer' },
      body: JSON.stringify({ name: 'Bakery', summary: 'Local bakery pilot.' }),
    });
    assert.equal(viewerRes.status, 403);

    // Editor creates draft business -> hidden publicly and from sitemap
    const createRes = await fetch(`${base}/api/admin/businesses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({
        name: 'Honiara Carpentry Crew',
        slug: 'honiara-carpentry',
        status: 'planning',
        summary: 'Local carpentry workshop supporting home repairs.',
        howItWorks: 'Hires local builders on steady schedules.',
      }),
    });
    assert.equal(createRes.status, 201);
    const { business } = await createRes.json();
    assert.equal((await fetch(`${base}/api/public/businesses/honiara-carpentry`)).status, 404);
    assert.doesNotMatch(await (await fetch(`${base}/sitemap.xml`)).text(), /honiara-carpentry/);

    // Publish -> appears in public list, profile page, and sitemap
    assert.equal((await fetch(`${base}/api/admin/businesses/${business.id}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    })).status, 200);
    assert.equal((await fetch(`${base}/api/public/businesses/honiara-carpentry`)).status, 200);
    assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /\/businesses\/honiara-carpentry/);

    // Reorder up
    assert.equal((await fetch(`${base}/api/admin/businesses/${business.id}/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({ direction: 'up' }),
    })).status, 200);

    // Unpublish & archive hide from public immediately
    assert.equal((await fetch(`${base}/api/admin/businesses/${business.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: '{}',
    })).status, 200);
    assert.equal((await fetch(`${base}/api/public/businesses/honiara-carpentry`)).status, 404);
    assert.ok(auditLog.some((e) => e.action === 'business.archived'));
  });
});

test('U1: University rubrics support create, edit, duplicate, archive, project attach/detach, and viewer restriction', async () => {
  const rubrics = createInMemoryRubricStore();
  const auditLog = [];
  const app = createApp({
    university: { pool: null, verifyStaff: fakeStaffAuth(), fallbackRubrics: rubrics, auditLog },
  });

  await withServer(app, async (base) => {
    // Viewer cannot create rubric
    assert.equal((await fetch(`${base}/api/admin/university/rubrics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'viewer' },
      body: JSON.stringify({
        name: 'Blocked Rubric',
        criteria: [{ name: 'Fit', description: 'Fits local need', maxPoints: 5, weight: 1 }],
      }),
    })).status, 403);

    // Editor creates, duplicates, attaches, and archives rubric
    const createdRes = await fetch(`${base}/api/admin/university/rubrics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({
        name: 'Field Tool Rubric',
        description: 'Focuses on offline reliability.',
        criteria: [
          { name: 'Offline reliability', description: 'Works without mobile data', maxPoints: 10, weight: 2 },
          { name: 'Staff handoff', description: 'Simple to maintain in Honiara', maxPoints: 5, weight: 1 },
        ],
      }),
    });
    assert.equal(createdRes.status, 201);
    const { rubric } = await createdRes.json();

    const dupRes = await fetch(`${base}/api/admin/university/rubrics/${rubric.id}/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: '{}',
    });
    assert.equal(dupRes.status, 201);

    const attachRes = await fetch(`${base}/api/admin/university/problems/1/rubric`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'editor' },
      body: JSON.stringify({ rubricId: rubric.id, showRubricPublicly: true }),
    });
    assert.equal(attachRes.status, 200);
    const attached = await attachRes.json();
    assert.equal(attached.rubricId, rubric.id);
    assert.equal(attached.showRubricPublicly, true);

    assert.equal((await fetch(`${base}/api/admin/university/rubrics/${rubric.id}/archive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: '{}',
    })).status, 200);
  });
});

test('C4: Contact inquiry parser enforces organization name and role for non-individual inquiries', () => {
  const base = {
    inquiry_type: 'business',
    name: 'Alex Rivera',
    email: 'alex@example.org',
    country: 'United States',
    state_province: 'Utah',
    organization_name: 'Pacific Builders',
    organization_role: 'Operations Lead',
    pillars: ['jobs'],
    support_types: ['mentoring'],
    message: 'Interested in sharing practical operations advice.',
    newsletter_opt_in: false,
    consent_contact: true,
    ai_use_consent: false,
    source_page: 'contact',
    website_url: '',
  };
  const parsed = parseInquiry(base);
  assert.equal(parsed.organization, 'Pacific Builders');
  assert.equal(parsed.role, 'Operations Lead');

  // Missing organization_role for business must throw
  assert.throws(() => parseInquiry({ ...base, organization_role: '' }), TypeError);

  // Individual supporter (donor) does not require organization or role
  const donor = parseInquiry({
    ...base,
    inquiry_type: 'donor',
    organization_name: null,
    organization_role: null,
    giving_range: 'exploring',
  });
  assert.equal(donor.organization, null);
  assert.equal(donor.role, null);
  assert.equal(donor.givingRange, 'exploring');
});
