import { Ionicons } from '@expo/vector-icons';
import {
  estimateRoute,
  formatDistance,
  formatRouteEstimate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  googleMapsSearchUrl,
  haversineMeters,
  isLocalServerUrl,
  type GeoPoint,
  type Locale,
  type Section,
  type Trip,
} from '@bussola/core';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import {
  fetchFoodSuggestions,
  fetchStaysSuggestions,
  type FoodSuggestData,
  type PlaceSuggestion,
  type PriceLevel,
  type StaysSuggestData,
  type TextSuggestion,
} from '@/lib/geo';
import { useI18n } from '@/lib/i18n';
import {
  DEFAULT_SUGGESTION_PREFS,
  loadServerUrl,
  loadSuggestionPrefs,
  type BudgetPref,
  type FoodStylePref,
  type SuggestionPrefs,
} from '@/lib/settings';
import { useTrips } from '@/lib/store';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { TranslationKey } from '@/lib/translations';
import { SuggestionsSkeleton } from './Skeleton';

type TFunc = (key: TranslationKey, params?: Record<string, string | number>) => string;

const FOOD_STYLE_KEYS: Record<FoodStylePref, TranslationKey> = {
  any: 'settings.foodStyle.any',
  local: 'settings.foodStyle.local',
  vegetarian: 'settings.foodStyle.vegetarian',
  vegan: 'settings.foodStyle.vegan',
  street: 'settings.foodStyle.street',
  fine: 'settings.foodStyle.fine',
};
const BUDGET_KEYS: Record<BudgetPref, TranslationKey> = {
  any: 'settings.budget.any',
  low: 'settings.budget.low',
  mid: 'settings.budget.mid',
  high: 'settings.budget.high',
};

// ─────────────────────────────────────────────────────────────────────────────
// Filtri
// ─────────────────────────────────────────────────────────────────────────────

interface FilterState {
  /** 0 = tutti, 1 = €, 2 = €€, 3 = €€€ (fascia stimata). */
  price: 0 | PriceLevel;
  /** Raggio massimo dal centro (km), null = qualsiasi. */
  centerKm: number | null;
  /** Raggio massimo dalla base/hotel (km), null = qualsiasi. */
  hotelKm: number | null;
  /** Solo elementi con una valutazione disponibile nella fonte. */
  ratedOnly: boolean;
}

const EMPTY_FILTERS: FilterState = { price: 0, centerKm: null, hotelKm: null, ratedOnly: false };
const DISTANCE_KM: (number | null)[] = [null, 0.5, 1, 2, 5];

function hasActiveFilters(filters: FilterState): boolean {
  return filters.price !== 0 || filters.centerKm !== null || filters.hotelKm !== null || filters.ratedOnly;
}

