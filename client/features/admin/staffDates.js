const timeZone = 'Pacific/Guadalcanal';

export const staffDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone });
export const staffDateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone });
