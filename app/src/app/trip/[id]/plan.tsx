import { Ionicons } from '@expo/vector-icons';
import {
  collectAgendaEvents,
  estimateRoute,
  formatDateIt,
  formatDistance,
  formatRouteEstimate,
  groupEventsByDate,
  timeToMinutes,
  todayISO,
  tripDateList,
  weekdayIt,
  type AgendaEvent,
  type Locale,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { EventCard } from '@/components/EventCard';
import { WeatherCard } from '@/components/WeatherCard';
import { notify } from '@/lib/confirm';
import { exportTripIcs, shareTrip } from '@/lib/export';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

function shortWeekday(iso: string, locale: Locale): string {
  const name = weekdayIt(iso, locale);
  return name.slice(0, 3);
}

interface DayLeg {
  label: string;
  fromKey: string;
}

/** Calcola i tempi di percorrenza a piedi tra eventi consecutivi geolocalizzati. */
function computeLegs(events: AgendaEvent[], locale: Locale): { legs: Map<string, string>; totalMeters: number; maxLeg: number } {
  const legs = new Map<string, string>();
  let totalMeters = 0;
  let maxLeg = 0;
  let prev: AgendaEvent | null = null;
  for (const event of events) {
    if (!event.geo) continue;
    if (prev?.geo) {
      const estimate = estimateRoute(prev.geo, event.geo, 'walking');
      totalMeters += estimate.distanceMeters;
      maxLeg = Math.max(maxLeg, estimate.distanceMeters);
      legs.set(event.key, formatRouteEstimate(estimate, 'walking', locale));
    }
    prev = event;
  }
  return { legs, totalMeters, maxLeg };
}

export default function TripPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; day?: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { t } = useI18n();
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
          <AppHeader title={t('plan.title')} onClose={goBack} />
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('trip.notFoundTitle')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </View>
    );
  }

  return <PlanBody trip={trip} initialDay={typeof params.day === 'string' ? params.day : undefined} insetsBottom={insets.bottom} />;
}

