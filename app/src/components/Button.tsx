import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { hapticLight } from '@/lib/haptics';
import { fonts, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  icon?: IoniconName;
  iconRight?: IoniconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function variantStyles(colors: Palette) {
  return {
    primary: { bg: colors.primary, border: colors.primary, text: colors.onPrimary, spinner: colors.onPrimary },
    secondary: { bg: colors.surface, border: colors.lineStrong, text: colors.ink, spinner: colors.ink },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.inkSoft, spinner: colors.inkSoft },
    danger: { bg: colors.dangerSoft, border: colors.dangerSoft, text: colors.danger, spinner: colors.danger },
    dark: { bg: colors.ink, border: colors.ink, text: colors.bg, spinner: colors.bg },
  } as const;
}

// Target tattili ≥ 44 pt anche per i pulsanti piccoli (U5).
const SIZE_STYLES = {
  sm: { height: 44, paddingHorizontal: 15, fontSize: 13.5, iconSize: 16, gap: 6 },
  md: { height: 48, paddingHorizontal: 18, fontSize: 15, iconSize: 18, gap: 8 },
  lg: { height: 54, paddingHorizontal: 22, fontSize: 15.5, iconSize: 19, gap: 9 },
} as const;

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const palette = variantStyles(colors)[variant];
  const dims = SIZE_STYLES[size];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      disabled={inactive}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          minHeight: dims.height,
          paddingHorizontal: dims.paddingHorizontal,
          gap: dims.gap,
        },
        (variant === 'primary' || variant === 'dark') && !inactive && shadow.fab,
        fullWidth && styles.fullWidth,
        pressed && !inactive && styles.pressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.spinner} />
      ) : icon ? (
        <Ionicons name={icon} size={dims.iconSize} color={palette.text} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { color: palette.text, fontSize: dims.fontSize },
          !icon && !loading && iconRight ? { marginRight: 2 } : null,
        ]}
      >
        {title}
      </Text>
      {iconRight && !loading ? (
        <Ionicons name={iconRight} size={dims.iconSize} color={palette.text} />
      ) : null}
    </Pressable>
  );
}

export interface IconButtonProps {
  icon: IoniconName;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 44,
  iconSize = 20,
  color,
  backgroundColor,
  borderColor,
  disabled = false,
  style,
  testID,
}: IconButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={(event) => {
        event.stopPropagation?.();
        hapticLight();
        onPress();
      }}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: backgroundColor ?? colors.surface,
          borderColor: borderColor ?? colors.line,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={iconSize} color={color ?? colors.ink} />
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
      borderWidth: 1,
    },
    fullWidth: { alignSelf: 'stretch' },
    pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
    disabled: { opacity: 0.5 },
    label: {
      fontFamily: fonts.semibold,
      letterSpacing: 0.1,
    },
    iconButton: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
  });
