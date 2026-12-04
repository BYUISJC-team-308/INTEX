import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { createAuditEvent } from '../lib/audit-event.js';
import { getVerifiedStaff, requireStaffRoles } from '../lib/staff-access.js';
import { isStoryId, normalizeStory, storyPhotoBytes, storyPublicationIssue } from '../lib/website-story.js';
import { postDestination } from '../lib/website-post-destinations.js';

export function createWebsiteStoryRouter(pool, verifyStaff) {
  const router = Router();
  const edit = requireStaffRoles('admin', 'editor');
  const admin = requireStaffRoles('admin');
  router.use(verifyStaff);

  router.get('/', edit, async (_req, res) => {
    const { staffId, role } = getVerifiedStaff(res);
    const { rows } = await pool.query(`
      SELECT s.story_id AS id, s.revision, u.staff_name AS owner, s.published_at AS "publishedAt",
        s.published, CASE WHEN s.draft IS NOT NULL THEN jsonb_build_object('value', s.draft) END AS draft
      FROM website_story s JOIN staff_user u ON u.staff_user_id = s.owner_staff_id
      WHERE $1 OR (u.auth_subject = $2 AND s.published IS NULL AND s.draft IS NOT NULL)
      ORDER BY s.published_at DESC NULLS FIRST, s.story_id
    `, [role === 'admin', staffId]);
    return res.json({ stories: rows });
  });

  router.get('/:id/draft', admin, async (req, res) => {
    if (!isStoryId(req.params.id)) return res.sendStatus(404);
    const { rows } = await pool.query('SELECT draft FROM website_story WHERE story_id = $1 AND draft IS NOT NULL', [req.params.id]);
    return rows.length ? res.json({ story: rows[0].draft }) : res.sendStatus(404);
  });

  async function recordChange(client, staffId, id, action) {
    const event = createAuditEvent({ requestId: randomUUID(), actorId: staffId, surface: 'admin',
      action, targetType: 'website_story', targetId: id, outcome: 'allowed' });
    await client.query('INSERT INTO staff_audit_event (request_id, occurred_at, event) VALUES ($1,$2,$3)', [event.requestId, event.occurredAt, event]);
  }

  async function publishDraft(client, id) {
    await client.query(`
      UPDATE website_story SET published = draft, draft = NULL, revision = revision + 1,
        published_at = coalesce(published_at, statement_timestamp()) WHERE story_id = $1
    `, [id]);
  }

  router.post('/review-drafts', admin, async (req, res) => {
    const { selected, approve } = req.body ?? {};
    if (typeof approve !== 'boolean' || !Array.isArray(selected) || !selected.length
      || selected.some((item) => !item || !isStoryId(item.id) || !Number.isInteger(item.revision)
        || item.revision < 1 || item.revision >= 2147483647)) {
      return res.status(400).json({ error: 'invalid_post_selection' });
    }
    const revisions = new Map(selected.map(({ id, revision }) => [id.toLowerCase(), revision]));
    if (revisions.size !== selected.length) return res.status(400).json({ error: 'invalid_post_selection' });
    const { staffId } = getVerifiedStaff(res);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(`
        SELECT story_id AS id, revision, draft, published
        FROM website_story WHERE story_id = ANY($1::uuid[]) ORDER BY story_id FOR UPDATE
      `, [[...revisions.keys()]]);
      if (rows.length !== revisions.size || rows.some(({ id, revision, draft }) => !draft || revisions.get(id) !== revision)) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'story_changed' });
      }
      for (const { draft } of rows) {
        const issue = approve && storyPublicationIssue(draft);
        if (issue) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'invalid_story_publication', message: (draft.title || 'Untitled draft') + ' — ' + issue });
        }
      }
      for (const { id, published } of rows) {
        if (approve) await publishDraft(client, id);
        else if (published) await client.query('UPDATE website_story SET draft=NULL, revision=revision+1 WHERE story_id=$1', [id]);
        else await client.query('DELETE FROM website_story WHERE story_id=$1', [id]);
        await recordChange(client, staffId, id, approve ? 'website.story_published' : 'website.story_draft_discarded');
      }
      await client.query('COMMIT');
      return res.json({ reviewed: rows.length });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  });

  async function mutate(req, res, action, operation) {
    const id = req.params.id;
    const revision = req.body?.revision ?? null;
    if (!isStoryId(id) || (revision !== null && (!Number.isInteger(revision) || revision < 1 || revision >= 2147483647))) {
      return res.status(400).json({ error: 'invalid_story' });
    }
    const { staffId, role } = getVerifiedStaff(res);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [owner] } = await client.query('SELECT staff_user_id AS id FROM staff_user WHERE auth_subject = $1', [staffId]);
      const { rows: [entry] } = await client.query('SELECT * FROM website_story WHERE story_id = $1 FOR UPDATE', [id]);
      let result;
      if (!owner || (entry && role !== 'admin' && (entry.owner_staff_id !== owner.id || entry.published))) {
        result = { status: 404, error: 'story_not_found' };
      } else if ((entry?.revision ?? null) !== revision) {
        result = { status: 409, error: 'story_changed' };
      } else {
        result = await operation(client, id, owner.id, entry);
      }
      if (result.status >= 400) {
        await client.query('ROLLBACK');
        return res.status(result.status).json({ error: result.error, message: result.message });
      }
      await recordChange(client, staffId, id, action);
      await client.query('COMMIT');
      return res.status(result.status).json({ saved: true });
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505') return res.status(409).json({ error: 'story_changed' });
      throw error;
    } finally {
      client.release();
    }
  }

  router.put('/:id/draft', edit, (req, res) => {
    const story = normalizeStory(req.body?.story);
    if (!story) return res.status(400).json({ error: 'invalid_story', message: 'Check the story fields and use up to three smaller JPEG photos.' });
    return mutate(req, res, 'website.story_draft_saved', async (client, id, owner, entry) => {
      if (entry && postDestination(entry.published ?? entry.draft) !== story.destination) {
        return { status: 400, error: 'invalid_story_destination', message: 'Create a new draft to publish to a different page.' };
      }
      if (entry) {
        await client.query('UPDATE website_story SET draft = $2, revision = revision + 1 WHERE story_id = $1', [id, story]);
      } else {
        await client.query('INSERT INTO website_story (story_id, owner_staff_id, draft) VALUES ($1,$2,$3)', [id, owner, story]);
      }
      return { status: entry ? 200 : 201 };
    });
  });

  router.post('/:id/publish', admin, (req, res) =>
    mutate(req, res, 'website.story_published', async (client, id, _owner, entry) => {
      if (!entry?.draft) return { status: 409, error: 'no_story_draft' };
      const message = storyPublicationIssue(entry.draft);
      if (message) return { status: 400, error: 'invalid_story_publication', message };
      await publishDraft(client, id);
      return { status: 200 };
    }));

  router.delete('/:id', edit, (req, res) =>
    mutate(req, res, req.body?.withdrawal === true ? 'website.story_consent_withdrawn' : 'website.story_removed',
      async (client, id, _owner, entry) => {
        if (!entry) return { status: 404, error: 'story_not_found' };
        if (req.body?.withdrawal === true && getVerifiedStaff(res).role !== 'admin') {
          return { status: 403, error: 'forbidden' };
        }
        await client.query('DELETE FROM website_story WHERE story_id = $1', [id]);
        return { status: 200 };
      }));

  router.post('/:id/photos/:photoId/withdraw', admin, (req, res) =>
    mutate(req, res, 'website.story_photo_consent_withdrawn', async (client, id, _owner, entry) => {
      const photo = entry?.published?.images.find((image) => image.id === req.params.photoId);
      if (!photo) return { status: 404, error: 'photo_not_found' };
      const withoutPhoto = (story) => story && { ...story, images: story.images.filter(
        (image) => image.id !== photo.id && image.src !== photo.src) };
      await client.query('UPDATE website_story SET published = $2, draft = $3, revision = revision + 1 WHERE story_id = $1',
        [id, withoutPhoto(entry.published), withoutPhoto(entry.draft)]);
      return { status: 200 };
    }));
  return router;
}

