/**
 * Canonical Grove color tokens and semantic surface palette.
 * Dark mode is the default presentation: ink (#1f1a14) ground, paper (#f3efe6) foreground,
 * terracotta (#b4532a) primary accent.
 */
export const GROVE_COLORS = {
  paper: '#f3efe6',
  ink: '#1f1a14',
  terracotta: '#b4532a',
  terracottaHover: '#c96237',
  terracottaMuted: '#8a3e1e',
  inkSurface: '#27211a',
  inkElevated: '#302920',
  inkBorder: '#3e362c',
  paperMuted: '#c8bfb0',
  paperSubtle: '#998f80',
  success: '#5c8d62',
  warning: '#c98a32',
  danger: '#c44536',
} as const;

export type GroveColorToken = keyof typeof GROVE_COLORS;
