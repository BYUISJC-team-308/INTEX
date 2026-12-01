const TOKEN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const OPAQUE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SURFACES = new Set(['admin', 'field']);
const OUTCOMES = new Set(['allowed', 'denied']);

function requireToken(value, name) {
  if (typeof value !== 'string' || value.length > 80 || !TOKEN.test(value)) {
    throw new TypeError(`${name} must be a bounded action token`);
  }
  return value;
}

function requireOpaqueId(value, name, nullable = false) {
  if (nullable && value == null) return null;
  if (typeof value !== 'string' || !OPAQUE_ID.test(value)) {
    throw new TypeError(`${name} must be an opaque identifier`);
  }
  return value;
}

// Builds a minimal event for a future durable audit writer. This does not
// authenticate a caller, persist an event, or authorize a mutation.
export function createAuditEvent({
  requestId, actorId = null, surface, action, targetType, targetId = null,
  outcome, occurredAt = new Date(),
}) {
  if (!SURFACES.has(surface) || !OUTCOMES.has(outcome)) {
    throw new TypeError('A known surface and outcome are required');
  }
  if (outcome === 'allowed' && actorId == null) {
    throw new TypeError('An allowed operation requires a verified actor ID');
  }
  const date = occurredAt instanceof Date ? occurredAt : new Date(occurredAt);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('occurredAt must be a valid date');
  }
  return Object.freeze({
    occurredAt: date.toISOString(),
    requestId: requireOpaqueId(requestId, 'requestId'),
    actorId: requireOpaqueId(actorId, 'actorId', true),
    surface,
    action: requireToken(action, 'action'),
    targetType: requireToken(targetType, 'targetType'),
    targetId: requireOpaqueId(targetId, 'targetId', true),
    outcome,
  });
}
