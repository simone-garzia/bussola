import { Ionicons } from '@expo/vector-icons';
import { getTripStatus, matchesQuery, sortTrips, todayISO, type TripStatus } from '@bussola/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, type IoniconName } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TripCard } from '@/components/TripCard';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import type { TranslationKey } from '@/lib/translations';
import { colors, fonts, layout, radius, shadow, type } from '@/lib/theme';

type FilterKey = 'all' | TripStatus;

const FILTERS: { key: FilterKey; labelKey: TranslationKey }[] = [
  { key: 'all', labelKey: 'home.filter.all' },
  { key: 'upcoming', labelKey: 'home.filter.upcoming' },
  { key: 'ongoing', labelKey: 'home.filter.ongoing' },
  { key: 'draft', labelKey: 'home.filter.draft' },
  { key: 'past', labelKey: 'home.filter.past' },
];

const FEATURES: { icon: IoniconName; titleKey: TranslationKey; textKey: TranslationKey }[] = [
  { icon: 'albums-outline', titleKey: 'home.feature1.title', textKey: 'home.feature1.text' },
  { icon: 'document-attach-outline', titleKey: 'home.feature2.title', textKey: 'home.feature2.text' },
  { icon: 'sparkles-outline', titleKey: 'home.feature3.title', textKey: 'home.feature3.text' },
];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { hydrated, trips, loadDemoTrip } = useTrips();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [nowISO, setNowISO] = useState(todayISO);

  useFocusEffect(
    useCallback(() => {
      setNowISO(todayISO());
    }, []),
  );

  const sorted = useMemo(() => sortTrips(trips, nowISO), [trips, nowISO]);

  const counts = useMemo(() => {
    const base: Record<FilterKey, number> = { all: trips.length, upcoming: 0, ongoing: 0, draft: 0, past: 0 };
    for (const trip of trips) base[getTripStatus(trip, nowISO)] += 1;
    return base;
  }, [trips, nowISO]);

  const filtered = useMemo(
    () =>
      sorted.filter((trip) => {
        if (filter !== 'all' && getTripStatus(trip, nowISO) !== filter) return false;
        return matchesQuery(trip, query, locale);
      }),
    [sorted, filter, query, nowISO, locale],
  );

  const openDemo = () => {
    const id = loadDemoTrip(locale);
    router.push({ pathname: '/trip/[id]', params: { id } });
  };

  const hasFilters = filter !== 'all' || query.trim().length > 0;

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const header =
    trips.length === 0 ? (
      <View>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Ionicons name="compass" size={20} color={colors.white} />
            </View>
            <Text style={styles.brandName}>Bussola</Text>
          </View>
          <IconButton
            icon="settings-outline"
            onPress={() => router.push('/settings')}
            accessibilityLabel={t('home.settingsAria')}
            testID="open-settings"
          />
        </View>

        <View style={styles.welcome}>
          <LinearGradient colors={['#0E5C66', '#1F8E93']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.welcomeCard}>
            <Text style={styles.welcomeBigEmoji}>🧳</Text>
            <View style={styles.welcomeArt}>
              <View style={styles.artCircle}>
                <Ionicons name="airplane" size={34} color={colors.white} style={{ transform: [{ rotate: '-18deg' }] }} />
              </View>
              <View style={styles.artLine} />
              <View style={styles.artPin}>
                <Ionicons name="location" size={24} color="#F6C453" />
              </View>
            </View>
            <Text style={styles.welcomeTitle}>{t('home.welcomeTitle')}</Text>
            <Text style={styles.welcomeText}>{t('home.welcomeText')}</Text>
          </LinearGradient>

          <View style={styles.welcomeActions}>
            <Button
              title={t('home.createFirst')}
              icon="add"
              size="lg"
              fullWidth
              onPress={() => router.push('/trip/new')}
              testID="create-first-trip"
            />
            <Button
              title={t('home.tryDemo')}
              icon="sparkles-outline"
              variant="secondary"
              size="lg"
              fullWidth
              onPress={openDemo}
              testID="load-demo-empty"
            />
          </View>

          <View style={styles.features}>
            {FEATURES.map((feature) => (
              <View key={feature.titleKey} style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Ionicons name={feature.icon} size={21} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>{t(feature.titleKey)}</Text>
                  <Text style={styles.featureText}>{t(feature.textKey)}</Text>
                </View>
              </View>
            ))}
          </View>

          <Text style={styles.privacyNote}>{t('home.privacyNote')}</Text>
        </View>
      </View>
    ) : (
      <View>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Ionicons name="compass" size={20} color={colors.white} />
            </View>
            <Text style={styles.brandName}>Bussola</Text>
          </View>
          <IconButton
            icon="settings-outline"
            onPress={() => router.push('/settings')}
            accessibilityLabel={t('home.settingsAria')}
            testID="open-settings"
          />
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
          <Text style={styles.heroSub}>{t('home.heroSub')}</Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('home.searchPlaceholder')}
            placeholderTextColor="#A2ACAF"
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            testID="search-input"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel={t('home.clearSearchAria')} testID="clear-search">
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((item) => (
            <Chip
              key={item.key}
              label={t(item.labelKey)}
              count={counts[item.key]}
              selected={filter === item.key}
              onPress={() => setFilter(item.key)}
              testID={`filter-${item.key}`}
            />
          ))}
        </ScrollView>

        <Text style={styles.listHeading}>
          {hasFilters
            ? filtered.length === 1
              ? t('home.resultsOne', { count: 1 })
              : t('home.resultsMany', { count: filtered.length })
            : t('home.yourTrips')}
        </Text>
      </View>
    );

  const emptyFiltered = (
    <View style={styles.noResults}>
      <View style={styles.noResultsIcon}>
        <Ionicons name="search-outline" size={26} color={colors.muted} />
      </View>
      <Text style={styles.noResultsTitle}>{t('home.noResultsTitle')}</Text>
      <Text style={styles.noResultsText}>{t('home.noResultsText')}</Text>
      <Button
        title={t('home.resetFilters')}
        variant="secondary"
        size="sm"
        icon="refresh-outline"
        onPress={() => {
          setFilter('all');
          setQuery('');
        }}
        testID="reset-filters"
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.column}>
        <FlatList
          data={trips.length === 0 ? [] : filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <TripCard trip={item} />}
          ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
          ListHeaderComponent={header}
          ListEmptyComponent={trips.length === 0 ? undefined : emptyFiltered}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: (trips.length > 0 ? 104 : 36) + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />

        {trips.length > 0 ? (
          <Pressable
            onPress={() => router.push('/trip/new')}
            testID="new-trip-fab"
            accessibilityRole="button"
            accessibilityLabel={t('home.newTrip')}
            style={({ pressed }) => [
              styles.fab,
              shadow.fab,
              { bottom: insets.bottom + 18 },
              pressed && styles.fabPressed,
            ]}
          >
            <Ionicons name="add" size={22} color={colors.white} />
            <Text style={styles.fabText}>{t('home.newTrip')}</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: layout.gutter, paddingTop: 8 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  brandName: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    color: colors.ink,
    letterSpacing: -0.2,
  },
  hero: { marginBottom: 16 },
  heroTitle: { ...type.h1, fontSize: 30, lineHeight: 35 },
  heroSub: { ...type.body, marginTop: 6, maxWidth: 440, color: colors.inkSoft },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 13,
    height: 48,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    color: colors.ink,
    paddingVertical: 10,
  },
  filterScroll: { marginHorizontal: -layout.gutter, marginBottom: 6 },
  filterRow: { paddingHorizontal: layout.gutter, gap: 8 },
  listHeading: { ...type.caps, marginTop: 14, marginBottom: 12, color: colors.inkSoft },
  noResults: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  noResultsIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  noResultsTitle: { ...type.h3 },
  noResultsText: { ...type.small, textAlign: 'center', marginBottom: 8 },

  welcome: { gap: 18 },
  welcomeCard: {
    borderRadius: radius.xl,
    padding: 22,
    overflow: 'hidden',
    minHeight: 250,
    justifyContent: 'flex-end',
  },
  welcomeBigEmoji: {
    position: 'absolute',
    right: -12,
    top: -18,
    fontSize: 120,
    opacity: 0.14,
    transform: [{ rotate: '10deg' }],
  },
  welcomeArt: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
    alignSelf: 'flex-start',
  },
  artCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artLine: {
    width: 76,
    marginHorizontal: 8,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.6)',
  },
  artPin: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 31,
    lineHeight: 36,
    color: colors.white,
    letterSpacing: -0.4,
    maxWidth: 300,
  },
  welcomeText: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 21.5,
    color: 'rgba(255,255,255,0.86)',
    marginTop: 10,
    maxWidth: 460,
  },
  welcomeActions: { gap: 10 },
  features: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 16,
  },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { ...type.title, marginBottom: 2 },
  featureText: { ...type.small, lineHeight: 19 },
  privacyNote: { ...type.small, color: colors.muted, textAlign: 'center', paddingHorizontal: 8 },

  fab: {
    position: 'absolute',
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 52,
    paddingLeft: 14,
    paddingRight: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  fabPressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
  fabText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.white, letterSpacing: 0.1 },
});
