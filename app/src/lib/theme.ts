import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/** Palette chiara (default) di Bussola. */
export const lightColors = {
  bg: '#F6F1E7',
  bgDeep: '#EFE8DA',
  surface: '#FFFDF9',
  surfaceAlt: '#F1EBDF',
  ink: '#1E2A30',
  inkSoft: '#435259',
  muted: '#66757A',
  line: '#E6DDCE',
  lineStrong: '#D6CBB8',
  primary: '#C94A22',
  primaryDark: '#A63B19',
  primarySoft: '#FBE5DB',
  teal: '#176B69',
  tealSoft: '#DCEFEB',
  gold: '#A8740E',
  goldSoft: '#FAEFD4',
  danger: '#B03224',
  dangerSoft: '#F9E2DD',
  success: '#256B49',
  successSoft: '#DDEFE4',
  white: '#FFFFFF',
  onPrimary: '#FFFFFF',
  onCover: '#FFFFFF',
  scrim: 'rgba(20, 28, 32, 0.48)',
  coverOverlay: 'rgba(255,255,255,0.16)',
  skeleton: '#E9E1D3',
  skeletonHi: '#F4EEE3',
  cardDone: '#FBF8F2',
  noteBg: '#F8F3EA',
  inputBg: '#FFFFFF',
  switchThumb: '#FFFFFF',
};

export type Palette = typeof lightColors;

/** Palette scura dedicata (non è un semplice inverso): contrasto testo ≥ 4.5:1. */
export const darkColors: Palette = {
  bg: '#11181C',
  bgDeep: '#0B1114',
  surface: '#1A2429',
  surfaceAlt: '#243036',
  ink: '#F4EFE6',
  inkSoft: '#C8D1D4',
  muted: '#93A2A7',
  line: '#2B373D',
  lineStrong: '#3D4C53',
  primary: '#F07A52',
  primaryDark: '#D9603A',
  primarySoft: '#3A231B',
  teal: '#5CCAC2',
  tealSoft: '#143638',
  gold: '#E6B450',
  goldSoft: '#392E18',
  danger: '#F28E7F',
  dangerSoft: '#3D211D',
  success: '#72D6A2',
  successSoft: '#183327',
  white: '#FFFFFF',
  onPrimary: '#1B100B',
  onCover: '#FFFFFF',
  scrim: 'rgba(0, 0, 0, 0.62)',
  coverOverlay: 'rgba(255,255,255,0.12)',
  skeleton: '#222E34',
  skeletonHi: '#2D3B42',
  cardDone: '#182126',
  noteBg: '#1E2622',
  inputBg: '#141D21',
  switchThumb: '#F4EFE6',
};

/** Palette attiva di default (tema chiaro). I componenti usano `useTheme()` per seguire il tema. */
export const colors: Palette = lightColors;

export type ThemeMode = 'system' | 'light' | 'dark';

export const fonts = {
  regular: 'DMSans_400Regular',
  regularItalic: 'DMSans_400Regular_Italic',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 36 };
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, xxl: 32, pill: 999 };
export const layout = { maxWidth: 760, wideMaxWidth: 1080, gutter: 20 };

/** Durate delle animazioni (U3): transizioni brevi 150–300 ms. */
export const motion = { fast: 150, base: 220, slow: 300 };

export const shadow = {
  card: Platform.select({
    web: { boxShadow: '0 10px 28px rgba(30,42,48,0.08)' },
    default: {
      shadowColor: '#1E2A30',
      shadowOpacity: 0.09,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
  }) as unknown as ViewStyle,
  fab: Platform.select({
    web: { boxShadow: '0 12px 26px rgba(30,42,48,0.24)' },
    default: {
      shadowColor: '#1E2A30',
      shadowOpacity: 0.26,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
  }) as unknown as ViewStyle,
  modal: Platform.select({
    web: { boxShadow: '0 24px 60px rgba(20,28,32,0.28)' },
    default: {
      shadowColor: '#141C20',
      shadowOpacity: 0.28,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 12,
    },
  }) as unknown as ViewStyle,
  soft: Platform.select({
    web: { boxShadow: '0 4px 14px rgba(30,42,48,0.06)' },
    default: {
      shadowColor: '#1E2A30',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 1,
    },
  }) as unknown as ViewStyle,
};

/** Stili tipografici legati alla palette (i colori seguono il tema). */
export function typography(palette: Palette) {
  return {
    display: {
      fontFamily: fonts.displayBold,
      fontSize: 34,
      lineHeight: 39,
      color: palette.ink,
      letterSpacing: -0.5,
    } as TextStyle,
    h1: {
      fontFamily: fonts.displayBold,
      fontSize: 26,
      lineHeight: 31,
      color: palette.ink,
      letterSpacing: -0.2,
    } as TextStyle,
    h2: {
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 26,
      color: palette.ink,
    } as TextStyle,
    h3: {
      fontFamily: fonts.semibold,
      fontSize: 17,
      lineHeight: 23,
      color: palette.ink,
    } as TextStyle,
    title: {
      fontFamily: fonts.semibold,
      fontSize: 15.5,
      lineHeight: 21,
      color: palette.ink,
    } as TextStyle,
    body: {
      fontFamily: fonts.regular,
      fontSize: 15,
      lineHeight: 22,
      color: palette.inkSoft,
    } as TextStyle,
    small: {
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 18,
      color: palette.inkSoft,
    } as TextStyle,
    tiny: {
      fontFamily: fonts.medium,
      fontSize: 11.5,
      lineHeight: 15,
      color: palette.muted,
    } as TextStyle,
    label: {
      fontFamily: fonts.semibold,
      fontSize: 12,
      lineHeight: 16,
      color: palette.inkSoft,
      letterSpacing: 0.2,
    } as TextStyle,
    caps: {
      fontFamily: fonts.semibold,
      fontSize: 11,
      lineHeight: 14,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: palette.muted,
    } as TextStyle,
  };
}

export const type = typography(lightColors);

/** Converte un colore esadecimale in rgba con opacità (per sfondi tenui nei due temi). */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
