export function isPreviewLink(value) {
  if (/^#[\w-]+$/.test(value)) return true;
  if (/^\/(?![\/\\])/.test(value) && !/[\\\s]/.test(value)) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function websiteValueIssue(field, value) {
  if (field.kind === 'richtext' && (!value.trim() || value.length > 4000)) {
    return 'Enter between 1 and 4,000 characters for ' + field.label.toLowerCase() + '.';
  }
  if (field.restrictToOptions && !field.options.some((option) => option.value === value)) {
    return 'Choose an image from the approved library.';
  }
  if (/heading|headline/i.test(field.label) && !/optional/i.test(field.label) && !value.trim()) {
    return 'Enter a heading before publishing.';
  }
  if (field.kind === 'link' && !isPreviewLink(value)) return 'Use a site path such as /about or an HTTPS address.';
  if (field.kind === 'count' && value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))) {
    return 'Enter a whole, non-negative employee count.';
  }
  if (field.kind === 'date' && value) {
    const date = new Date(value + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      return 'Enter a valid business start date.';
    }
  }
  return '';
}