export async function readPublishedStories(pool, destination = null) {
  const { rows } = await pool.query(`
      SELECT s.story_id AS id, s.published_at AS "publishedAt", jsonb_build_object(
        'title', published->'title', 'body', published->'body', 'location', published->'location',
        'beneficiaries', published->'beneficiaries', 'linkPage', published->'linkPage',
        'linkLabel', published->'linkLabel', 'demo', published->'demo',
        'destination', coalesce(published->>'destination', 'blog'), 'rubric', published->'rubric', 'images',
        (SELECT coalesce(jsonb_agg(
          jsonb_strip_nulls(jsonb_build_object('id', image->>'id', 'alt', image->>'alt', 'crop', image->>'crop',
          'src', CASE WHEN image ? 'crop' THEN image->>'src'
            ELSE '/api/public/stories/' || s.story_id || '/photos/' || (image->>'id') END)) ORDER BY position), '[]')
          FROM jsonb_array_elements(s.published->'images') WITH ORDINALITY AS photos(image, position))
      ) AS post FROM website_story s WHERE published IS NOT NULL AND NOT published ? 'sourceReportId'
        AND ($1::text IS NULL OR coalesce(published->>'destination', 'blog') = $1)
      ORDER BY published_at DESC, story_id
  `, [destination]);
  return rows;
}

export function createPublicStoryRouter(pool) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.get('/', async (_req, res) => res.json({ available: true, stories: await readPublishedStories(pool) }));
  router.get('/:id/photos/:photoId', async (req, res) => {
    if (!isStoryId(req.params.id) || !isStoryId(req.params.photoId)) return res.sendStatus(404);
    const { rows } = await pool.query(`
      SELECT image->>'src' AS src FROM website_story,
        LATERAL jsonb_array_elements(published->'images') AS photos(image)
      WHERE story_id = $1 AND NOT published ? 'sourceReportId' AND image->>'id' = $2
    `, [req.params.id, req.params.photoId]);
    const bytes = storyPhotoBytes(rows[0]?.src);
    return bytes ? res.set('X-Content-Type-Options', 'nosniff').type('jpeg').send(bytes) : res.sendStatus(404);
  });
  return router;
}
