import { Ionicons } from '@expo/vector-icons';
import {
  estimateRoute,
  findTripBase,
  formatRouteEstimate,
  getTemplate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  sectionDisplayTitle,
  type GeoPoint,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { MapView, type MapMarker } from '@/components/MapView';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { colors, fonts, layout, radius } from '@/lib/theme';

interface MapPlace {
  key: string;
  title: string;
  sectionTitle: string;
  emoji: string;
  geo: GeoPoint;
  isBase: boolean;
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

export default function TripMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { hydrated, getTrip } = useTrips();
  const { locale, t } = useI18n();
  const trip = getTrip(tripId);

  const { places, base } = useMemo(
    () => (trip ? collectPlaces(trip, locale) : { places: [] as MapPlace[], base: null as GeoPoint | null }),
    [trip, locale],
  );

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

  const markers: MapMarker[] = places.map((place) => ({
    lat: place.geo.lat,
    lng: place.geo.lng,
    title: place.isBase ? t('map.base') : place.title,
    subtitle: place.isBase ? place.geo.label ?? '' : place.sectionTitle,
    color: place.isBase ? colors.ink : colors.primary,
    emoji: place.emoji,
  }));

  const openDirections = (place: MapPlace) => {
    const url = base && !place.isBase ? googleMapsDirectionsUrl(base, place.geo, 'walking') : googleMapsPlaceUrl(place.geo, place.geo.label ?? place.title);
    void Linking.openURL(url).catch(() => undefined);
  };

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
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.subtitle}>{t('map.subtitle')}</Text>
            {places.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="map-outline" size={26} color={colors.primary} />
                </View>
                <Text style={styles.emptyText}>{t('map.empty')}</Text>
              </View>
            ) : (
              <>
                <MapView markers={markers} height={330} interactive zoom={13} />
                <Text style={styles.listTitle}>{t('map.places')}</Text>
                <View style={styles.list}>
                  {places.map((place) => {
                    const estimate = base && !place.isBase ? estimateRoute(base, place.geo, 'walking') : null;
                    return (
                      <View key={place.key} style={styles.row} testID={`map-place-${place.key}`}>
                        <View style={[styles.rowIcon, place.isBase && styles.rowIconBase]}>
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
                          onPress={() => openDirections(place)}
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
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: 4, gap: 13 },
  subtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft },
  listTitle: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink, marginTop: 4 },
  list: { gap: 8 },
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
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconBase: { backgroundColor: colors.surfaceAlt },
  rowEmoji: { fontSize: 17, lineHeight: 22 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.ink },
  rowMeta: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.muted, marginTop: 1 },
  directionsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
