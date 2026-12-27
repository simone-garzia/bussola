import { Ionicons } from '@expo/vector-icons';
import {
  collectAgendaEvents,
  daysBetween,
  formatDateIt,
  formatDateRange,
  getTripStatusInfo,
  groupEventsByDate,
  nextAgendaEvent,
  sortAgendaEvents,
  todayISO,
  tripDateList,
  type AgendaEvent,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { EventCard } from '@/components/EventCard';
import { WeatherCard } from '@/components/WeatherCard';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import { missingPrep } from '@/lib/tripInsights';

function relativeLabel(minutesUntil: number, t: ReturnType<typeof useI18n>['t']): string {
  if (minutesUntil <= 0) return t('today.inProgress');
  if (minutesUntil < 60) return t('today.inMinutes', { minutes: Math.round(minutesUntil) });
  const hours = Math.floor(minutesUntil / 60);
  const mins = Math.round(minutesUntil % 60);
  return t('today.inHours', { hours, minutes: mins });
}

export default function TodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { hydrated, getTrip } = useTrips();
  const trip = getTrip(tripId);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: tripId } });
  };

  if (!hydrated || !trip) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('today.title')} onClose={goBack} />
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('trip.notFoundTitle')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </View>
    );
  }

  return <TodayBody trip={trip} insetsBottom={insets.bottom} />;
}