function PlanBody({ trip, initialDay, insetsBottom }: { trip: Trip; initialDay?: string; insetsBottom: number }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const today = todayISO();
  const events = useMemo(() => collectAgendaEvents(trip, locale), [trip, locale]);
  const byDate = useMemo(() => groupEventsByDate(events), [events]);
  const dates = useMemo(() => tripDateList(trip, events), [trip, events]);
  const startDate = trip.startDate && dates.includes(trip.startDate) ? trip.startDate : dates[0];
  const defaultDay = initialDay && dates.includes(initialDay) ? initialDay : dates.includes(today) ? today : startDate;
  const [selectedDay, setSelectedDay] = useState<string | undefined>(defaultDay);
  const day = selectedDay && dates.includes(selectedDay) ? selectedDay : defaultDay;
  const dayEvents = day ? byDate[day] ?? [] : [];
  const [busy, setBusy] = useState<'ics' | 'share' | null>(null);

  const dayIndex = day ? dates.indexOf(day) : -1;
  const dayLabel = dayIndex >= 0 && trip.startDate ? dayIndex + 1 : 0;

  const { timed, flexibleUntimed } = useMemo(() => {
    const timedList = dayEvents.filter((e) => e.time !== null || e.fixed);
    const flexList = dayEvents.filter((e) => e.time === null && !e.fixed);
    return { timed: timedList, flexibleUntimed: flexList };
  }, [dayEvents]);

  const { legs, totalMeters, maxLeg } = useMemo(() => computeLegs(dayEvents, locale), [dayEvents, locale]);
  const sprawling = timingSprawl(dayEvents, totalMeters, maxLeg);

  const buckets = useMemo(() => {
    const n = flexibleUntimed.length;
    const morning: AgendaEvent[] = [];
    const afternoon: AgendaEvent[] = [];
    const evening: AgendaEvent[] = [];
    if (n === 0) return { morning, afternoon, evening };
    for (let i = 0; i < n; i += 1) {
      const tMin = timeToMinutes(flexibleUntimed[i].time);
      const slot = tMin !== null ? Math.floor(tMin / 60) < 12 ? 0 : Math.floor(tMin / 60) < 18 ? 1 : 2 : Math.min(2, Math.floor((i * 3) / n));
      if (slot === 0) morning.push(flexibleUntimed[i]);
      else if (slot === 1) afternoon.push(flexibleUntimed[i]);
      else evening.push(flexibleUntimed[i]);
    }
    return { morning, afternoon, evening };
  }, [flexibleUntimed]);

  const openItem = (sectionId: string, itemId: string) =>
    router.push({ pathname: '/trip/[id]/item', params: { id: trip.id, sectionId, itemId } });
  const openMap = (d: string) => router.push({ pathname: '/trip/[id]/map', params: { id: trip.id, day: d } });

  const handleExportIcs = async () => {
    setBusy('ics');
    try {
      const res = await exportTripIcs(trip, locale);
      notify(t('plan.exportIcs'), t('trip.exportIcsDone', { fileName: res.fileName }));
    } catch (error) {
      notify(t('plan.exportIcs'), error instanceof Error ? error.message : t('trip.exportIcsError'));
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    setBusy('share');
    try {
      await shareTrip(trip, locale);
    } catch (error) {
      notify(t('plan.shareTrip'), error instanceof Error ? error.message : t('trip.shareError'));
    } finally {
      setBusy(null);
    }
  };

  if (dates.length === 0) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('plan.title')} subtitle={trip.name} onClose={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trip/[id]', params: { id: trip.id } }))} />
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="calendar-outline" size={30} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>{t('plan.noDates')}</Text>
            <Text style={styles.emptyText}>{t('plan.dayEmptyHint')}</Text>
            <Button
              title={t('plan.noDatesCta')}
              icon="create-outline"
              onPress={() => router.push({ pathname: '/trip/[id]/edit', params: { id: trip.id } })}
              testID="plan-edit-trip"
            />
          </View>
        </View>
      </View>
    );
  }

  const countForDay = (d: string) => (byDate[d] ?? []).length;

  return (
    <View style={styles.root}>
      <View style={styles.column}>
        <AppHeader title={t('plan.title')} subtitle={trip.name} onClose={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trip/[id]', params: { id: trip.id } }))} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.daysScroll}
          contentContainerStyle={styles.daysRow}
        >
          {dates.map((d, index) => {
            const selected = d === day;
            const isToday = d === today;
            const count = countForDay(d);
            return (
              <Pressable
                key={d}
                onPress={() => setSelectedDay(d)}
                accessibilityRole="button"
                accessibilityLabel={`${t('plan.dayLabel', { n: index + 1 })} · ${formatDateIt(d, locale)}`}
                accessibilityState={{ selected }}
                testID={`plan-day-${d}`}
                style={({ pressed }) => [
                  styles.dayChip,
                  selected && styles.dayChipSelected,
                  isToday && !selected && styles.dayChipToday,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.dayChipNum, selected && styles.dayChipNumSelected]}>{t('plan.dayLabel', { n: index + 1 }).replace('Giorno ', 'G').replace('Day ', 'D')}</Text>
                <Text style={[styles.dayChipDate, selected && styles.dayChipDateSelected]}>{shortWeekday(d, locale)}</Text>
                <Text style={[styles.dayChipDate, selected && styles.dayChipDateSelected]}>{String(Number(d.slice(8, 10)))}</Text>
                <View style={styles.dayDots}>
                  {count > 0 ? (
                    <View style={[styles.dot, selected && { backgroundColor: colors.onPrimary }]} />
                  ) : (
                    <View style={[styles.dot, styles.dotEmpty, selected && { borderColor: colors.onPrimary }]} />
                  )}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insetsBottom + 36 }]}
          showsVerticalScrollIndicator={false}
        >
          {day ? (
            <>
              <View style={styles.dayHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dayTitle}>
                    {t('plan.dayLabel', { n: Math.max(1, dayLabel) })}
                    <Text style={styles.dayTitleDate}> · {weekdayIt(day, locale)} {formatDateIt(day, locale)}</Text>
                  </Text>
                  <Text style={styles.dayCount}>
                    {dayEvents.length === 1 ? t('today.eventsCountOne') : t('today.eventsCount', { count: dayEvents.length })}
                  </Text>
                </View>
                <Button
                  title={t('plan.openDayMap')}
                  icon="map-outline"
                  variant="secondary"
                  size="sm"
                  onPress={() => openMap(day)}
                  testID="plan-open-map"
                />
              </View>

              <WeatherCard destination={trip.destination} dates={[day]} compact />

              {sprawling ? (
                <View style={styles.warnCard}>
                  <Ionicons name="warning-outline" size={19} color={colors.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.warnTitle}>{t('plan.sprawling', { km: formatDistance(totalMeters, locale) })}</Text>
                    <Text style={styles.warnText}>{t('plan.sprawlingHint')}</Text>
                  </View>
                </View>
              ) : null}

              {dayEvents.length === 0 ? (
                <View style={styles.emptyDay}>
                  <Ionicons name="leaf-outline" size={24} color={colors.muted} />
                  <Text style={styles.emptyText}>{t('plan.noEvents')}</Text>
                </View>
              ) : (
                <>
                  {timed.length > 0 ? (
                    <View style={styles.list}>
                      {timed.map((event) => (
                        <EventCard
                          key={event.key}
                          event={event}
                          locale={locale}
                          legLabel={legs.get(event.key)}
                          onPress={() => openItem(event.sectionId, event.itemId)}
                        />
                      ))}
                    </View>
                  ) : null}

                  {flexibleUntimed.length > 0 ? (
                    <>
                      <Text style={styles.sectionCaps}>{t('plan.flexible')} · {t('plan.untimed')}</Text>
                      {[
                        { label: t('plan.morning'), icon: 'sunny-outline' as const, list: buckets.morning },
                        { label: t('plan.afternoon'), icon: 'partly-sunny-outline' as const, list: buckets.afternoon },
                        { label: t('plan.evening'), icon: 'moon-outline' as const, list: buckets.evening },
                      ]
                        .filter((b) => b.list.length > 0)
                        .map((bucket) => (
                          <View key={bucket.label} style={styles.bucket}>
                            <View style={styles.bucketHead}>
                              <Ionicons name={bucket.icon} size={15} color={colors.primary} />
                              <Text style={styles.bucketLabel}>{bucket.label}</Text>
                            </View>
                            <View style={styles.list}>
                              {bucket.list.map((event) => (
                                <EventCard
                                  key={event.key}
                                  event={event}
                                  locale={locale}
                                  legLabel={legs.get(event.key)}
                                  onPress={() => openItem(event.sectionId, event.itemId)}
                                />
                              ))}
                            </View>
                          </View>
                        ))}
                    </>
                  ) : null}
                </>
              )}

              <View style={styles.exportRow}>
                <Button
                  title={t('plan.exportIcs')}
                  icon="calendar-outline"
                  variant="secondary"
                  loading={busy === 'ics'}
                  onPress={() => {
                    void handleExportIcs();
                  }}
                  style={styles.exportBtn}
                  testID="plan-export-ics"
                />
                <Button
                  title={t('plan.shareTrip')}
                  icon="share-social-outline"
                  variant="secondary"
                  loading={busy === 'share'}
                  onPress={() => {
                    void handleShare();
                  }}
                  style={styles.exportBtn}
                  testID="plan-share-trip"
                />
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

/** Un giorno è «disperso» se si cammina molto o se una tratta è lunga. */
function timingSprawl(events: AgendaEvent[], totalMeters: number, maxLeg: number): boolean {
  const geoCount = events.filter((e) => e.geo).length;
  if (geoCount < 3) return false;
  return totalMeters > 7000 || maxLeg > 3500;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    scroll: { flex: 1 },
    content: { paddingHorizontal: layout.gutter, paddingTop: 10, gap: 12 },

    daysScroll: { flexGrow: 0, maxHeight: 88 },
    daysRow: { paddingHorizontal: layout.gutter, gap: 8, paddingVertical: 4 },
    dayChip: {
      minWidth: 62,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: 'center',
      gap: 1,
    },
    dayChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    dayChipToday: { borderColor: colors.primary },
    dayChipNum: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
    dayChipNumSelected: { color: colors.onPrimary },
    dayChipDate: { fontFamily: fonts.medium, fontSize: 11, color: colors.inkSoft },
    dayChipDateSelected: { color: colors.onPrimary },
    dayDots: { marginTop: 3, height: 5 },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
    dotEmpty: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.lineStrong },
    dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dayTitle: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 26, color: colors.ink },
    dayTitleDate: { fontFamily: fonts.display, fontSize: 16, color: colors.inkSoft },
    dayCount: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted, marginTop: 2 },
    warnCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      backgroundColor: colors.goldSoft,
      borderRadius: radius.lg,
      padding: 12,
    },
    warnTitle: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.gold },
    warnText: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft, marginTop: 2 },
    list: { gap: 9 },
    bucket: { gap: 7, marginTop: 2 },
    bucketHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    bucketLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
    sectionCaps: {
      fontFamily: fonts.semibold,
      fontSize: 11.5,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: colors.muted,
      marginTop: 4,
    },
    emptyDay: {
      alignItems: 'center',
      gap: 8,
      paddingVertical: 26,
      paddingHorizontal: 18,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
    },
    emptyText: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.inkSoft, textAlign: 'center' },
    empty: { alignItems: 'center', padding: 30, gap: 12 },
    emptyCard: {
      alignItems: 'center',
      margin: layout.gutter,
      padding: 24,
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
    },
    emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.ink, textAlign: 'center' },
    exportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 8 },
    exportBtn: { flexGrow: 1, flexBasis: 160 },
  });