function kmLabel(km: number | null, locale: Locale): string {
  if (km === null) return '';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toString().replace('.', locale === 'en' ? '.' : ',')} km`;
}

function filterPlaces(
  places: PlaceSuggestion[],
  filters: FilterState,
  center: { lat: number; lng: number } | null,
  base: GeoPoint | null,
): PlaceSuggestion[] {
  return places.filter((place) => {
    if (filters.price !== 0 && place.priceLevel !== filters.price) return false;
    if (filters.ratedOnly && place.rating === undefined) return false;
    if (filters.centerKm !== null) {
      if (!center) return false;
      if (haversineMeters(center, place) > filters.centerKm * 1000) return false;
    }
    if (filters.hotelKm !== null) {
      if (!base) return false;
      if (haversineMeters(base, place) > filters.hotelKm * 1000) return false;
    }
    return true;
  });
}

function filterText(items: TextSuggestion[], filters: FilterState): TextSuggestion[] {
  if (filters.price === 0) return items;
  return items.filter((item) => item.priceLevel === filters.price);
}

function FilterPill({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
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
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function SuggestionFilters({
  filters,
  onChange,
  hasBase,
  totalPlaces,
  shownPlaces,
  locale,
  testID,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  hasBase: boolean;
  totalPlaces: number;
  shownPlaces: number;
  locale: Locale;
  testID: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });
  return (
    <View style={styles.filters} testID={testID}>
      <Text style={styles.filterGroupLabel}>{t('filter.price')}</Text>
      <View style={styles.pillRow}>
        <FilterPill label={t('filter.any')} selected={filters.price === 0} onPress={() => set({ price: 0 })} testID={`${testID}-price-0`} />
        {([1, 2, 3] as PriceLevel[]).map((level) => (
          <FilterPill
            key={level}
            label={'€'.repeat(level)}
            selected={filters.price === level}
            onPress={() => set({ price: filters.price === level ? 0 : level })}
            testID={`${testID}-price-${level}`}
          />
        ))}
      </View>

      <Text style={styles.filterGroupLabel}>{t('filter.distanceCenter')}</Text>
      <View style={styles.pillRow}>
        {DISTANCE_KM.map((km) => (
          <FilterPill
            key={`center-${String(km)}`}
            label={km === null ? t('filter.any') : `≤ ${kmLabel(km, locale)}`}
            selected={filters.centerKm === km}
            onPress={() => set({ centerKm: km })}
            testID={`${testID}-center-${km === null ? 'any' : km}`}
          />
        ))}
      </View>

      {hasBase ? (
        <>
          <Text style={styles.filterGroupLabel}>{t('filter.distanceHotel')}</Text>
          <View style={styles.pillRow}>
            {DISTANCE_KM.map((km) => (
              <FilterPill
                key={`hotel-${String(km)}`}
                label={km === null ? t('filter.any') : `≤ ${kmLabel(km, locale)}`}
                selected={filters.hotelKm === km}
                onPress={() => set({ hotelKm: km })}
                testID={`${testID}-hotel-${km === null ? 'any' : km}`}
              />
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.filterGroupLabel}>{t('filter.reviews')}</Text>
      <View style={styles.pillRow}>
        <FilterPill label={t('filter.reviewsAny')} selected={!filters.ratedOnly} onPress={() => set({ ratedOnly: false })} testID={`${testID}-rated-all`} />
        <FilterPill
          label={t('filter.reviewsOnly')}
          selected={filters.ratedOnly}
          onPress={() => set({ ratedOnly: !filters.ratedOnly })}
          testID={`${testID}-rated-only`}
        />
      </View>

      <View style={styles.filterFooter}>
        <Text style={styles.filterCount} testID={`${testID}-count`}>
          {t('filter.results', { shown: shownPlaces, total: totalPlaces })}
        </Text>
        {hasActiveFilters(filters) ? (
          <Pressable onPress={() => onChange(EMPTY_FILTERS)} accessibilityRole="button" testID={`${testID}-reset`} hitSlop={8}>
            <Text style={styles.resetText}>{t('filter.reset')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.filterNote}>{t('filter.note')}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Etichette condivise
// ─────────────────────────────────────────────────────────────────────────────

const KIND_KEYS: Record<string, TranslationKey> = {
  restaurant: 'kind.restaurant',
  cafe: 'kind.cafe',
  fast_food: 'kind.fast_food',
  bar: 'kind.bar',
  pub: 'kind.pub',
  ice_cream: 'kind.ice_cream',
  hotel: 'kind.hotel',
  guest_house: 'kind.guest_house',
  hostel: 'kind.hostel',
  apartment: 'kind.apartment',
  camp_site: 'kind.camp_site',
  motel: 'kind.motel',
  chalet: 'kind.chalet',
};

function kindLabel(kind: string, t: TFunc): string {
  const key = KIND_KEYS[kind];
  return key ? t(key) : kind.charAt(0).toUpperCase() + kind.slice(1).replace(/_/g, ' ');
}

function priceBand(level: PriceLevel | undefined): string {
  return level ? '€'.repeat(level) : '';
}

function openUrl(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}

function formatUpdated(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleDateString(locale === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso.slice(0, 10);
  }
}

function sourceLabel(source: 'ai' | 'wikivoyage' | 'osm' | 'none', t: TFunc): string {
  if (source === 'ai') return t('suggest.sourceAi');
  if (source === 'wikivoyage') return t('suggest.sourceWikivoyage');
  if (source === 'osm') return t('suggest.sourceOsm');
  return '';
}

function sameTitle(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('it-IT') === b.trim().toLocaleLowerCase('it-IT');
}

function baseShortName(base: GeoPoint | null): string {
  return base?.label ? base.label.split(',')[0] : '';
}

function SmallLink({
  icon,
  label,
  url,
  accessibilityLabel,
  testID,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  url: string;
  accessibilityLabel: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => openUrl(url)}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      hitSlop={6}
      style={({ pressed }) => [styles.smallLink, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={14} color={colors.teal} />
      <Text style={styles.smallLinkText}>{label}</Text>
    </Pressable>
  );
}

function AddButton({ added, onPress, name, testID }: { added: boolean; onPress: () => void; name: string; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      disabled={added}
      accessibilityRole="button"
      accessibilityLabel={t('suggest.addAria', { name })}
      testID={testID}
      style={({ pressed }) => [styles.addBtn, added && styles.addBtnDone, pressed && { opacity: 0.8 }]}
    >
      <Ionicons name={added ? 'checkmark' : 'add'} size={15} color={added ? colors.success : colors.onPrimary} />
      <Text style={[styles.addBtnText, added && styles.addBtnTextDone]}>{added ? t('suggest.added') : t('suggest.add')}</Text>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Riga luogo (locale o struttura) con filtri, distanze e link
// ─────────────────────────────────────────────────────────────────────────────

function PlaceRow({
  place,
  destination,
  center,
  base,
  added,
  onAdd,
  locale,
  testID,
}: {
  place: PlaceSuggestion;
  destination: string;
  center: { lat: number; lng: number } | null;
  base: GeoPoint | null;
  added: boolean;
  onAdd: () => void;
  locale: Locale;
  testID: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  const centerDistance = center ? haversineMeters(center, place) : null;
  const hotelDistance = base ? haversineMeters(base, place) : null;
  const reviewsQuery = `${place.name} ${destination} ${locale === 'en' ? 'reviews' : 'recensioni'}`;
  const metaParts = [kindLabel(place.kind, t), place.cuisine ? t('suggest.cuisine', { cuisine: place.cuisine }) : '', place.address ?? ''].filter(Boolean);
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.rowHead}>
        <Text style={styles.rowName}>{place.name}</Text>
        <View style={styles.rowBadges}>
          {place.priceLevel ? <Text style={styles.priceBadge}>{priceBand(place.priceLevel)}</Text> : null}
          {place.rating !== undefined ? (
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={11} color={colors.gold} />
              <Text style={styles.ratingText}>{place.rating}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {metaParts.length ? (
        <Text style={styles.rowMeta} numberOfLines={2}>
          {metaParts.join(' · ')}
        </Text>
      ) : null}
      <View style={styles.distanceRow}>
        {centerDistance !== null ? (
          <View style={styles.distanceChip}>
            <Ionicons name="business-outline" size={12} color={colors.inkSoft} />
            <Text style={styles.distanceText}>
              {formatDistance(centerDistance, locale)} {t('suggest.fromCenter')}
            </Text>
          </View>
        ) : null}
        {hotelDistance !== null ? (
          <View style={styles.distanceChip}>
            <Ionicons name="bed-outline" size={12} color={colors.inkSoft} />
            <Text style={styles.distanceText}>
              {formatDistance(hotelDistance, locale)} {t('suggest.fromHotel')}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.rowActions}>
        <AddButton added={added} onPress={onAdd} name={place.name} testID={`${testID}-add`} />
        <SmallLink
          icon="map-outline"
          label={t('suggest.map')}
          url={base ? googleMapsDirectionsUrl(base, place, 'walking') : googleMapsPlaceUrl(place, place.name)}
          accessibilityLabel={
            base
              ? t('suggest.directionsAria', { name: place.name, base: baseShortName(base) || t('place.baseMarker') })
              : t('suggest.mapAria', { name: place.name })
          }
          testID={`${testID}-map`}
        />
        <SmallLink
          icon="star-outline"
          label={t('suggest.reviews')}
          url={googleMapsSearchUrl(reviewsQuery)}
          accessibilityLabel={t('suggest.reviewsAria', { name: place.name })}
          testID={`${testID}-reviews`}
        />
      </View>
    </View>
  );
}

function TextRow({
  item,
  added,
  onAdd,
  testID,
  extraLink,
}: {
  item: TextSuggestion;
  added: boolean;
  onAdd: () => void;
  testID: string;
  extraLink?: { label: string; url: string; accessibilityLabel: string };
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const band = priceBand(item.priceLevel);
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.rowHead}>
        <Text style={styles.rowName}>{item.name}</Text>
        {band ? <Text style={styles.priceBadge}>{band}</Text> : null}
      </View>
      {item.description ? <Text style={styles.rowDescription}>{item.description}</Text> : null}
      <View style={styles.rowActions}>
        <AddButton added={added} onPress={onAdd} name={item.name} testID={`${testID}-add`} />
        {extraLink ? (
          <SmallLink icon="search-outline" label={extraLink.label} url={extraLink.url} accessibilityLabel={extraLink.accessibilityLabel} testID={`${testID}-search`} />
        ) : null}
      </View>
    </View>
  );
}

function EmptyFilters({ onReset }: { onReset: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyText}>{t('suggest.empty')}</Text>
      <Button title={t('filter.reset')} variant="secondary" size="sm" icon="refresh-outline" onPress={onReset} />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Scheda Cibo: piatti tipici + locali
// ─────────────────────────────────────────────────────────────────────────────

export function FoodSuggestionsCard({ trip, section, base }: { trip: Trip; section: Section; base: GeoPoint | null }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const { addItem } = useTrips();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<FoodSuggestData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [prefs, setPrefs] = useState<SuggestionPrefs>(DEFAULT_SUGGESTION_PREFS);
  useEffect(() => {
    let cancelled = false;
    loadSuggestionPrefs().then((stored) => {
      if (!cancelled) setPrefs(stored);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const destination = trip.destination.trim();
  const baseKey = base ? `${base.lat.toFixed(2)},${base.lng.toFixed(2)}` : 'center';
  const prefsKey = `${prefs.foodStyle}:${prefs.budget}`;
  const requestKey = `${destination.toLocaleLowerCase('it-IT')}|${locale}|${baseKey}|${prefsKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  // Chiave per cui è già stato tentato un caricamento automatico (riuscito o fallito):
  // evita che un errore di rete faccia ripartire il caricamento all'infinito.
  const [attemptedKey, setAttemptedKey] = useState<string | null>(null);
  const [remoteServer, setRemoteServer] = useState(false);

  const load = useCallback(
    async (refresh: boolean) => {
      if (!destination) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await fetchFoodSuggestions({ tripId: trip.id, destination, locale, base, refresh, prefs });
        setData(result);
        setLoadedKey(requestKey);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('suggest.error'));
      } finally {
        setAttemptedKey(requestKey);
        setLoading(false);
        setRefreshing(false);
      }
    },
    [destination, trip.id, locale, base, requestKey, t, prefs],
  );

  useEffect(() => {
    if (!(open && destination && loadedKey !== requestKey && attemptedKey !== requestKey && !loading && !refreshing)) return;
    // Deferito in un timer: il caricamento aggiorna lo stato React e non deve avvenire nel corpo sincrono dell'effetto.
    const timer = setTimeout(() => {
      void load(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, destination, loadedKey, attemptedKey, requestKey, loading, refreshing, load]);

  const isAdded = (title: string) => section.items.some((item) => sameTitle(item.title, title));

  const addDish = (dish: TextSuggestion) => {
    const fields: Record<string, string> = {
      kind: t('food.kindDish'),
      place: destination,
      tip: dish.description,
    };
    if (dish.priceLevel) fields.price = priceBand(dish.priceLevel);
    addItem(trip.id, section.id, { title: dish.name, fields });
  };

  const addPlace = (place: PlaceSuggestion) => {
    const tips = [
      place.cuisine ? t('suggest.cuisine', { cuisine: place.cuisine }) : '',
      place.priceLevel ? t('suggest.priceEstimate', { band: priceBand(place.priceLevel) }) : '',
    ].filter(Boolean);
    addItem(trip.id, section.id, {
      title: place.name,
      fields: {
        kind: kindLabel(place.kind, t),
        place: [place.address, destination].filter(Boolean).join(', '),
        tip: tips.join(' · '),
      },
      geo: {
        lat: place.lat,
        lng: place.lng,
        label: `${place.name}, ${destination}`,
        source: 'suggestion',
        fetchedAt: new Date().toISOString(),
      },
    });
  };

  const center = data?.center ? { lat: data.center.lat, lng: data.center.lng } : null;
  const dishes = data ? filterText(data.dishes, filters) : [];
  const places = data ? filterPlaces(data.places, filters, center, base) : [];
  const totalText = data ? data.dishes.length + data.places.length : 0;
  const shownText = dishes.length + places.length;

  return (
    <View style={styles.card} testID="food-suggestions">
      <Pressable
        onPress={() => {
          // Riaprendo la scheda dopo un errore si ritenta una volta (senza loop automatici).
          if (!open) {
            void loadServerUrl()
              .then((url) => setRemoteServer(!isLocalServerUrl(url)))
              .catch(() => undefined);
            if (error && !data) setAttemptedKey(null);
          }
          setOpen((prev) => !prev);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t('suggest.foodTitle')}
        testID="food-suggestions-toggle"
        style={({ pressed }) => [styles.cardHead, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.cardIcon, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="sparkles" size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{t('suggest.foodTitle')}</Text>
          <Text style={styles.cardSubtitle}>
            {destination ? t('suggest.foodSubtitle', { destination }) : t('suggest.noDestination')}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>

      {open ? (
        <View style={styles.cardBody}>
          {!destination ? null : loading ? (
            <View style={{ gap: 8 }}>
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardSubtitle}>{t('suggest.loading')}</Text>
                  {remoteServer ? <Text style={styles.cardSubtitle}>{t('suggest.loadingRemote')}</Text> : null}
                </View>
              </View>
              <SuggestionsSkeleton rows={3} />
            </View>
          ) : error && !data ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText} testID="food-suggestions-error">{error}</Text>
              <View style={styles.errorActions}>
                <Button title={t('suggest.retry')} variant="secondary" size="sm" icon="refresh-outline" onPress={() => void load(false)} testID="food-retry" />
                <Button title={t('suggest.openSettings')} variant="ghost" size="sm" icon="settings-outline" onPress={() => router.push('/settings')} testID="food-open-settings" />
              </View>
            </View>
          ) : data ? (
            <>
              {prefs.foodStyle !== 'any' || prefs.budget !== 'any' ? (
                <Text style={styles.cardSubtitle}>
                  {t('assistant.prefsActive', {
                    style: t(FOOD_STYLE_KEYS[prefs.foodStyle]),
                    budget: t(BUDGET_KEYS[prefs.budget]),
                  })}
                </Text>
              ) : null}
              <SuggestionFilters
                filters={filters}
                onChange={setFilters}
                hasBase={Boolean(base)}
                totalPlaces={data.places.length}
                shownPlaces={places.length}
                locale={locale}
                testID="food-filters"
              />

              <View style={styles.subHead}>
                <Text style={styles.subTitle}>{t('suggest.dishes')}</Text>
                <Text style={styles.sourceTag}>
                  {sourceLabel(data.sources.dishes, t)}
                  {data.generatedAt ? ` · ${t('suggest.updated', { date: formatUpdated(data.generatedAt, locale) })}` : ''}
                </Text>
              </View>
              {data.dishes.length === 0 ? (
                <Text style={styles.emptyText}>{t('suggest.emptyDishes')}</Text>
              ) : dishes.length === 0 ? (
                <EmptyFilters onReset={() => setFilters(EMPTY_FILTERS)} />
              ) : (
                <View style={styles.rows}>
                  {dishes.map((dish, index) => (
                    <TextRow
                      key={`dish-${dish.name}-${index}`}
                      item={dish}
                      added={isAdded(dish.name)}
                      onAdd={() => addDish(dish)}
                      testID={`food-dish-${index}`}
                    />
                  ))}
                </View>
              )}

              <View style={styles.subHead}>
                <Text style={styles.subTitle}>{t('suggest.placesFood')}</Text>
                <Text style={styles.sourceTag}>{sourceLabel(data.sources.places, t)}</Text>
              </View>
              {data.places.length === 0 ? (
                <Text style={styles.emptyText}>{t('suggest.emptyPlaces')}</Text>
              ) : places.length === 0 ? (
                <EmptyFilters onReset={() => setFilters(EMPTY_FILTERS)} />
              ) : (
                <View style={styles.rows}>
                  {places.map((place, index) => (
                    <PlaceRow
                      key={`place-${place.name}-${index}`}
                      place={place}
                      destination={destination}
                      center={center}
                      base={base}
                      added={isAdded(place.name)}
                      onAdd={() => addPlace(place)}
                      locale={locale}
                      testID={`food-place-${index}`}
                    />
                  ))}
                </View>
              )}

              <View style={styles.refreshRow}>
                <Button
                  title={refreshing ? t('suggest.refreshing') : t('suggest.refresh')}
                  icon="refresh-outline"
                  variant="secondary"
                  size="sm"
                  loading={refreshing}
                  onPress={() => void load(true)}
                  testID="food-refresh"
                />
                <Text style={styles.sourceTag}>
                  {t('filter.results', { shown: shownText, total: totalText })}
                </Text>
              </View>
              {error ? <Text style={styles.inlineError}>{error}</Text> : null}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Scheda Pernottamenti: zone consigliate + strutture in zona
// ─────────────────────────────────────────────────────────────────────────────

export function StaysSuggestionsCard({ trip, section, base }: { trip: Trip; section: Section; base: GeoPoint | null }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const { addItem } = useTrips();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<StaysSuggestData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const destination = trip.destination.trim();
  const requestKey = `${destination.toLocaleLowerCase('it-IT')}|${locale}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  // Come per Cibo: un solo tentativo automatico per chiave, i retry restano manuali.
  const [attemptedKey, setAttemptedKey] = useState<string | null>(null);
  const [remoteServer, setRemoteServer] = useState(false);

  const load = useCallback(
    async (refresh: boolean) => {
      if (!destination) return;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await fetchStaysSuggestions({ tripId: trip.id, destination, locale, refresh });
        setData(result);
        setLoadedKey(requestKey);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('suggest.error'));
      } finally {
        setAttemptedKey(requestKey);
        setLoading(false);
        setRefreshing(false);
      }
    },
    [destination, trip.id, locale, requestKey, t],
  );

  useEffect(() => {
    if (!(open && destination && loadedKey !== requestKey && attemptedKey !== requestKey && !loading && !refreshing)) return;
    // Deferito in un timer: il caricamento aggiorna lo stato React e non deve avvenire nel corpo sincrono dell'effetto.
    const timer = setTimeout(() => {
      void load(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, destination, loadedKey, attemptedKey, requestKey, loading, refreshing, load]);

  const isAdded = (title: string) => section.items.some((item) => sameTitle(item.title, title));

  const addArea = (area: TextSuggestion) => {
    addItem(trip.id, section.id, {
      title: area.name,
      fields: { address: `${area.name}, ${destination}` },
      notes: area.description,
    });
  };

  const addStay = (place: PlaceSuggestion) => {
    const notes: string[] = [];
    if (place.rating !== undefined) notes.push(t('suggest.osmStars', { rating: place.rating }));
    if (place.priceLevel) notes.push(t('suggest.priceEstimate', { band: priceBand(place.priceLevel) }));
    addItem(trip.id, section.id, {
      title: place.name,
      fields: {
        address: [place.address, destination].filter(Boolean).join(', '),
      },
      notes: notes.join(' · '),
      geo: {
        lat: place.lat,
        lng: place.lng,
        label: `${place.name}, ${destination}`,
        source: 'suggestion',
        fetchedAt: new Date().toISOString(),
      },
    });
  };

  // Per le strutture il riferimento è il centro della destinazione restituito dal server.
  const center = data?.center ? { lat: data.center.lat, lng: data.center.lng } : null;
  const areas = data ? filterText(data.areas, filters) : [];
  const places = data ? filterPlaces(data.places, filters, center, base) : [];
  const totalText = data ? data.areas.length + data.places.length : 0;

  return (
    <View style={styles.card} testID="stays-suggestions">
      <Pressable
        onPress={() => {
          if (!open) {
            void loadServerUrl()
              .then((url) => setRemoteServer(!isLocalServerUrl(url)))
              .catch(() => undefined);
            if (error && !data) setAttemptedKey(null);
          }
          setOpen((prev) => !prev);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t('suggest.staysTitle')}
        testID="stays-suggestions-toggle"
        style={({ pressed }) => [styles.cardHead, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.cardIcon, { backgroundColor: colors.goldSoft }]}>
          <Ionicons name="bed-outline" size={18} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{t('suggest.staysTitle')}</Text>
          <Text style={styles.cardSubtitle}>
            {destination ? t('suggest.staysSubtitle', { destination }) : t('suggest.noDestination')}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>

      {open ? (
        <View style={styles.cardBody}>
          {!destination ? null : loading ? (
            <View style={{ gap: 8 }}>
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardSubtitle}>{t('suggest.loading')}</Text>
                  {remoteServer ? <Text style={styles.cardSubtitle}>{t('suggest.loadingRemote')}</Text> : null}
                </View>
              </View>
              <SuggestionsSkeleton rows={3} />
            </View>
          ) : error && !data ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText} testID="stays-suggestions-error">{error}</Text>
              <View style={styles.errorActions}>
                <Button title={t('suggest.retry')} variant="secondary" size="sm" icon="refresh-outline" onPress={() => void load(false)} testID="stays-retry" />
                <Button title={t('suggest.openSettings')} variant="ghost" size="sm" icon="settings-outline" onPress={() => router.push('/settings')} testID="stays-open-settings" />
              </View>
            </View>
          ) : data ? (
            <>
              <SuggestionFilters
                filters={filters}
                onChange={setFilters}
                hasBase={Boolean(base)}
                totalPlaces={data.places.length}
                shownPlaces={places.length}
                locale={locale}
                testID="stays-filters"
              />

              <View style={styles.subHead}>
                <Text style={styles.subTitle}>{t('suggest.areas')}</Text>
                <Text style={styles.sourceTag}>
                  {sourceLabel(data.sources.areas, t)}
                  {data.generatedAt ? ` · ${t('suggest.updated', { date: formatUpdated(data.generatedAt, locale) })}` : ''}
                </Text>
              </View>
              {data.areas.length === 0 ? (
                <Text style={styles.emptyText}>{t('suggest.emptyAreas')}</Text>
              ) : areas.length === 0 ? (
                <EmptyFilters onReset={() => setFilters(EMPTY_FILTERS)} />
              ) : (
                <View style={styles.rows}>
                  {areas.map((area, index) => (
                    <TextRow
                      key={`area-${area.name}-${index}`}
                      item={area}
                      added={isAdded(area.name)}
                      onAdd={() => addArea(area)}
                      testID={`stays-area-${index}`}
                      extraLink={{
                        label: t('suggest.searchHotels'),
                        url: googleMapsSearchUrl(`hotel ${area.name} ${destination}`),
                        accessibilityLabel: t('suggest.searchHotelsAria', { area: area.name }),
                      }}
                    />
                  ))}
                </View>
              )}

              <View style={styles.subHead}>
                <Text style={styles.subTitle}>{t('suggest.placesStays')}</Text>
                <Text style={styles.sourceTag}>{sourceLabel(data.sources.places, t)}</Text>
              </View>
              {data.places.length === 0 ? (
                <Text style={styles.emptyText}>{t('suggest.emptyStays')}</Text>
              ) : places.length === 0 ? (
                <EmptyFilters onReset={() => setFilters(EMPTY_FILTERS)} />
              ) : (
                <View style={styles.rows}>
                  {places.map((place, index) => (
                    <PlaceRow
                      key={`stay-${place.name}-${index}`}
                      place={place}
                      destination={destination}
                      center={center}
                      base={base}
                      added={isAdded(place.name)}
                      onAdd={() => addStay(place)}
                      locale={locale}
                      testID={`stays-place-${index}`}
                    />
                  ))}
                </View>
              )}

              <View style={styles.refreshRow}>
                <Button
                  title={refreshing ? t('suggest.refreshing') : t('suggest.refresh')}
                  icon="refresh-outline"
                  variant="secondary"
                  size="sm"
                  loading={refreshing}
                  onPress={() => void load(true)}
                  testID="stays-refresh"
                />
                <Text style={styles.sourceTag}>
                  {t('filter.results', { shown: areas.length + places.length, total: totalText })}
                </Text>
              </View>
              {error ? <Text style={styles.inlineError}>{error}</Text> : null}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Distanza e durata stimate a piedi tra due punti (per riepiloghi). */
export function walkingEstimateLabel(from: GeoPoint, to: GeoPoint, locale: Locale): string {
  return formatRouteEstimate(estimateRoute(from, to, 'walking'), 'walking', locale);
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
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14 },
  cardIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 15.5, color: colors.ink },
  cardSubtitle: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft, marginTop: 2 },
  cardBody: { paddingHorizontal: 14, paddingBottom: 14, gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  emptyBox: { alignItems: 'center', gap: 9, paddingVertical: 10 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.inkSoft },
  inlineError: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger },

  filters: { gap: 7, backgroundColor: colors.bg, borderRadius: radius.md, padding: 11 },
  filterGroupLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.muted,
    marginTop: 2,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.inkSoft },
  pillTextSelected: { color: colors.bg },
  filterFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 3 },
  filterCount: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.ink },
  resetText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.primary },
  filterNote: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.muted },

  subHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  subTitle: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
  sourceTag: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, flexShrink: 1, textAlign: 'right' },

  rows: { gap: 9 },
  row: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
    gap: 6,
  },
  rowHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  rowName: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.ink },
  rowBadges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  priceBadge: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.success, letterSpacing: 0.5 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.goldSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  ratingText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.ink },
  rowMeta: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft },
  rowDescription: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18.5, color: colors.inkSoft },
  distanceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  distanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  distanceText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.inkSoft },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 3 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  addBtnDone: { backgroundColor: colors.successSoft },
  addBtnText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.onPrimary },
  addBtnTextDone: { color: colors.success },
  smallLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  smallLinkText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.teal },
  refreshRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
});
