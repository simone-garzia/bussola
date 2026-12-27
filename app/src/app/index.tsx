import { Ionicons } from '@expo/vector-icons';
import {
  collectAgendaEvents,
  getTripStatus,
  matchesQuery,
  nextAgendaEvent,
  sortTrips,
  todayISO,
  type Trip,
  type TripStatus,
} from '@bussola/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { Onboarding } from '@/components/Onboarding';
import { HomeSkeleton } from '@/components/Skeleton';
import { TripCard } from '@/components/TripCard';
import { hapticLight } from '@/lib/haptics';
import { useI18n } from '@/lib/i18n';
import { isOnboardingSeen, setOnboardingSeen } from '@/lib/settings';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, shadow, spacing, type Palette, typography } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { TranslationKey } from '@/lib/translations';
import { useResponsive } from '@/lib/useResponsive';
import { missingPrepCount } from '@/lib/tripInsights';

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
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { maxWidth, homeColumns } = useResponsive();
  const { locale, t } = useI18n();
  const { hydrated, trips, loadDemoTrip } = useTrips();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [nowISO, setNowISO] = useState(todayISO);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useFocusEffect(
    useCallback(() => {
      setNowISO(todayISO());
    }, []),
  );

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    isOnboardingSeen().then((seen) => {
      if (!cancelled) setOnboarded(seen);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  const finishOnboarding = useCallback(() => {
    setOnboarded(true);
    void setOnboardingSeen(true);
  }, []);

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

  const openSettings = () => router.push('/settings');
  const openDemo = () => {
    finishOnboarding();
    const id = loadDemoTrip(locale);
    router.push({ pathname: '/trip/[id]', params: { id } });
  };
  const openCreate = () => {
    finishOnboarding();
    router.push('/trip/new');
  };

  const hasFilters = filter !== 'all' || query.trim().length > 0;
  const ongoingTrip: Trip | null = useMemo(() => {
    if (hasFilters) return null;
    return trips.find((trip) => getTripStatus(trip, nowISO) === 'ongoing') ?? null;
  }, [trips, nowISO, hasFilters]);
  const ongoingNext = useMemo(() => {
    if (!ongoingTrip) return null;
    return nextAgendaEvent(collectAgendaEvents(ongoingTrip, locale), new Date());
  }, [ongoingTrip, locale]);
  const ongoingMissing = ongoingTrip ? missingPrepCount(ongoingTrip, locale) : 0;

  if (!hydrated || onboarded === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={[styles.column, { maxWidth }]}>
          <View style={styles.listContent}>
            <HomeSkeleton />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!onboarded && trips.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Onboarding onSkip={finishOnboarding} onCreate={openCreate} onDemo={openDemo} />
      </SafeAreaView>
    );
  }

  // Il viaggio in corso è già in evidenza sopra l'elenco: evitiamo di ripeterlo sotto.
  const listData = ongoingTrip ? filtered.filter((trip) => trip.id !== ongoingTrip.id) : filtered;

  const brandBar = (
    <View style={styles.topBar}>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Ionicons name="compass" size={20} color={colors.onPrimary} />
        </View>
        <Text style={styles.brandName}>Bussola</Text>
      </View>
      <IconButton
        icon="settings-outline"
        onPress={openSettings}
        accessibilityLabel={t('home.settingsAria')}
        testID="open-settings"
      />
    </View>
  );

  const emptyTrips = trips.length === 0;
  if (emptyTrips) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={[styles.column, { maxWidth }]}>
          <ScrollView contentContainerStyle={[styles.emptyContent, { paddingBottom: insets.bottom + 36 }]} showsVerticalScrollIndicator={false}>
            {brandBar}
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
                <Button title={t('home.createFirst')} icon="add" size="lg" fullWidth onPress={openCreate} testID="create-first-trip" />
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
          </ScrollView>
        </View>
      </SafeAreaView>
    );
  }

  const listHeader = (
    <View>
      {ongoingTrip ? (
        <View style={[styles.ongoingCard, shadow.card]}>
          <View style={styles.ongoingTop}>
            <View style={[styles.ongoingEmojiWrap, { backgroundColor: colors.primarySoft }]}>
              <Text style={styles.ongoingEmoji}>{ongoingTrip.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ongoingCaps}>{t('home.ongoingTitle')}</Text>
              <Text style={styles.ongoingName} numberOfLines={1}>{ongoingTrip.name}</Text>
            </View>
            {ongoingMissing > 0 ? (
              <View style={styles.ongoingBadge}>
                <Text style={styles.ongoingBadgeText}>
                  {ongoingMissing === 1 ? t('home.missingOne') : t('home.missingMany', { count: ongoingMissing })}
                </Text>
              </View>
            ) : (
              <View style={[styles.ongoingBadge, { backgroundColor: colors.successSoft }]}>
                <Text style={[styles.ongoingBadgeText, { color: colors.success }]}>{t('home.allReady')}</Text>
              </View>
            )}
          </View>
          <View style={styles.ongoingNextRow}>
            <Ionicons name="time-outline" size={16} color={colors.primary} />
            <Text style={styles.ongoingNextText} numberOfLines={2}>
              {ongoingNext
                ? ongoingNext.event.time
                  ? t('home.nextEventTime', { title: ongoingNext.event.title, time: ongoingNext.event.time })
                  : t('home.nextEvent', { title: ongoingNext.event.title })
                : t('home.noMoreEvents')}
            </Text>
          </View>
          <View style={styles.ongoingActions}>
            <Button
              title={t('home.openToday')}
              icon="today-outline"
              onPress={() => router.push({ pathname: '/trip/[id]/today', params: { id: ongoingTrip.id } })}
              style={{ flex: 1 }}
              testID="home-open-today"
            />
            <Button
              title={t('trip.open')}
              iconRight="chevron-forward"
              variant="secondary"
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: ongoingTrip.id } })}
              style={{ flex: 1 }}
              testID="home-open-ongoing"
            />
          </View>
        </View>
      ) : null}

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
      <View style={[styles.column, { maxWidth }]}>
        {/* Intestazione, ricerca e filtri restano fissi in alto (U2). */}
        <View style={styles.stickyTop}>
          {brandBar}
          <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
          <Text style={styles.heroSub}>{t('home.heroSub')}</Text>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
              testID="search-input"
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={t('home.clearSearchAria')} testID="clear-search">
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
            {FILTERS.map((item) => (
              <Chip
                key={item.key}
                label={t(item.labelKey)}
                count={counts[item.key]}
                selected={filter === item.key}
                onPress={() => {
                  hapticLight();
                  setFilter(item.key);
                }}
                testID={`filter-${item.key}`}
              />
            ))}
          </ScrollView>
        </View>

        <FlatList
          key={`cols-${homeColumns}`}
          data={listData}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={homeColumns > 1 ? styles.gridItem : undefined}>
              <TripCard trip={item} />
            </View>
          )}
          numColumns={homeColumns}
          columnWrapperStyle={homeColumns > 1 ? styles.gridRow : undefined}
          ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listData.length === 0 && (hasFilters || !ongoingTrip) ? emptyFiltered : undefined}
          contentContainerStyle={[styles.listContent, { paddingBottom: 104 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />

        <Pressable
          onPress={openCreate}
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
          <Ionicons name="add" size={22} color={colors.onPrimary} />
          <Text style={styles.fabText}>{t('home.newTrip')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) => {
  const type = typography(colors);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    listContent: { paddingHorizontal: layout.gutter, paddingTop: 8 },
    emptyContent: { paddingHorizontal: layout.gutter, paddingTop: 8 },
    stickyTop: { paddingHorizontal: layout.gutter, paddingTop: 8, paddingBottom: 4, backgroundColor: colors.bg },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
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
    heroTitle: { ...type.h1, fontSize: 27, lineHeight: 32 },
    heroSub: { ...type.small, marginTop: 3, marginBottom: 10, maxWidth: 460 },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 13,
      minHeight: 48,
      marginBottom: 10,
    },
    searchInput: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: 14.5,
      color: colors.ink,
      paddingVertical: 10,
    },
    filterScroll: { marginHorizontal: -layout.gutter, marginBottom: 2 },
    filterRow: { paddingHorizontal: layout.gutter, gap: 8, paddingBottom: 4 },
    listHeading: { ...type.caps, marginTop: 8, marginBottom: 12, color: colors.inkSoft },

    ongoingCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 15,
      gap: 11,
      marginBottom: 16,
    },
    ongoingTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    ongoingEmojiWrap: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    ongoingEmoji: { fontSize: 24, lineHeight: 30 },
    ongoingCaps: {
      fontFamily: fonts.semibold,
      fontSize: 10.5,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.primary,
    },
    ongoingName: { fontFamily: fonts.displayBold, fontSize: 19, lineHeight: 24, color: colors.ink },
    ongoingBadge: {
      backgroundColor: colors.goldSoft,
      borderRadius: radius.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
      maxWidth: 130,
    },
    ongoingBadgeText: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.gold },
    ongoingNextRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: colors.bg,
      borderRadius: radius.md,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },
    ongoingNextText: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
    ongoingActions: { flexDirection: 'row', gap: 8 },

    gridRow: { gap: 16 },
    gridItem: { flex: 1 },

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
    fabText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onPrimary, letterSpacing: 0.1 },
  });
};
