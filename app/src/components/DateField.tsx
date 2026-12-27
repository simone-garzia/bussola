import { Ionicons } from '@expo/vector-icons';
import {
  formatDateIt,
  monthNames,
  parseISODate,
  toISODate,
  todayISO,
  weekdayInitials,
} from '@bussola/core';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/lib/i18n';
import { Palette, fonts, radius, shadow, typography } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface DateFieldProps {
  label?: string;
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  allowClear?: boolean;
  optional?: boolean;
  testID?: string;
}

interface DayCell {
  key: string;
  day: number | null;
  iso: string | null;
}

function buildCells(year: number, month: number): DayCell[] {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // lunedì = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: DayCell[] = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push({ key: `b${i}`, day: null, iso: null });
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ key: `d${day}`, day, iso: toISODate(new Date(year, month, day)) });
  }
  while (cells.length % 7 !== 0) cells.push({ key: `e${cells.length}`, day: null, iso: null });
  return cells;
}

/** Campo data con calendario mensile integrato (nessuna dipendenza nativa, identico su web e mobile). */
export function DateField({ label, value, onChange, placeholder, allowClear = true, optional, testID }: DateFieldProps) {
  const { colors, type } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const placeholderText = placeholder ?? t('date.placeholder');
  const [open, setOpen] = useState(false);
  const initial = parseISODate(value) ?? new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  const today = todayISO();
  const cells = buildCells(viewYear, viewMonth);

  const openPicker = () => {
    const base = parseISODate(value) ?? new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const moveMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const pick = (iso: string | null) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {optional ? <Text style={styles.optional}>  · {t('common.optional')}</Text> : null}
        </Text>
      ) : null}
      <Pressable
        onPress={openPicker}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={
          label
            ? `${label}: ${value ? formatDateIt(value, locale) : t('date.ariaNone')}`
            : placeholderText
        }
        style={({ pressed }) => [styles.trigger, pressed && { borderColor: colors.primary }]}
      >
        <Ionicons name="calendar-outline" size={18} color={value ? colors.primary : colors.muted} />
        <Text style={[styles.triggerText, !value && styles.placeholder]} numberOfLines={1}>
          {value ? formatDateIt(value, locale) : placeholderText}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.muted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={t('date.closeCalendar')} />
          <View style={styles.card}>
            <View style={styles.calHeader}>
              <Pressable onPress={() => moveMonth(-1)} style={styles.navButton} accessibilityLabel={t('date.prevMonth')} testID="calendar-prev">
                <Ionicons name="chevron-back" size={20} color={colors.ink} />
              </Pressable>
              <Text style={styles.monthTitle}>
                {monthNames(locale)[viewMonth].charAt(0).toUpperCase() + monthNames(locale)[viewMonth].slice(1)} {viewYear}
              </Text>
              <Pressable onPress={() => moveMonth(1)} style={styles.navButton} accessibilityLabel={t('date.nextMonth')} testID="calendar-next">
                <Ionicons name="chevron-forward" size={20} color={colors.ink} />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {weekdayInitials(locale).map((letter, index) => (
                <Text key={`${letter}-${index}`} style={styles.weekday}>
                  {letter}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((cell) => {
                if (!cell.iso || !cell.day) return <View key={cell.key} style={styles.cell} />;
                const selected = cell.iso === value;
                const isToday = cell.iso === today;
                return (
                  <View key={cell.key} style={styles.cell}>
                    <Pressable
                      onPress={() => pick(cell.iso)}
                      testID={`calendar-day-${cell.iso}`}
                      accessibilityRole="button"
                      accessibilityLabel={formatDateIt(cell.iso, locale)}
                      style={[styles.dayButton, isToday && !selected && styles.dayToday, selected && styles.daySelected]}
                    >
                      <Text style={[styles.dayText, isToday && !selected && styles.dayTextToday, selected && styles.dayTextSelected]}>
                        {cell.day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={styles.footer}>
              <Pressable onPress={() => pick(today)} style={styles.footerButton} testID="calendar-today">
                <Ionicons name="today-outline" size={16} color={colors.teal} />
                <Text style={[styles.footerText, { color: colors.teal }]}>{t('date.today')}</Text>
              </Pressable>
              {allowClear && value ? (
                <Pressable onPress={() => pick(null)} style={styles.footerButton} testID="calendar-clear">
                  <Ionicons name="close-circle-outline" size={16} color={colors.danger} />
                  <Text style={[styles.footerText, { color: colors.danger }]}>{t('date.clear')}</Text>
                </Pressable>
              ) : (
                <View />
              )}
              <Pressable onPress={() => setOpen(false)} style={styles.footerButton} testID="calendar-close">
                <Text style={[styles.footerText, { color: colors.inkSoft }]}>{t('common.close')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors: Palette) => {
  const type = typography(colors);
  return StyleSheet.create({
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
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 13,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.inputBg,
  },
  triggerText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    color: colors.ink,
  },
  placeholder: { color: colors.muted, fontFamily: fonts.regular },
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 18,
    ...shadow.modal,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { ...type.h2, fontSize: 19 },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    ...type.caps,
    color: colors.muted,
    fontSize: 10.5,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.2857%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: { borderWidth: 1.5, borderColor: colors.primary },
  daySelected: { backgroundColor: colors.primary },
  dayText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.ink },
  dayTextToday: { color: colors.primary, fontFamily: fonts.semibold },
  dayTextSelected: { color: colors.onPrimary, fontFamily: fonts.semibold },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  footerText: { fontFamily: fonts.semibold, fontSize: 13.5 },
});
};
