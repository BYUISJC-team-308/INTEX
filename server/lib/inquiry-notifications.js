// Build minimal, deterministic messages from a persisted inquiry. The staff
// alert is planned only when an authenticated owner has been assigned.
function requireIdentifiers(values) {
  for (const value of values) {
    if (typeof value !== 'string' || value.trim() === '') throw new TypeError('Persisted inquiry and recipient identifiers required');
  }
}

export function planInquiryAcknowledgment({ inquiryId, submitterEmail }) {
  requireIdentifiers([inquiryId, submitterEmail]);
  const key = inquiryId.trim();
  return {
    key: `inquiry:${key}:acknowledgment`,
    kind: 'acknowledgment',
    to: submitterEmail.trim(),
    subject: 'We received your inquiry',
    text: 'Thank you for contacting Solomon Rise & Care Association. We received your inquiry. A team member will follow up.',
  };
}

export function planAssignedStaffAlert({ inquiryId, assignedStaffId, assignedStaffEmail }) {
  requireIdentifiers([inquiryId, assignedStaffId, assignedStaffEmail]);
  const key = inquiryId.trim();
  const staffKey = assignedStaffId.trim();
  return {
    key: `inquiry:${key}:staff:${staffKey}`,
    kind: 'assigned_staff_alert',
    to: assignedStaffEmail.trim(),
    subject: 'New inquiry assigned',
    text: 'An inquiry has been assigned to you. Sign in to the staff workspace to review it.',
  };
}

export function planInquiryNotifications(input) {
  return [
    planInquiryAcknowledgment(input),
    planAssignedStaffAlert(input),
  ];
}
