export function consentComplete(consent) {
  const today = new Date();
  const maxDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return consent.length > 0 && consent.every((item) => {
    const date = new Date(item.date + 'T00:00:00Z');
    return item.person.trim() && item.giver.trim() && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && item.date <= maxDate && !Number.isNaN(date.getTime())
      && date.toISOString().slice(0, 10) === item.date && (!item.isMinor || item.guardianConfirmed === true);
  });
}
