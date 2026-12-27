import { Ionicons } from '@expo/vector-icons';
import {
  collectAgendaEvents,
  estimateRoute,
  findTripBase,
  formatDateIt,
  formatDistance,
  formatDuration,
  formatRouteEstimate,
  getTemplate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  googleMapsRouteUrl,
  groupEventsByDate,
  sectionDisplayTitle,
  todayISO,
  tripDateList,
  weekdayIt,
  type AgendaEvent,
  type GeoPoint,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { MapView, type MapMarker, type MapPolyline } from '@/components/MapView';
import { fetchRouteInfo } from '@/lib/geo';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface MapPlace {
  key: string;
  title: string;
  sectionTitle: string;
  emoji: string;
  geo: GeoPoint;
  isBase: boolean;
}

interface DayStop {
  key: string;
  title: string;
  time: string | null;
  emoji: string;
  geo: GeoPoint;
}

interface LegInfo {
  distanceMeters: number;
  durationSeconds: number;
  estimated: boolean;
  geometry?: [number, number][];
}

function isSamePoint(a: GeoPoint, b: GeoPoint): boolean {
  return Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lng - b.lng) < 1e-5;
}

function collectPlaces(trip: Trip, locale: 'it' | 'en'): { places: MapPlace[]; base: GeoPoint | null } {
  const base = findTripBase(trip);
  const places: MapPlace[] = [];
  if (base) {
    places.push({
      key: 'base',
      title: base.label ? base.label.split(',')[0] : '',
      sectionTitle: '',
      emoji: '🏨',
      geo: base,
      isBase: true,
    });
  }
  for (const section of trip.sections) {
    const template = getTemplate(section.type, locale);
    const sectionTitle = sectionDisplayTitle(section, locale);
    for (const item of section.items) {
      if (!item.geo) continue;
      if (base && isSamePoint(base, item.geo)) continue;
      places.push({
        key: `${section.id}:${item.id}`,
        title: item.title,
        sectionTitle,
        emoji: template.icon,
        geo: item.geo,
        isBase: false,
      });
    }
  }
  return { places, base };
}

