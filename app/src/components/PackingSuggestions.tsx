import { Ionicons } from '@expo/vector-icons';
import {
  PACKING_CATEGORIES,
  isValidISODate,
  suggestPackingItems,
  weatherPackingExtras,
  type PackingCategoryId,
  type PackingSuggestion,
  type Section,
  type Trip,
} from '@bussola/core';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { useWeather } from '@/components/WeatherCard';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

/**
 * Lista predefinita della valigia: suggerimenti statici (offline, gratuiti)
 * filtrati per categoria e aggiungibili con un tocco. Gli elementi già presenti
 * (per catalogId o titolo) non vengono riproposti.
 */
export function PackingSuggestions({ trip, section }: { trip: Trip; section: Section }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const { addItem } = useTrips();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<PackingCategoryId | 'all'>('all');
  const destination = trip.destination.trim();
  // Meteo della destinazione (F9): propone capi extra se piove, fa freddo o fa molto caldo.
  const weather = useWeather(destination, locale);
  const weatherExtras = useMemo(() => {
    if (weather.days.length === 0) return [];
    const inTrip = weather.days.filter(
      (d) =>
        (!isValidISODate(trip.startDate) || d.date >= trip.startDate) &&
        (!isValidISODate(trip.endDate) || d.date <= trip.endDate),
    );
    return weatherPackingExtras(inTrip.length > 0 ? inTrip : weather.days.slice(0, 5), locale, trip.travelers ?? 1);
  }, [weather.days, trip.startDate, trip.endDate, trip.travelers, locale]);

  const suggestions = useMemo(() => suggestPackingItems(trip, locale), [trip, locale]);
  const existingCatalog = useMemo(() => new Set(section.items.map((item) => item.catalogId).filter(Boolean)), [section.items]);
  const existingTitles = useMemo(
    () => new Set(section.items.map((item) => item.title.trim().toLocaleLowerCase('it-IT'))),
    [section.items],
  );
  const isAdded = (suggestion: PackingSuggestion) =>
    existingCatalog.has(suggestion.catalogId) || existingTitles.has(suggestion.title.trim().toLocaleLowerCase('it-IT'));

  const remaining = suggestions.filter((suggestion) => !isAdded(suggestion));
  const countByCategory = new Map<PackingCategoryId, number>();
  for (const suggestion of remaining) {
    countByCategory.set(suggestion.categoryId, (countByCategory.get(suggestion.categoryId) ?? 0) + 1);
  }
  const categories = PACKING_CATEGORIES.filter((cat) => (countByCategory.get(cat.id) ?? 0) > 0);
  const effectiveCategory: PackingCategoryId | 'all' =
    category !== 'all' && !countByCategory.has(category) ? 'all' : category;
  const visible = effectiveCategory === 'all' ? remaining : remaining.filter((suggestion) => suggestion.categoryId === effectiveCategory);

  const add = (suggestion: PackingSuggestion) => {
    addItem(trip.id, section.id, {
      title: suggestion.title,
      fields: {
        category: suggestion.category,
        ...(suggestion.qty ? { qty: suggestion.qty } : {}),
      },
      catalogId: suggestion.catalogId,
    });
  };

  const addAll = () => {
    for (const suggestion of visible) add(suggestion);
  };

  const pendingWeatherExtras = weatherExtras.filter((extra) => !isAdded(extra));

  return (
    <View style={styles.card} testID="packing-suggestions">
      <Pressable
        onPress={() => setOpen((prev) => !prev)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t('packing.title')}
        testID="packing-suggestions-toggle"
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.8 }]}
      >
        <View style={styles.iconBubble}>
          <Ionicons name="bag-check-outline" size={18} color={colors.teal} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t('packing.title')}</Text>
          <Text style={styles.subtitle}>
            {destination
              ? t('packing.subtitle', { destination })
              : t('packing.subtitleGeneric')}
            {remaining.length > 0 ? ` · ${t('packing.remaining', { count: remaining.length })}` : ''}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>

      {open ? (
        <View style={styles.body}>
          {pendingWeatherExtras.length > 0 ? (
            <View style={styles.weatherBox} testID="packing-weather">
              <View style={styles.weatherHead}>
                <Ionicons name="rainy-outline" size={16} color={colors.teal} />
                <Text style={styles.weatherTitle}>{t('packing.weatherTitle')}</Text>
                <Text style={styles.weatherHint} numberOfLines={1}>
                  {t('packing.weatherHint', { destination })}
                </Text>
              </View>
              <View style={styles.weatherItems}>
                {pendingWeatherExtras.map((extra) => (
                  <Pressable
                    key={extra.catalogId}
                    onPress={() => add(extra)}
                    accessibilityRole="button"
                    accessibilityLabel={t('packing.weatherAria', { title: extra.title })}
                    testID={`packing-weather-add-${extra.catalogId}`}
                    style={({ pressed }) => [styles.weatherChip, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="add-circle-outline" size={15} color={colors.teal} />
                    <Text style={styles.weatherChipText}>
                      {extra.title}
                      {extra.qty ? ` ×${extra.qty}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {remaining.length === 0 ? (
            <Text style={styles.doneText}>{t('packing.done')}</Text>
          ) : (
            <>
              <View style={styles.pillRow}>
                <PackingPill
                  label={t('packing.allCategories')}
                  count={remaining.length}
                  selected={effectiveCategory === 'all'}
                  onPress={() => setCategory('all')}
                  testID="packing-cat-all"
                />
                {categories.map((cat) => (
                  <PackingPill
                    key={cat.id}
                    label={`${cat.emoji} ${locale === 'en' ? cat.en : cat.it}`}
                    count={countByCategory.get(cat.id) ?? 0}
                    selected={effectiveCategory === cat.id}
                    onPress={() => setCategory(cat.id)}
                    testID={`packing-cat-${cat.id}`}
                  />
                ))}
              </View>

              <View style={styles.addAllRow}>
                <Button
                  title={t('packing.addAll', { count: visible.length })}
                  icon="add-circle-outline"
                  size="sm"
                  variant="secondary"
                  onPress={addAll}
                  testID="packing-add-all"
                />
                <Text style={styles.hint}>{t('packing.hint')}</Text>
              </View>

              <View style={styles.rows}>
                {visible.map((suggestion) => (
                  <View key={suggestion.catalogId} style={styles.row} testID={`packing-row-${suggestion.catalogId}`}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{suggestion.title}</Text>
                      <Text style={styles.rowMeta}>
                        {suggestion.category}
                        {suggestion.qty ? ` · × ${suggestion.qty}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => add(suggestion)}
                      accessibilityRole="button"
                      accessibilityLabel={t('packing.add', { name: suggestion.title })}
                      testID={`packing-add-${suggestion.catalogId}`}
                      hitSlop={6}
                      style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
                    >
                      <Ionicons name="add" size={17} color={colors.onPrimary} />
                      <Text style={styles.addBtnText}>{t('suggest.add')}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

function PackingPill({
  label,
  count,
  selected,
  onPress,
  testID,
}: {
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={testID}
      style={({ pressed }) => [styles.pill, selected && styles.pillSelected, pressed && { opacity: 0.75 }]}
    >
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
        {label} · {count}
      </Text>
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14 },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.semibold, fontSize: 15.5, color: colors.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft, marginTop: 2 },
  body: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 12, gap: 11, borderTopWidth: 1, borderTopColor: colors.line },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft },
  pillTextSelected: { color: colors.bg },
  addAllRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  hint: { flex: 1, minWidth: 140, fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.muted },
  rows: { gap: 7 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.ink },
  rowMeta: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  addBtnText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.onPrimary },
  doneText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.inkSoft, paddingVertical: 4 },
  weatherBox: {
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    padding: 11,
    gap: 8,
  },
  weatherHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weatherTitle: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.ink },
  weatherHint: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, textAlign: 'right' },
  weatherItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  weatherChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  weatherChipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.ink },
});
