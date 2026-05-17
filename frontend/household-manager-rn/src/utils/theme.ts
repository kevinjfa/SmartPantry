import { Appearance } from 'react-native';

const isDark = Appearance.getColorScheme() === 'dark';

export const colors = {
  primary: '#13a35b',
  primarySoft: 'rgba(19,163,91,0.12)',
  bgLight: '#f6f8f7',
  bgDark: '#0d1711',
  text: isDark ? '#eef7f1' : '#0e1b13',
  muted: isDark ? 'rgba(238,247,241,0.70)' : '#4e976d',
  cardLight: '#ffffff',
  cardDark: '#16231c',
  borderLight: isDark ? 'rgba(255,255,255,0.14)' : '#e7f3ec',
  info: '#2563eb',
  infoSoft: 'rgba(37,99,235,0.12)',
  success: '#13a35b',
  successSoft: 'rgba(19,163,91,0.12)',
  warning: '#f59e0b',
  warningSoft: 'rgba(245,158,11,0.14)',
  danger: '#ef4444',
  dangerSoft: 'rgba(239,68,68,0.12)',
};

export const radii = {
  md: 8,
  lg: 8,
  xl: 12,
  full: 999,
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
};

export const layout = {
  contentMaxWidth: 1100,
  modalMaxWidth: 720,
  screenGutter: 22,
  modalGutter: 32,
};