function TodayBody({ trip, insetsBottom }: { trip: Trip; insetsBottom: number }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const now = useMemo(() => new Date(), []);
  const today = todayISO(now);
  const status = getTripStatusInfo(trip, today, locale);
  const events = useMemo(() => sortAgendaEvents(collectAgendaEvents(trip, locale)), [trip, locale]);
  const byDate = useMemo(() => groupEventsByDate(events), [events]);
  const todayEvents = byDate[today] ?? [];
  const nextToday = useMemo(() => nextAgendaEvent(todayEvents, now), [todayEvents, now]);
  const nextOverall = useMemo(() => nextAgendaEvent(events, now), [events, now]);
  const nextEvent = nextToday ?? nextOverall;
  const days = useMemo(() => tripDateList(trip, events), [trip, events]);
  const upcomingAfterToday = useMemo(
    () => events.filter((e) => e.date > today).slice(0, 4),
    [events, today],
  );
  const missing = useMemo(() => missingPrep(trip, locale), [trip, locale]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: trip.id } });
  };
  const openPlan = () => router.push({ pathname: '/trip/[id]/plan', params: { id: trip.id } });
  const openMap = (day?: string) =>
    router.push({ pathname: '/trip/[id]/map', params: day ? { id: trip.id, day } : { id: trip.id } });
  const openItem = (sectionId: string, itemId: string) =>
    router.push({ pathname: '/trip/[id]/item', params: { id: trip.id, sectionId, itemId } });
  const openEdit = () => router.push({ pathname: '/trip/[id]/edit', params: { id: trip.id } });

  const isOngoing = status.status === 'ongoing';
  const isUpcoming = status.status === 'upcoming';
  const isPast = status.status === 'past';
  const daysToStart = trip.startDate ? daysBetween(today, trip.startDate) : null;
  const dayNumber =
    trip.startDate && isOngoing ? daysBetween(trip.startDate, today) + 1 : 0;
  const totalDays = days.length;

  let subtitle = status.detail;
  if (isOngoing && dayNumber > 0 && totalDays > 0) {
    subtitle = t('today.subtitleDuring', { day: dayNumber, total: totalDays, date: formatDateIt(today, locale) });
  } else if (isUpcoming && daysToStart !== null) {
    subtitle = daysToStart <= 0 ? t('today.subtitleToday') : daysToStart === 1 ? t('today.subtitleOne') : t('today.subtitleBefore', { days: daysToStart });
  } else if (isPast) {
    subtitle = t('today.subtitleAfter');
  }

  const weatherDates = isOngoing ? [today] : isUpcoming && trip.startDate ? [trip.startDate] : [];
  const showWeather = !isPast && trip.destination.trim().length >= 2;

  const nextCard = nextEvent ? (
    <View style={styles.nextWrap}>
      <View style={styles.nextHead}>
        <Text style={styles.sectionCaps}>{t('today.nextTitle')}</Text>
        <View style={styles.countdownPill}>
          <Ionicons name="time-outline" size={13} color={colors.primary} />
          <Text style={styles.countdownText}>
            {nextEvent.event.date !== today ? `${formatDateIt(nextEvent.event.date, locale)} · ` : ''}
            {relativeLabel(nextEvent.minutesUntil, t)}
          </Text>
        </View>
      </View>
      <EventCard
        event={nextEvent.event}
        locale={locale}
        highlight
        onPress={() => openItem(nextEvent.event.sectionId, nextEvent.event.itemId)}
      />
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <View style={styles.column}>
        <AppHeader title={t('today.title')} subtitle={trip.name} onClose={goBack} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insetsBottom + 36 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroRow}>
            <View style={[styles.heroPill, { backgroundColor: colors.primarySoft }]}>
              <Text style={styles.heroEmoji}>{trip.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>{subtitle}</Text>
              <Text style={styles.heroSub} numberOfLines={1}>
                {formatDateRange(trip.startDate, trip.endDate, locale)}
                {trip.destination ? ` · ${trip.destination}` : ''}
              </Text>
            </View>
          </View>

          {isUpcoming && daysToStart !== null && daysToStart >= 0 ? (
            <View style={[styles.countdownCard, shadow.card]}>
              <View style={styles.countdownBig}>
                <Text style={styles.countdownNumber}>{daysToStart}</Text>
                <Text style={styles.countdownLabel}>{daysToStart === 1 ? 'giorno' : t('today.daysToGo')}</Text>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.countdownTitle}>
                  {daysToStart === 0 ? t('today.subtitleToday') : t('today.countdown')}
                </Text>
                <Text style={styles.countdownSub}>
                  {trip.startDate ? formatDateIt(trip.startDate, locale) : ''}
                  {trip.endDate ? ` → ${formatDateIt(trip.endDate, locale)}` : ''}
                </Text>
              </View>
            </View>
          ) : null}

          {showWeather ? <WeatherCard destination={trip.destination} dates={weatherDates} compact /> : null}

          {isOngoing ? (
            <>
              {nextCard}
              <Text style={styles.sectionCaps}>{t('today.todayList')}</Text>
              {todayEvents.length === 0 ? (
                <View style={styles.infoCard}>
                  <Text style={styles.infoText}>{t('today.noEventsToday')}</Text>
                </View>
              ) : (
                <View style={styles.list}>
                  {todayEvents.map((event) => (
                    <EventCard
                      key={event.key}
                      event={event}
                      locale={locale}
                      highlight={nextToday?.event.key === event.key}
                      onPress={() => openItem(event.sectionId, event.itemId)}
                    />
                  ))}
                </View>
              )}
              {upcomingAfterToday.length > 0 ? (
                <>
                  <Text style={styles.sectionCaps}>{t('today.upcomingList')}</Text>
                  <View style={styles.list}>
                    {upcomingAfterToday.map((event) => (
                      <View key={event.key}>
                        <Text style={styles.dayMini}>{formatDateIt(event.date, locale)}</Text>
                        <EventCard event={event} locale={locale} onPress={() => openItem(event.sectionId, event.itemId)} />
                      </View>
                    ))}
                  </View>
                </>
              ) : null}
            </>
          ) : null}

          {isUpcoming ? (
            <>
              {missing.length === 0 ? (
                <View style={[styles.infoCard, { borderColor: colors.success }]}>
                  <Text style={[styles.infoText, { color: colors.success }]}>{t('today.missingAllDone')}</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.sectionCaps}>{t('today.missingTitle')}</Text>
                  <View style={styles.missingCard}>
                    {missing.slice(0, 8).map((entry, index) => (
                      <Pressable
                        key={entry.id}
                        onPress={() => {
                          if (entry.sectionId && entry.itemId) openItem(entry.sectionId, entry.itemId);
                          else openEdit();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={t(entry.key, entry.params)}
                        style={({ pressed }) => [styles.missingRow, index > 0 && styles.missingRowBorder, pressed && { opacity: 0.7 }]}
                      >
                        <Ionicons name="ellipse-outline" size={15} color={colors.gold} />
                        <Text style={styles.missingText}>{t(entry.key, entry.params)}</Text>
                        <Ionicons name="chevron-forward" size={15} color={colors.muted} />
                      </Pressable>
                    ))}
                    {missing.length > 8 ? (
                      <Text style={styles.moreText}>+{missing.length - 8}</Text>
                    ) : null}
                  </View>
                </>
              )}
              {nextCard}
            </>
          ) : null}

          {isPast ? (
            <View style={styles.infoCard}>
              <Text style={styles.infoText}>{t('today.subtitleAfter')} · {formatDateRange(trip.startDate, trip.endDate, locale)}</Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <Button
              title={t('today.addPlan')}
              icon="list-outline"
              variant="secondary"
              onPress={openPlan}
              style={styles.actionGrow}
              testID="today-open-plan"
            />
            {!isPast ? (
              <Button
                title={t('today.openMap')}
                icon="map-outline"
                onPress={() => openMap(isOngoing ? today : trip.startDate ?? undefined)}
                style={styles.actionGrow}
                testID="today-open-map"
              />
            ) : null}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    scroll: { flex: 1 },
    content: { paddingHorizontal: layout.gutter, paddingTop: 6, gap: 14 },
    empty: { alignItems: 'center', padding: 30, gap: 12 },
    emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },

    heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heroPill: { width: 54, height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    heroEmoji: { fontSize: 28, lineHeight: 34 },
    heroTitle: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 25, color: colors.ink },
    heroSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft, marginTop: 2 },

    countdownCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 18,
    },
    countdownBig: {
      minWidth: 84,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.lg,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
    },
    countdownNumber: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 44, color: colors.primary },
    countdownLabel: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.8 },
    countdownTitle: { fontFamily: fonts.semibold, fontSize: 15.5, color: colors.ink },
    countdownSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.inkSoft },

    sectionCaps: {
      fontFamily: fonts.semibold,
      fontSize: 11.5,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: colors.muted,
      marginTop: 4,
    },
    nextWrap: { gap: 8 },
    nextHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    countdownPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    countdownText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primary },
    list: { gap: 9 },
    dayMini: { fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft, marginBottom: 4, marginLeft: 2 },
    infoCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 14,
    },
    infoText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
    missingCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 12,
    },
    missingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 12, minHeight: 46 },
    missingRowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
    missingText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 18.5, color: colors.ink },
    moreText: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted, paddingVertical: 8 },
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
    actionGrow: { flexGrow: 1, flexBasis: 160 },
  });
