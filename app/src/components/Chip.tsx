import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { hapticSelection } from '@/lib/haptics';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export interface ChipProps {
  label: string;
  emoji?: string;
  leading?: ReactNode;
  count?: number | string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Pillola selezionabile: filtri, tab di sezione, scelte rapide. */
export function Chip({ label, emoji, leading, count, selected = false, disabled = false, onPress, style, testID }: ChipProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        onPress?.();
      }}
      disabled={disabled || !onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        disabled && styles.chipDisabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {leading}
      {emoji ? <Text style={styles.emoji}>{emoji}</Text> : null}
      <Text numberOfLines={1} style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
      {count !== undefined && count !== null ? (
        <View style={[styles.countBubble, selected && styles.countBubbleSelected]}>
          <Text style={[styles.countText, selected && styles.countTextSelected]}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  chipSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  chipDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  emoji: { fontSize: 15, lineHeight: 20 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    color: colors.inkSoft,
    letterSpacing: 0.1,
  },
  labelSelected: { color: colors.bg },
  countBubble: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBubbleSelected: { backgroundColor: 'rgba(255,255,255,0.2)' },
  countText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.inkSoft,
  },
  countTextSelected: { color: colors.bg },
});
