import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  bg: '#F6F1E7',
  bgDeep: '#EFE8DA',
  surface: '#FFFDF9',
  surfaceAlt: '#F1EBDF',
  ink: '#1E2A30',
  inkSoft: '#46565D',
  muted: '#7D8A8E',
  line: '#E6DDCE',
  lineStrong: '#D6CBB8',
  primary: '#D4542D',
  primaryDark: '#AE3F1D',
  primarySoft: '#FBE5DB',
  teal: '#1B7A77',
  tealSoft: '#DCEFEB',
  gold: '#C68A16',
  goldSoft: '#FAEFD4',
  danger: '#B93A2B',
  dangerSoft: '#F9E2DD',
  success: '#2E7D57',
  successSoft: '#DDEFE4',
  white: '#FFFFFF',
  scrim: 'rgba(20, 28, 32, 0.48)',
  coverOverlay: 'rgba(255,255,255,0.16)',
};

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
export const layout = { maxWidth: 760, gutter: 20 };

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
};

export const type = {
  display: {
    fontFamily: fonts.displayBold,
    fontSize: 34,
    lineHeight: 39,
    color: colors.ink,
    letterSpacing: -0.5,
  } as TextStyle,
  h1: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    lineHeight: 31,
    color: colors.ink,
    letterSpacing: -0.2,
  } as TextStyle,
  h2: {
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 26,
    color: colors.ink,
  } as TextStyle,
  h3: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    lineHeight: 23,
    color: colors.ink,
  } as TextStyle,
  title: {
    fontFamily: fonts.semibold,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.ink,
  } as TextStyle,
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkSoft,
  } as TextStyle,
  small: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkSoft,
  } as TextStyle,
  tiny: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 15,
    color: colors.muted,
  } as TextStyle,
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.inkSoft,
    letterSpacing: 0.2,
  } as TextStyle,
  caps: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.muted,
  } as TextStyle,
};
