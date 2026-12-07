export interface ThemeColors {
  /* Core backgrounds & surfaces */
  background: string;
  backgroundLowest: string;
  surface: string;
  surfaceSolid: string;
  surfaceAlt: string;
  surfaceHighest: string;

  /* Typography */
  text: string;
  textVariant: string;
  textSecondary: string;

  /* Borders */
  border: string;
  borderStrong: string;

  /* Primary / Deporte (Hyper-Coral) */
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryLight: string;
  primaryBorder: string;
  onPrimary: string;

  /* Secondary / Ocio (Electric Indigo) */
  secondary: string;
  secondarySoft: string;
  secondaryLight: string;
  secondaryBorder: string;
  onSecondary: string;

  /* Tertiary / Comunidad & Confirmados (Mint) */
  tertiary: string;
  tertiaryStrong: string;
  tertiaryLight: string;
  tertiaryBorder: string;
  onTertiary: string;

  /* Statuses */
  danger: string;
  dangerStrong: string;
  dangerLight: string;
  dangerBorder: string;
  onDanger: string;
  warning: string;
  warningLight: string;
  warningBorder: string;

  /* Navigation & feedback */
  navigation: string;
  navigationActive: string;
  toastBackground: string;
  toastText: string;
}

export const radii = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 20,
  pill: 9999,
} as const;

/* Tema claro (Kinetic Pulse Light · alineado con React Web) */
export const lightTheme: { colors: ThemeColors } = {
  colors: {
    background: '#f3f5fa',
    backgroundLowest: '#e8ecf4',
    surface: '#ffffff',
    surfaceSolid: '#ffffff',
    surfaceAlt: '#eef1f7',
    surfaceHighest: '#e2e7f0',

    text: '#101319',
    textVariant: '#374151',
    textSecondary: '#5b6478',

    border: 'rgba(16, 19, 25, 0.10)',
    borderStrong: 'rgba(16, 19, 25, 0.18)',

    primary: '#ff5a36',
    primaryDark: '#e14624',
    primarySoft: '#b52603',
    primaryLight: 'rgba(255, 90, 54, 0.12)',
    primaryBorder: 'rgba(255, 90, 54, 0.42)',
    onPrimary: '#ffffff',

    secondary: '#5b4dff',
    secondarySoft: '#4334e0',
    secondaryLight: 'rgba(91, 77, 255, 0.12)',
    secondaryBorder: 'rgba(91, 77, 255, 0.40)',
    onSecondary: '#ffffff',

    tertiary: '#059669',
    tertiaryStrong: '#05c78e',
    tertiaryLight: 'rgba(5, 199, 142, 0.14)',
    tertiaryBorder: 'rgba(5, 150, 105, 0.38)',
    onTertiary: '#ffffff',

    danger: '#dc2626',
    dangerStrong: '#b91c1c',
    dangerLight: 'rgba(220, 38, 38, 0.10)',
    dangerBorder: 'rgba(220, 38, 38, 0.35)',
    onDanger: '#ffffff',
    warning: '#b45309',
    warningLight: 'rgba(245, 158, 11, 0.15)',
    warningBorder: 'rgba(245, 158, 11, 0.40)',

    navigation: '#f8f9fc',
    navigationActive: '#ff5a36',
    toastBackground: '#191c22',
    toastText: '#f8f9fa',
  },
};

/* Tema oscuro principal (Kinetic Pulse Obsidian · alineado con React Web) */
export const darkTheme: { colors: ThemeColors } = {
  colors: {
    background: '#101319',
    backgroundLowest: '#0b0e14',
    surface: '#191c22',
    surfaceSolid: '#1d2026',
    surfaceAlt: '#272a31',
    surfaceHighest: '#32353c',

    text: '#e1e2eb',
    textVariant: '#c8cad6',
    textSecondary: '#939bb0',

    border: 'rgba(255, 255, 255, 0.09)',
    borderStrong: 'rgba(255, 255, 255, 0.17)',

    primary: '#ff5a36',
    primaryDark: '#e64826',
    primarySoft: '#ffb4a3',
    primaryLight: 'rgba(255, 90, 54, 0.14)',
    primaryBorder: 'rgba(255, 90, 54, 0.48)',
    onPrimary: '#1a0500',

    secondary: '#5b4dff',
    secondarySoft: '#c4c0ff',
    secondaryLight: 'rgba(91, 77, 255, 0.18)',
    secondaryBorder: 'rgba(196, 192, 255, 0.35)',
    onSecondary: '#f8f9fa',

    tertiary: '#3ddfa4',
    tertiaryStrong: '#05c78e',
    tertiaryLight: 'rgba(61, 223, 164, 0.13)',
    tertiaryBorder: 'rgba(61, 223, 164, 0.38)',
    onTertiary: '#00291b',

    danger: '#ff7b89',
    dangerStrong: '#e11d48',
    dangerLight: 'rgba(255, 123, 137, 0.14)',
    dangerBorder: 'rgba(255, 123, 137, 0.42)',
    onDanger: '#ffffff',
    warning: '#fcd34d',
    warningLight: 'rgba(252, 211, 77, 0.14)',
    warningBorder: 'rgba(252, 211, 77, 0.38)',

    navigation: '#101319',
    navigationActive: '#ff5a36',
    toastBackground: '#272a31',
    toastText: '#f8f9fa',
  },
};

export const theme = darkTheme;
