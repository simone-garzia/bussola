import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IconButton, type IoniconName } from './Button';
import { useI18n } from '@/lib/i18n';
import { fonts, spacing, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onClose?: () => void;
  closeIcon?: IoniconName;
  closeLabel?: string;
  right?: ReactNode;
}

/** Intestazione per schermate modali: pulsante chiudi + titolo + azione a destra. */
export function AppHeader({ title, subtitle, onClose, closeIcon = 'close', closeLabel, right }: AppHeaderProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  const label = closeLabel ?? t('common.close');
  return (
    <View style={styles.row}>
      {onClose ? (
        <IconButton icon={closeIcon} onPress={onClose} accessibilityLabel={label} style={styles.close} />
      ) : null}
      <View style={styles.titles}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  close: { marginTop: 2 },
  titles: { flex: 1, minWidth: 0 },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    lineHeight: 33,
    color: colors.ink,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    marginTop: 2,
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
