import { Ionicons } from '@expo/vector-icons';
import { formatDateIt, isValidISODate, weatherInfo, type Locale, type WeatherDay } from '@bussola/core';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fetchWeather } from '@/lib/geo';
import { useI18n } from '@/lib/i18n';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import { Skeleton } from './Skeleton';

export interface WeatherState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  days: WeatherDay[];
  error?: string;
}

/** Carica le previsioni della destinazione (cache 3 ore, fallback offline all'ultima cache). */
export function useWeather(destination: string, locale: Locale): WeatherState {
  const clean = destination.trim();
  const key = `${clean.toLocaleLowerCase('it-IT')}|${locale}`;
  const [result, setResult] = useState<{ key: string; days: WeatherDay[]; error?: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (clean.length < 2) return;
    fetchWeather(clean, locale)
      .then((data) => {
        if (!cancelled) setResult({ key, days: data.days });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({ key, days: [], error: error instanceof Error ? error.message : undefined });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [clean, locale, key]);

  if (clean.length < 2) return { status: 'idle', days: [] };
  // Risultato per la destinazione/lingua correnti: pronto o in errore.
  if (result && result.key === key) {
    if (result.error && result.days.length === 0) return { status: 'error', days: [], error: result.error };
    return { status: 'ready', days: result.days };
  }
  // In attesa del nuovo risultato: mostriamo intanto i giorni già in cache (se ci sono).
  if (result && result.days.length > 0) return { status: 'ready', days: result.days };
  return { status: 'loading', days: [] };
}

function dayLabel(iso: string, locale: Locale): string {
  try {
    const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
    const date = new Date(y, m - 1, d);
    const tag = locale === 'en' ? 'en-GB' : 'it-IT';
    const weekday = date.toLocaleDateString(tag, { weekday: 'short' });
    return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${formatDateIt(iso, locale)}`;
  } catch {
    return formatDateIt(iso, locale);
  }
}

/**
 * Scheda meteo (F9) per la destinazione del viaggio: mostra solo le date richieste
 * (oggi, giorno del piano) oppure i primi giorni disponibili.
 */
export function WeatherCard({
  destination,
  dates,
  compact = false,
}: {
  destination: string;
  /** Date ISO da mostrare (es. oggi o il giorno selezionato). Se assente: primi 4 giorni. */
  dates?: string[];
  compact?: boolean;
}) {
  const { locale, t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const weather = useWeather(destination, locale);
  const wanted = (dates ?? []).filter((d) => isValidISODate(d));
  const shown = wanted.length > 0 ? weather.days.filter((d) => wanted.includes(d.date)) : weather.days.slice(0, 4);

  if (destination.trim().length < 2) {
    return (
      <View style={styles.card}>
        <View style={styles.head}>
          <Ionicons name="partly-sunny-outline" size={16} color={colors.gold} />
          <Text style={styles.heading}>{t('today.weatherTitle')}</Text>
        </View>
        <Text style={styles.note}>{t('today.weatherNeedDestination')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.card} testID="weather-card">
      <View style={styles.head}>
        <Ionicons name="partly-sunny-outline" size={16} color={colors.gold} />
        <Text style={styles.heading}>{t('today.weatherTitle')}</Text>
        <Text style={styles.city} numberOfLines={1}>
          {destination}
        </Text>
      </View>
      {weather.status === 'loading' && weather.days.length === 0 ? (
        <View style={styles.skeletonRow}>
          <Skeleton width={110} height={30} borderRadius={12} />
          <Skeleton width={110} height={30} borderRadius={12} />
        </View>
      ) : null}
      {weather.status === 'error' && weather.days.length === 0 ? (
        <Text style={styles.note}>{weather.error || t('today.weatherUnavailable')}</Text>
      ) : null}
      {weather.status === 'ready' && shown.length === 0 ? <Text style={styles.note}>{t('today.weatherNoDays')}</Text> : null}
      {shown.length > 0 ? (
        <View style={styles.daysRow}>
          {shown.slice(0, compact ? 4 : 6).map((day) => {
            const info = weatherInfo(day.code, locale);
            return (
              <View key={day.date} style={styles.day}>
                <Text style={styles.dayLabel} numberOfLines={1}>
                  {day.date === new Date().toISOString().slice(0, 10) ? t('plan.today') : dayLabel(day.date, locale)}
                </Text>
                <Text style={styles.emoji}>{info.emoji}</Text>
                <Text style={styles.temps}>
                  {Math.round(day.tMin)}° / {Math.round(day.tMax)}°
                </Text>
                <Text style={styles.cond} numberOfLines={1}>
                  {info.label}
                </Text>
                {day.precipitation !== null && day.precipitation >= 20 ? (
                  <Text style={styles.rain}>💧 {day.precipitation}%</Text>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 13,
      gap: 9,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    heading: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink },
    city: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted, flex: 1, textAlign: 'right' },
    note: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18.5, color: colors.inkSoft },
    skeletonRow: { flexDirection: 'row', gap: 8 },
    daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    day: {
      flexGrow: 1,
      flexBasis: 98,
      minWidth: 92,
      backgroundColor: colors.bg,
      borderRadius: radius.md,
      paddingHorizontal: 10,
      paddingVertical: 9,
      alignItems: 'center',
      gap: 1,
    },
    dayLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.inkSoft },
    emoji: { fontSize: 22, lineHeight: 28 },
    temps: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
    cond: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted, textAlign: 'center' },
    rain: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.teal },
  });
