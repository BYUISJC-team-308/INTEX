// Build minimal, deterministic messages after an inquiry and staff assignment
// have been persisted. No sender or transport is configured in this module.
export function planInquiryNotifications({ inquiryId, submitterEmail, assignedStaffId, assignedStaffEmail }) {
  for (const value of [inquiryId, submitterEmail, assignedStaffId, assignedStaffEmail]) {
    if (typeof value !== 'string' || value.trim() === '') throw new TypeError('Persisted inquiry and recipient identifiers required');
  }
  const key = inquiryId.trim();
  const staffKey = assignedStaffId.trim();
  return [
    {
      key: `inquiry:${key}:acknowledgment`,
      kind: 'acknowledgment',
      to: submitterEmail.trim(),
      subject: 'We received your inquiry',
      text: 'Thank you for contacting Solomon Rise & Care Association. We received your inquiry. A team member will follow up.',
    },
    {
      key: `inquiry:${key}:staff:${staffKey}`,
      kind: 'assigned_staff_alert',
      to: assignedStaffEmail.trim(),
      subject: 'New inquiry assigned',
      text: 'An inquiry has been assigned to you. Sign in to the staff workspace to review it.',
    },
  ];
}
