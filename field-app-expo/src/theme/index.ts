export const colors = {
  brand: '#12284C',
  onBrand: '#FFFEF9',
  brandPressed: '#1B3A6B',
  canvas: '#F5F1E6',
  surface: '#FFFEF9',
  inputSurface: '#FFFEF9',
  surfaceSoft: '#E8ECF3',
  surfacePressed: '#E6DFCC',
  text: '#1B2433',
  muted: '#5B6575',
  separator: '#D9D2BE',
  brandMuted: '#23633E',
  placeholder: '#697280',
  success: '#23633E',
  successSurface: '#E7F0EA',
  gold: '#E2A82E',
  goldInk: '#765200',
  goldSurface: '#F8EBCB',
  danger: '#B3261E',
  dangerSurface: '#FDF2F1',
  safety: '#765200',
  scrim: 'rgba(18, 40, 76, 0.42)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  twoXl: 24,
  threeXl: 32,
  fourXl: 40,
  fiveXl: 48,
} as const;

export const type = {
  micro: { fontSize: 10, lineHeight: 14 },
  caption: { fontSize: 11, lineHeight: 16 },
  label: { fontSize: 12, lineHeight: 17 },
  body: { fontSize: 14, lineHeight: 20 },
  heading: { fontFamily: 'serif', fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
  title: { fontFamily: 'serif', fontSize: 30, lineHeight: 36, fontWeight: '700' as const },
  navigation: { fontSize: 12, fontWeight: '700' as const },
  button: { fontSize: 14, fontWeight: '700' as const },
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  sheet: 20,
  capsule: 9999,
} as const;

export const size = {
  control: 48,
  step: 32,
  checkbox: 24,
  dot: 8,
  thumbnail: 72,
  noteInput: 112,
  contentMax: 720,
} as const;
