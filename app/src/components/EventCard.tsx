import { Ionicons } from '@expo/vector-icons';
import {
  agendaTypeLabel,
  googleMapsPlaceUrl,
  type AgendaEvent,
  type AgendaEventType,
  type Locale,
  type TravelMode,
} from '@bussola/core';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/lib/i18n';
import { fonts, radius, spacing, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { IoniconName } from './Button';

export function eventIcon(type: AgendaEventType, fallback?: string): { icon: IoniconName | null; emoji: string } {
  switch (type) {
    case 'flight':
    case 'flightArrival':
      return { icon: 'airplane', emoji: '' };
    case 'checkIn':
      return { icon: 'log-in-outline', emoji: '' };
    case 'checkOut':
      return { icon: 'log-out-outline', emoji: '' };
    case 'transport':
      return { icon: 'train-outline', emoji: '' };
    case 'booking':
      return { icon: 'ticket-outline', emoji: '' };
    default:
      return { icon: null, emoji: fallback ?? '📌' };
  }
}

export function eventTypeColors(type: AgendaEventType, colors: Palette): { bg: string; fg: string } {
  switch (type) {
    case 'flight':
    case 'flightArrival':
      return { bg: colors.tealSoft, fg: colors.teal };
    case 'checkIn':
    case 'checkOut':
      return { bg: colors.goldSoft, fg: colors.gold };
    case 'transport':
      return { bg: colors.primarySoft, fg: colors.primary };
    case 'booking':
      return { bg: colors.goldSoft, fg: colors.gold };
    default:
      return { bg: colors.surfaceAlt, fg: colors.inkSoft };
  }
}

/** Codice di prenotazione/conferma dell'evento, se presente. */
export function eventCode(event: AgendaEvent): string {
  const code = (event.fields.confirmation ?? '').trim();
  return code;
}

export function openEventDirections(event: AgendaEvent): void {
  if (!event.geo) return;
  const url = googleMapsPlaceUrl(event.geo, event.geo.label || event.title);
  void Linking.openURL(url).catch(() => undefined);
}

export function EventCard({
  event,
  locale,
  highlight = false,
  legLabel,
  onPress,
}: {
  event: AgendaEvent;
  locale: Locale;
  highlight?: boolean;
  legLabel?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useI18n();
  const { icon, emoji } = eventIcon(event.type, event.sectionIcon);
  const tone = eventTypeColors(event.type, colors);
  const code = eventCode(event);
  const subParts = [event.sectionTitle];
  const typeLabel = agendaTypeLabel(event.type, locale);
  if (event.type !== 'flexible') subParts.push(typeLabel);
  const body = (
    <View style={[styles.card, highlight && styles.cardHighlight]}>
      <View style={styles.timeCol}>
        <Text style={[styles.time, highlight && { color: colors.primary }]}>{event.time ?? '—'}</Text>
        <Text style={styles.timeMeta}>{event.fixed ? t('plan.fixed') : t('plan.flexible')}</Text>
      </View>
      <View style={[styles.iconBubble, { backgroundColor: tone.bg }]}>
        {icon ? <Ionicons name={icon} size={18} color={tone.fg} /> : <Text style={styles.emoji}>{emoji}</Text>}
      </View>
      <View style={styles.body}>
        {legLabel ? (
          <View style={styles.legRow}>
            <Ionicons name="walk-outline" size={12} color={colors.muted} />
            <Text style={styles.legText}>{legLabel}</Text>
          </View>
        ) : null}
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {subParts.join(' · ')}
        </Text>
        {code ? (
          <View style={styles.codeRow}>
            <Ionicons name="key-outline" size={12} color={colors.gold} />
            <Text style={styles.codeText} selectable>
              {t('today.codeLabel')}: {code}
            </Text>
          </View>
        ) : null}
        {event.geo?.label ? (
          <Text style={styles.meta} numberOfLines={2}>
            {event.geo.label}
          </Text>
        ) : null}
        {event.notes ? (
          <Text style={styles.notes} numberOfLines={2}>
            {event.notes}
          </Text>
        ) : null}
      </View>
      {event.geo ? (
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            openEventDirections(event);
          }}
          accessibilityRole="link"
          accessibilityLabel={t('today.tapForDirections')}
          hitSlop={8}
          style={({ pressed }) => [styles.dirBtn, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="navigate-outline" size={17} color={colors.teal} />
        </Pressable>
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={event.title} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      {body}
    </Pressable>
  );
}

/** Etichetta compatta del tempo di percorrenza tra due eventi consecutivi. */
export function legLabelFor(distanceMeters: number, durationSeconds: number, mode: TravelMode, locale: Locale): string {
  const formatDistance = (m: number): string =>
    m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1).replace('.', locale === 'en' ? '.' : ',')} km` : `${Math.round(m)} m`;
  const minutes = Math.max(1, Math.round(durationSeconds / 60));
  return `${formatDistance(distanceMeters)} · ${minutes} min ${locale === 'en' ? 'on foot' : 'a piedi'} (${mode === 'walking' ? '' : mode})`.replace(' ()', '');
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 12,
    },
    cardHighlight: {
      borderColor: colors.primary,
      borderWidth: 1.5,
      backgroundColor: colors.surface,
    },
    timeCol: { width: 52, alignItems: 'flex-start', paddingTop: 1 },
    time: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.ink, letterSpacing: 0.1 },
    timeMeta: { fontFamily: fonts.medium, fontSize: 10, color: colors.muted, marginTop: 2 },
    iconBubble: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emoji: { fontSize: 16, lineHeight: 22 },
    body: { flex: 1, gap: 2 },
    legRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
    legText: { fontFamily: fonts.medium, fontSize: 11, color: colors.muted },
    title: { fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 19.5, color: colors.ink },
    meta: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.inkSoft },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    codeText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
    notes: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: colors.muted, marginTop: 2 },
    dirBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.xs,
    },
  });
