import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { motion, radius, typography, fonts, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { IoniconName } from './Button';

/** Barra di avanzamento animata (150–300 ms) quando il valore cambia (U3/U4). */
export function ProgressBar({
  value,
  color,
  trackColor,
  height = 8,
  style,
}: {
  value: number;
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const [anim] = useState(() => new Animated.Value(pct));
  useEffect(() => {
    Animated.timing(anim, {
      toValue: pct,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, pct]);
  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[{ height, borderRadius: height / 2, backgroundColor: trackColor ?? colors.bgDeep, overflow: 'hidden' }, style]}
    >
      <Animated.View
        style={{ width, height: '100%', borderRadius: height / 2, backgroundColor: color ?? colors.teal }}
      />
    </View>
  );
}

const BANNER_ICONS: Record<'info' | 'success' | 'warning' | 'danger', IoniconName> = {
  info: 'information-circle',
  success: 'checkmark-circle',
  warning: 'alert-circle',
  danger: 'warning',
};

export function Banner({
  tone = 'info',
  message,
  style,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  message: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, type } = useTheme();
  const styles = useThemedStyles(createStyles);
  const tones = {
    info: { bg: colors.tealSoft, fg: colors.teal },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.goldSoft, fg: colors.gold },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  } as const;
  const palette = tones[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }, style]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name={BANNER_ICONS[tone]} size={18} color={palette.fg} style={styles.bannerIcon} />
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
  const { type } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.sectionTitleRow, style]}>
      <View style={{ flex: 1 }}>
        <Text style={type.label} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const createStyles = (colors: Palette) => {
  const type = typography(colors);
  return StyleSheet.create({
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
};
