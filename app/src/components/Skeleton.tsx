import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

/**
 * Skeleton loader (U3): blocchi pulsanti al posto degli spinner, per percepire
 * l'app più veloce durante il caricamento di elenchi, suggerimenti e schede.
 */
export function Skeleton({
  width = '100%',
  height = 14,
  borderRadius = 8,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [pulse] = useState(() => new Animated.Value(0.6));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      style={[{ width, height, borderRadius, backgroundColor: colors.skeleton, opacity: pulse }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Scheda segnaposto con titolo e righe di testo. */
export function SkeletonCard({ lines = 2, style }: { lines?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.card, style]}>
      <View style={styles.row}>
        <Skeleton width={38} height={38} borderRadius={19} />
        <View style={styles.col}>
          <Skeleton width="62%" height={15} />
          <Skeleton width="38%" height={11} />
        </View>
      </View>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '70%' : '92%'} height={12} />
      ))}
    </View>
  );
}

/** Scheletro per le schede dei suggerimenti (Cibo / Pernottamenti). */
export function SuggestionsSkeleton({ rows = 3 }: { rows?: number }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.list} accessibilityLabel="Caricamento in corso">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonCard key={i} lines={1} />
      ))}
    </View>
  );
}

/** Scheletro della home mentre si leggono i viaggi salvati. */
export function HomeSkeleton() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.home}>
      <View style={styles.homeTop}>
        <Skeleton width={120} height={28} />
        <Skeleton width={44} height={44} borderRadius={22} />
      </View>
      <Skeleton width={190} height={30} />
      <Skeleton width="80%" height={14} />
      <Skeleton height={48} borderRadius={radius.md} />
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Skeleton height={140} borderRadius={radius.lg} />
        <Skeleton width="55%" height={16} />
        <Skeleton width="35%" height={12} />
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Skeleton height={140} borderRadius={radius.lg} />
        <Skeleton width="48%" height={16} />
        <Skeleton width="30%" height={12} />
      </View>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 14,
      gap: 10,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    col: { flex: 1, gap: 6 },
    list: { gap: 10 },
    home: { gap: 12, paddingTop: 8 },
    homeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  });
