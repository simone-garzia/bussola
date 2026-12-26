import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IoniconName } from './Button';
import { colors, fonts, radius, type } from '@/lib/theme';

export function ProgressBar({
  value,
  color = colors.teal,
  trackColor = colors.bgDeep,
  height = 8,
  style,
}: {
  value: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }, style]}>
      <View style={{ width: `${Math.round(pct * 100)}%`, height: '100%', borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

const BANNER_TONES = {
  info: { bg: colors.tealSoft, fg: colors.teal, icon: 'information-circle' },
  success: { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle' },
  warning: { bg: colors.goldSoft, fg: '#8A5E0C', icon: 'alert-circle' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, icon: 'warning' },
} as const;

export function Banner({
  tone = 'info',
  message,
  style,
}: {
  tone?: keyof typeof BANNER_TONES;
  message: string;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = BANNER_TONES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }, style]} accessibilityRole="alert">
      <Ionicons name={palette.icon as IoniconName} size={18} color={palette.fg} style={styles.bannerIcon} />
      <Text style={[styles.bannerText, { color: palette.fg }]}>{message}</Text>
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  right,
  style,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionTitleRow, style]}>
      <View style={{ flex: 1 }}>
        <Text style={type.label}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  bannerIcon: { marginTop: 1 },
  bannerText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 19,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionSubtitle: {
    ...type.small,
    color: colors.muted,
    marginTop: 3,
  },
});
