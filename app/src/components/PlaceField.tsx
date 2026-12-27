import { Ionicons } from '@expo/vector-icons';
import {
  estimateRoute,
  formatRouteEstimate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  travelModeLabel,
  type GeoPoint,
  type TravelMode,
} from '@bussola/core';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { TextField } from '@/components/Field';
import { MapView } from '@/components/MapView';
import { searchPlaces, type PlaceSearchResult } from '@/lib/geo';
import { useI18n } from '@/lib/i18n';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface PlaceFieldProps {
  value?: GeoPoint;
  onChange: (geo: GeoPoint | null) => void;
  /** Testo dell'indirizzo già scritto nel form (usato come scorciatoia di ricerca). */
  addressHint?: string;
  /** Base del viaggio (primo alloggio geolocalizzato) per distanze e indicazioni. */
  base?: GeoPoint | null;
  testID?: string;
}

const MODES: TravelMode[] = ['walking', 'driving', 'transit'];

function openUrl(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

/** Ricerca luogo (Nominatim via server), anteprima mappa Leaflet e link Google Maps. */
export function PlaceField({ value, onChange, addressHint, base, testID }: PlaceFieldProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (text: string) => {
    const clean = text.trim();
    if (clean.length < 2) {
      setError(t('place.queryTooShort'));
      return;
    }
    setSearching(true);
    setError(null);
    setResults(null);
    try {
      const found = await searchPlaces(clean, locale);
      setResults(found);
      if (found.length === 0) setError(t('place.noResults'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('place.searchError'));
    } finally {
      setSearching(false);
    }
  };

  const select = (result: PlaceSearchResult) => {
    onChange({
      lat: result.lat,
      lng: result.lng,
      label: result.label,
      source: 'search',
      fetchedAt: new Date().toISOString(),
    });
    setResults(null);
    setQuery('');
    setError(null);
  };

  const hint = (addressHint ?? '').trim();
  const showHint = hint.length >= 3 && hint !== query.trim();

  if (value) {
    const sameAsBase = Boolean(base && Math.abs(base.lat - value.lat) < 1e-5 && Math.abs(base.lng - value.lng) < 1e-5);
    const effectiveBase = sameAsBase ? null : base;
    const markers = [
      ...(effectiveBase ? [{ lat: effectiveBase.lat, lng: effectiveBase.lng, title: t('place.baseMarker'), color: colors.ink, emoji: '🏨' }] : []),
      { lat: value.lat, lng: value.lng, title: value.label ?? t('place.selected'), color: colors.primary, emoji: '📍' },
    ];
    const fromBase = effectiveBase ? estimateRoute(effectiveBase, value, 'walking') : null;
    return (
      <View style={styles.wrap} testID={testID}>
        <Text style={styles.title}>{t('place.sectionTitle')}</Text>
        <View style={styles.selectedRow}>
          <View style={styles.pinIcon}>
            <Ionicons name="location" size={17} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.selectedLabel}>{value.label || t('place.selected')}</Text>
            <Text style={styles.coords}>
              {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
              {fromBase && effectiveBase
                ? `  ·  ${t('place.fromBase', { base: effectiveBase.label ? effectiveBase.label.split(',')[0] : t('place.baseMarker') })}: ${formatRouteEstimate(fromBase, 'walking', locale)}`
                : ''}
            </Text>
          </View>
          <IconButton
            icon="trash-outline"
            size={34}
            iconSize={17}
            color={colors.danger}
            backgroundColor="transparent"
            borderColor="transparent"
            accessibilityLabel={t('place.remove')}
            onPress={() => onChange(null)}
            testID={testID ? `${testID}-remove` : undefined}
          />
        </View>

        <MapView markers={markers} height={170} interactive={false} />

        <Text style={styles.directionsLabel}>{t('place.directions')}</Text>
        <View style={styles.modeRow}>
          {MODES.map((mode) => (
            <Pressable
              key={mode}
              onPress={() => openUrl(googleMapsDirectionsUrl(effectiveBase ?? null, value, mode))}
              accessibilityRole="link"
              accessibilityLabel={t('place.directionsAria', { mode: travelModeLabel(mode, locale) })}
              testID={testID ? `${testID}-directions-${mode}` : undefined}
              style={({ pressed }) => [styles.modeChip, pressed && { opacity: 0.7 }]}
            >
              <Ionicons
                name={mode === 'walking' ? 'walk-outline' : mode === 'driving' ? 'car-outline' : 'bus-outline'}
                size={15}
                color={colors.teal}
              />
              <Text style={styles.modeText}>{travelModeLabel(mode, locale)}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={() => openUrl(googleMapsPlaceUrl(value, value.label))}
          accessibilityRole="link"
          accessibilityLabel={t('place.openInMaps')}
          style={({ pressed }) => [styles.mapsLink, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="map-outline" size={15} color={colors.primary} />
          <Text style={styles.mapsLinkText}>{t('place.openInMaps')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap} testID={testID}>
      <Text style={styles.title}>{t('place.sectionTitle')}</Text>
      <Text style={styles.hint}>{t('place.hint')}</Text>
      <TextField
        placeholder={t('place.searchPlaceholder')}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          if (error) setError(null);
        }}
        leadingIcon="search-outline"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => {
          void runSearch(query);
        }}
        testID={testID ? `${testID}-input` : undefined}
      />
      <View style={styles.searchActions}>
        <Button
          title={searching ? t('place.searching') : t('place.searchButton')}
          icon="search-outline"
          size="sm"
          variant="secondary"
          loading={searching}
          onPress={() => {
            void runSearch(query);
          }}
          testID={testID ? `${testID}-search` : undefined}
        />
        {showHint ? (
          <Button
            title={t('place.useAddress')}
            icon="home-outline"
            size="sm"
            variant="ghost"
            onPress={() => {
              setQuery(hint);
              void runSearch(hint);
            }}
            testID={testID ? `${testID}-use-address` : undefined}
          />
        ) : null}
      </View>
      {searching ? (
        <View style={styles.searchingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.hint}>{t('place.searching')}</Text>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {results && results.length > 0 ? (
        <View style={styles.results}>
          {results.map((result, index) => (
            <Pressable
              key={`${result.lat},${result.lng},${index}`}
              onPress={() => select(result)}
              accessibilityRole="button"
              accessibilityLabel={t('place.pickAria', { name: result.name })}
              testID={testID ? `${testID}-result-${index}` : undefined}
              style={({ pressed }) => [styles.resultRow, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="location-outline" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{result.name}</Text>
                <Text style={styles.resultLabel} numberOfLines={2}>
                  {result.label}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  error: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.danger },
  searchActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  searchingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  results: { gap: 7 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resultName: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
  resultLabel: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.muted, marginTop: 1 },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingLeft: 10,
    paddingRight: 2,
    paddingVertical: 8,
  },
  pinIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLabel: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.ink },
  coords: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.muted, marginTop: 1 },
  directionsLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.tealSoft,
  },
  modeText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.teal },
  mapsLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  mapsLinkText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
});
