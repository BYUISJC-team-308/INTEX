import { AsYouType, parsePhoneNumberFromString } from 'libphonenumber-js/max';

const phoneCharacters = /^\+?[\d(). -]*$/;

export function normalizeContactPhone(value) {
  if (typeof value !== 'string' || value.length > 30) return undefined;
  const input = value.trim();
  if (!input) return null;
  if (!phoneCharacters.test(input)) return undefined;

  const phone = parsePhoneNumberFromString(input, { defaultCountry: 'US', extract: false });
  if (!phone?.isValid()) return undefined;
  if (phone.countryCallingCode === '1') {
    const digits = phone.nationalNumber;
    return '(' + digits.slice(0, 3) + ')-' + digits.slice(3, 6) + '-' + digits.slice(6);
  }
  return phone.formatInternational();
}

export function formatContactPhoneInput(value) {
  if (!phoneCharacters.test(value)) return value;
  const formatter = new AsYouType('US');
  return formatter.input(value).replace(') ', ')-');
}