/** Tappe geolocalizzate della giornata, in ordine cronologico (senza duplicati dello stesso luogo). */
function collectDayStops(events: AgendaEvent[], base: GeoPoint | null): DayStop[] {
  const stops: DayStop[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (!event.geo) continue;
    const dedupe = `${event.itemId}:${event.geo.lat.toFixed(4)},${event.geo.lng.toFixed(4)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    stops.push({
      key: event.key,
      title: event.title,
      time: event.time,
      emoji: event.sectionIcon,
      geo: event.geo,
    });
  }
  if (base && stops.length >= 2 && !stops.some((s) => isSamePoint(s.geo, base))) {
    // Se la base (alloggio) non è tra le tappe, la aggiunge come punto di partenza/rientro solo se in zona.
    const near = stops.some((s) => estimateRoute(base, s.geo, 'walking').distanceMeters < 6000);
    if (near) {
      stops.unshift({ key: 'base', title: base.label ? base.label.split(',')[0] : '🏨', time: null, emoji: '🏨', geo: base });
    }
  }
  return stops;
}

export default function TripMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; day?: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { hydrated, getTrip } = useTrips();
  const { locale, t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const trip = getTrip(tripId);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: tripId } });
  };

  if (!hydrated) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.column}>
        <AppHeader title={t('map.title')} subtitle={trip ? trip.name : undefined} onClose={goBack} />
        {!trip ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('trip.notFoundTitle')}</Text>
            <Text style={styles.emptyText}>{t('trip.notFoundText')}</Text>
          </View>
        ) : (
          <MapBody trip={trip} initialDay={typeof params.day === 'string' ? params.day : undefined} insetsBottom={insets.bottom} locale={locale} />
        )}
      </View>
    </View>
  );
}

function MapBody({
  trip,
  initialDay,
  insetsBottom,
  locale,
}: {
  trip: Trip;
  initialDay?: string;
  insetsBottom: number;
  locale: 'it' | 'en';
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const today = todayISO();
  const events = useMemo(() => collectAgendaEvents(trip, locale), [trip, locale]);
  const byDate = useMemo(() => groupEventsByDate(events), [events]);
  const dates = useMemo(() => tripDateList(trip, events), [trip, events]);
  const { places, base } = useMemo(() => collectPlaces(trip, locale), [trip, locale]);

  const validInitial = initialDay && dates.includes(initialDay) ? initialDay : null;
  const [selectedDay, setSelectedDay] = useState<string | null>(validInitial);

  const dayStops = useMemo<DayStop[]>(
    () => (selectedDay ? collectDayStops(byDate[selectedDay] ?? [], base) : []),
    [selectedDay, byDate, base],
  );

  // Le tratte vengono ricalcolate quando cambiano giorno o tappe: lo stato memorizza
  // il risultato insieme alla chiave, così «in caricamento» è derivato senza setState negli effetti.
  const routeKey =
    selectedDay && dayStops.length >= 2
      ? `${selectedDay}|${dayStops.map((s) => `${s.geo.lat.toFixed(4)},${s.geo.lng.toFixed(4)}`).join(';')}`
      : '';
  const [routeResult, setRouteResult] = useState<{ key: string; legs: LegInfo[] } | null>(null);
  const legs = routeResult && routeResult.key === routeKey ? routeResult.legs : [];
  const routeLoading = routeKey.length > 0 && (!routeResult || routeResult.key !== routeKey);

  useEffect(() => {
    let cancelled = false;
    if (!routeKey || dayStops.length < 2) return;
    const pairs = dayStops.slice(0, -1).map((stop, index) => ({ from: stop.geo, to: dayStops[index + 1].geo }));
    const estimateAll = (): LegInfo[] =>
      pairs.map((pair) => {
        const est = estimateRoute(pair.from, pair.to, 'walking');
        return { distanceMeters: est.distanceMeters, durationSeconds: est.durationSeconds, estimated: true };
      });
    Promise.all(
      pairs.map(async (pair) => {
        const real = await fetchRouteInfo(pair.from, pair.to, 'walking', locale);
        if (real) return real as LegInfo;
        const est = estimateRoute(pair.from, pair.to, 'walking');
        return { distanceMeters: est.distanceMeters, durationSeconds: est.durationSeconds, estimated: true } as LegInfo;
      }),
    )
      .then((result) => {
        if (!cancelled) setRouteResult({ key: routeKey, legs: result });
      })
      .catch(() => {
        if (!cancelled) setRouteResult({ key: routeKey, legs: estimateAll() });
      });
    return () => {
      cancelled = true;
    };
  }, [routeKey, dayStops, locale]);

  const dayMarkers: MapMarker[] = dayStops.map((stop, index) => ({
    lat: stop.geo.lat,
    lng: stop.geo.lng,
    title: `${index + 1}. ${stop.title}`,
    subtitle: stop.geo.label ?? '',
    color: colors.primary,
    emoji: String(index + 1),
  }));

  const allMarkers: MapMarker[] = places.map((place) => ({
    lat: place.geo.lat,
    lng: place.geo.lng,
    title: place.isBase ? t('map.base') : place.title,
    subtitle: place.isBase ? place.geo.label ?? '' : place.sectionTitle,
    color: place.isBase ? colors.ink : colors.primary,
    emoji: place.emoji,
  }));

  const dayPolylines: MapPolyline[] = useMemo(() => {
    if (dayStops.length < 2) return [];
    const lines: MapPolyline[] = [];
    const count = dayStops.length - 1;
    for (let i = 0; i < count; i += 1) {
      const leg = legs[i];
      if (leg?.geometry && leg.geometry.length >= 2) {
        lines.push({ points: leg.geometry, color: colors.teal });
      } else {
        lines.push({
          points: [
            [dayStops[i].geo.lat, dayStops[i].geo.lng],
            [dayStops[i + 1].geo.lat, dayStops[i + 1].geo.lng],
          ],
          color: colors.gold,
          dashed: true,
        });
      }
    }
    return lines;
  }, [dayStops, legs, colors.teal, colors.gold]);

  const allEstimated = legs.length > 0 && legs.every((leg) => leg.estimated || !leg.geometry);
  const totalMeters = legs.reduce((sum, leg) => sum + leg.distanceMeters, 0);
  const totalSeconds = legs.reduce((sum, leg) => sum + leg.durationSeconds, 0);

  const openAllDirections = (place: MapPlace) => {
    const url = base && !place.isBase ? googleMapsDirectionsUrl(base, place.geo, 'walking') : googleMapsPlaceUrl(place.geo, place.geo.label ?? place.title);
    void Linking.openURL(url).catch(() => undefined);
  };

  const openDayRoute = () => {
    const url = googleMapsRouteUrl(dayStops.map((s) => s.geo), 'walking');
    if (url) void Linking.openURL(url).catch(() => undefined);
  };

  const dayTitle = (d: string) => {
    const index = dates.indexOf(d);
    return `${t('plan.dayLabel', { n: index + 1 })} · ${formatDateIt(d, locale)}`;
  };

  const hasAnyPlaces = places.length > 0;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: insetsBottom + 28 }]}
      showsVerticalScrollIndicator={false}
    >
      {dates.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daysScroll} contentContainerStyle={styles.daysRow}>
          <Pressable
            onPress={() => setSelectedDay(null)}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedDay === null }}
            testID="map-day-all"
            style={({ pressed }) => [styles.dayChip, selectedDay === null && styles.dayChipSelected, pressed && { opacity: 0.8 }]}
          >
            <Text style={[styles.dayChipText, selectedDay === null && styles.dayChipTextSelected]}>{t('map.dayAll')}</Text>
          </Pressable>
          {dates.map((d, index) => {
            const selected = selectedDay === d;
            const count = collectDayStops(byDate[d] ?? [], null).length;
            return (
              <Pressable
                key={d}
                onPress={() => setSelectedDay(d)}
                accessibilityRole="button"
                accessibilityLabel={`${dayTitle(d)}`}
                accessibilityState={{ selected }}
                testID={`map-day-${d}`}
                style={({ pressed }) => [
                  styles.dayChip,
                  selected && styles.dayChipSelected,
                  d === today && !selected && { borderColor: colors.primary },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.dayChipText, selected && styles.dayChipTextSelected]}>
                  {t('map.dayChip', { n: index + 1 })} {Number(d.slice(8, 10))}
                </Text>
                {count > 0 ? <View style={[styles.chipDot, selected && { backgroundColor: colors.onPrimary }]} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {selectedDay ? (
        <>
          <View style={styles.dayHeadRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.listTitle}>{dayTitle(selectedDay)}</Text>
              <Text style={styles.subtitle}>
                {weekdayIt(selectedDay, locale)} · {t('map.daySubtitle')}
              </Text>
            </View>
          </View>

          {dayStops.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="location-outline" size={26} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>{t('map.noGeoDay')}</Text>
            </View>
          ) : (
            <>
              <MapView markers={dayMarkers} polylines={dayPolylines} height={300} interactive zoom={15} />
              {dayStops.length >= 2 ? (
                <View style={styles.routeSummary}>
                  {routeLoading ? (
                    <View style={styles.routingRow}>
                      <ActivityIndicator size="small" color={colors.teal} />
                      <Text style={styles.routeText}>{t('map.routeLoading')}</Text>
                    </View>
                  ) : (
                    <>
                      <View style={styles.routingRow}>
                        <Ionicons name="walk-outline" size={16} color={colors.teal} />
                        <Text style={styles.routeText}>
                          {formatDistance(totalMeters, locale)} · {formatDuration(totalSeconds, locale)}
                        </Text>
                      </View>
                      {allEstimated ? <Text style={styles.routeNote}>{t('map.routeUnavailable')}</Text> : null}
                    </>
                  )}
                  <Button
                    title={t('map.openRoute')}
                    icon="navigate-outline"
                    variant="secondary"
                    size="sm"
                    onPress={openDayRoute}
                    testID="map-open-route"
                  />
                </View>
              ) : null}

              <Text style={styles.listTitle}>{t('map.dayStops')}</Text>
              <View style={styles.list}>
                {dayStops.map((stop, index) => {
                  const leg = legs[index];
                  return (
                    <View key={stop.key}>
                      <View style={styles.stopRow} testID={`map-stop-${index}`}>
                        <View style={styles.stopNumber}>
                          <Text style={styles.stopNumberText}>{index + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowTitle}>{stop.title}</Text>
                          <Text style={styles.rowMeta} numberOfLines={1}>
                            {stop.time ? `${stop.time} · ` : ''}
                            {stop.geo.label ?? ''}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => stop.geo && Linking.openURL(googleMapsPlaceUrl(stop.geo, stop.geo.label ?? stop.title)).catch(() => undefined)}
                          accessibilityRole="link"
                          accessibilityLabel={t('map.directionsAria', { title: stop.title })}
                          hitSlop={8}
                          style={({ pressed }) => [styles.directionsBtn, pressed && { opacity: 0.75 }]}
                        >
                          <Ionicons name="navigate-outline" size={16} color={colors.teal} />
                        </Pressable>
                      </View>
                      {index < dayStops.length - 1 ? (
                        <View style={styles.legRow}>
                          <Ionicons name="arrow-down" size={13} color={colors.muted} />
                          <Text style={styles.legText}>
                            {leg ? formatRouteEstimate(leg, 'walking', locale) : '…'}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </>
      ) : (
        <>
          <Text style={styles.subtitle}>{t('map.subtitle')}</Text>
          {!hasAnyPlaces ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="map-outline" size={26} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>{t('map.empty')}</Text>
            </View>
          ) : (
            <>
              <MapView markers={allMarkers} height={300} interactive zoom={13} />
              <Text style={styles.listTitle}>{t('map.places')}</Text>
              <View style={styles.list}>
                {places.map((place) => {
                  const estimate = base && !place.isBase ? estimateRoute(base, place.geo, 'walking') : null;
                  return (
                    <View key={place.key} style={styles.row} testID={`map-place-${place.key}`}>
                      <View style={[styles.rowIcon, place.isBase && { backgroundColor: colors.surfaceAlt }]}>
                        <Text style={styles.rowEmoji}>{place.emoji}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{place.isBase ? t('map.base') : place.title}</Text>
                        <Text style={styles.rowMeta} numberOfLines={1}>
                          {place.isBase
                            ? place.geo.label ?? ''
                            : `${place.sectionTitle}${estimate ? ` · ${formatRouteEstimate(estimate, 'walking', locale)}` : ''}`}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => openAllDirections(place)}
                        accessibilityRole="link"
                        accessibilityLabel={t('map.directionsAria', { title: place.isBase ? t('map.base') : place.title })}
                        hitSlop={8}
                        style={({ pressed }) => [styles.directionsBtn, pressed && { opacity: 0.75 }]}
                      >
                        <Ionicons name="navigate-outline" size={16} color={colors.teal} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    scroll: { flex: 1 },
    content: { paddingHorizontal: layout.gutter, paddingTop: 4, gap: 12 },
    subtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft },
    listTitle: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink, marginTop: 4 },
    list: { gap: 8 },
    daysScroll: { flexGrow: 0, marginHorizontal: -layout.gutter },
    daysRow: { paddingHorizontal: layout.gutter, gap: 8, paddingVertical: 2 },
    dayChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 40,
      paddingHorizontal: 13,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    dayChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    dayChipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
    dayChipTextSelected: { color: colors.onPrimary },
    chipDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
    dayHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    routeSummary: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 12,
      gap: 8,
    },
    routingRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    routeText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
    routeNote: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },
    stopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },
    stopNumber: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stopNumberText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.onPrimary },
    legRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingLeft: 12 },
    legText: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowEmoji: { fontSize: 17, lineHeight: 22 },
    rowTitle: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.ink },
    rowMeta: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.muted, marginTop: 1 },
    directionsBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyCard: {
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 24,
    },
    emptyIcon: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    empty: { alignItems: 'center', padding: 28, gap: 8 },
    emptyTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    emptyText: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft, textAlign: 'center' },
  });
