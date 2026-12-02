export const colors = {
  brand: '#173f35',
  onBrand: '#ffffff',
  brandPressed: '#245547',
  canvas: '#f5f4ef',
  surface: '#ffffff',
  inputSurface: '#f7f9f5',
  surfaceSoft: '#e9eee4',
  surfacePressed: '#f0f3ed',
  text: '#26342d',
  muted: '#68756d',
  separator: '#d9e0d8',
  brandMuted: '#547055',
  placeholder: '#89938c',
  success: '#496b4d',
  successSurface: '#eaf1e8',
  danger: '#a64a3a',
  dangerSurface: '#fcedea',
  safety: '#806f54',
  scrim: 'rgba(18, 32, 26, 0.42)',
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
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600' as const },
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
