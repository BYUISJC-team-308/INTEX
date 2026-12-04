import { createHash } from 'node:crypto';
import { getVerifiedStaff } from './staff-access.js';

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const ROLES = {
  inquiry_reply: new Set(['admin', 'editor']),
  public_content: new Set(['admin']),
};

function requireDraft(draft, allowedStatuses) {
  if (!draft || typeof draft !== 'object' || !ID.test(draft.id ?? '')
    || !Number.isSafeInteger(draft.revision) || draft.revision < 1
    || !Object.hasOwn(ROLES, draft.kind) || (draft.source !== 'ai' && !(draft.kind === 'public_content' && draft.source === 'template'))
    || !allowedStatuses.includes(draft.status)
    || typeof draft.text !== 'string' || !draft.text.trim()
    || draft.text.length > 8000 || draft.text.includes('\0')) {
    throw new TypeError('A current, bounded AI draft is required');
  }
  return draft;
}

function requireReviewer(res, kind) {
  // The route must supply the response after the verified session/MFA adapter.
  const staff = getVerifiedStaff(res);
  if (!staff || !ROLES[kind].has(staff.role)) {
    throw new Error('An authorized staff reviewer is required');
  }
  return staff;
}

function fingerprint(draft) {
  return createHash('sha256').update(JSON.stringify([
    draft.id, draft.revision, draft.kind, draft.text,
  ])).digest('hex');
}

// Call only from an explicit, CSRF-protected staff approval action. Persist the
// resulting record and draft status together; never accept this record from a client.
export function createAiApproval(res, draft, { confirmed } = {}) {
  requireDraft(draft, ['pending_review']);
  if (confirmed !== true) throw new Error('A deliberate reviewer confirmation is required');
  const reviewer = requireReviewer(res, draft.kind);
  return Object.freeze({
    draftId: draft.id,
    revision: draft.revision,
    kind: draft.kind,
    contentHash: fingerprint(draft),
    approvedBy: reviewer.staffId,
    approvedAt: new Date().toISOString(),
    status: 'approved',
  });
}

// Call inside the server-side send/publish transaction after loading both rows
// from trusted storage. It only authorizes; it never performs an external action.
export function authorizeAiRelease(res, draft, approval) {
  requireDraft(draft, ['approved']);
  requireReviewer(res, draft.kind);
  if (!approval || approval.status !== 'approved' || !ID.test(approval.approvedBy ?? '')
    || approval.draftId !== draft.id || approval.revision !== draft.revision
    || approval.kind !== draft.kind || approval.contentHash !== fingerprint(draft)) {
    throw new Error('A current human approval for this exact draft is required');
  }
  return Object.freeze({ draftId: draft.id, revision: draft.revision, kind: draft.kind, text: draft.text });
}
