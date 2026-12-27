import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import type { IoniconName } from './Button';
import { useI18n } from '@/lib/i18n';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  leadingIcon?: IoniconName;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, hint, error, optional, leadingIcon, containerStyle, inputStyle, multiline, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  const { t } = useI18n();
  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {optional ? <Text style={styles.optional}>  · {t('common.optional')}</Text> : null}
        </Text>
      ) : null}
      <View
        style={[
          styles.box,
          multiline && styles.boxMultiline,
          focused && styles.boxFocused,
          error ? styles.boxError : null,
        ]}
      >
        {leadingIcon ? (
          <Ionicons name={leadingIcon} size={18} color={focused ? colors.primary : colors.muted} style={styles.leading} />
        ) : null}
        <TextInput
          ref={ref}
          {...rest}
          multiline={multiline}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            webInputReset,
            multiline && styles.inputMultiline,
            leadingIcon ? { paddingLeft: 0 } : null,
            inputStyle,
          ]}
        />
      </View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

// Su web togliamo l'outline azzurro di default: il bordo del campo evidenzia già il focus.
const webInputReset = { outlineStyle: 'none' } as unknown as TextStyle;

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  wrap: { gap: 6 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.inkSoft,
    letterSpacing: 0.2,
  },
  optional: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    letterSpacing: 0,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  boxMultiline: {
    alignItems: 'flex-start',
    paddingVertical: 4,
    minHeight: 112,
  },
  boxFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.inputBg,
  },
  boxError: {
    borderColor: colors.danger,
  },
  leading: { marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  inputMultiline: {
    minHeight: 100,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.muted,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.danger,
  },
});
