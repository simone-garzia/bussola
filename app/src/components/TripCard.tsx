import { Ionicons } from '@expo/vector-icons';
import {
  SECTION_TEMPLATES,
  collectAgendaEvents,
  coverColor,
  daysBetween,
  formatDateRange,
  getTripStatusInfo,
  nextAgendaEvent,
  sectionProgress,
  todayISO,
  tripStats,
  type Trip,
  type TripStatus,
} from '@bussola/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '@/lib/i18n';
import { fonts, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import { missingPrepCount } from '@/lib/tripInsights';
import { ProgressBar } from './ProgressBar';

const STATUS_PILL: Record<TripStatus, { bg: string; fg: string }> = {
  upcoming: { bg: 'rgba(255,255,255,0.92)', fg: '#1E2A30' },
  ongoing: { bg: '#F6C453', fg: '#3A2905' },
  past: { bg: 'rgba(20,28,32,0.38)', fg: '#FFFFFF' },
  draft: { bg: 'rgba(255,255,255,0.82)', fg: '#1E2A30' },
};

export function TripCard({ trip }: { trip: Trip }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { locale, t } = useI18n();
  const cover = coverColor(trip.color);
  const status = getTripStatusInfo(trip, todayISO(), locale);
  const stats = tripStats(trip);
  const mini = trip.sections.slice(0, 6);
  const extra = trip.sections.length - mini.length;
  const inventory = trip.sections.find((s) => s.type === 'inventory');
  const invProgress = inventory ? sectionProgress(inventory) : null;
  const pill = STATUS_PILL[status.status];

  // Informazioni rapide (U2): prossimo impegno se in corso, countdown se in arrivo.
  const today = todayISO();
  let infoText: string | null = null;
  if (status.status === 'ongoing') {
    const next = nextAgendaEvent(collectAgendaEvents(trip, locale), new Date());
    infoText = next
      ? next.event.time
        ? t('home.nextEventTime', { title: next.event.title, time: next.event.time })
        : t('home.nextEvent', { title: next.event.title })
      : t('home.noMoreEvents');
  } else if (status.status === 'upcoming' && trip.startDate) {
    const days = daysBetween(today, trip.startDate);
    infoText = days <= 0 ? t('trip.today') : days === 1 ? t('trip.tomorrow') : t('trip.daysToGo', { days });
  }
  const missing = status.status === 'past' ? 0 : missingPrepCount(trip, locale);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
      testID={`trip-card-${trip.id}`}
      accessibilityRole="button"
      accessibilityLabel={t('card.openAria', { name: trip.name })}
      style={({ pressed }) => [styles.card, shadow.card, pressed && styles.pressed]}
    >
      <LinearGradient colors={[cover.from, cover.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
        <Text style={styles.bigEmoji}>{trip.emoji}</Text>
        <View style={styles.topRow}>
          <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
            <Text style={[styles.statusText, { color: pill.fg }]}>{status.label}</Text>
          </View>
          <View style={styles.emojiBadge}>
            <Text style={styles.emojiBadgeText}>{trip.emoji}</Text>
          </View>
        </View>
        <View style={styles.coverBottom}>
          {trip.destination ? (
            <Text style={styles.destination} numberOfLines={1}>
              {trip.destination}
            </Text>
          ) : null}
          <Text style={styles.name} numberOfLines={2}>
            {trip.name}
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <View style={styles.rowBetween}>
          <View style={styles.rowCenter}>
            <Ionicons name="calendar-outline" size={15} color={colors.inkSoft} />
            <Text style={styles.dateText} numberOfLines={1}>
              {formatDateRange(trip.startDate, trip.endDate, locale)}
            </Text>
          </View>
          <Text style={styles.metaText}>
            {stats.itemCount === 1 ? t('card.itemsOne', { count: 1 }) : t('card.itemsMany', { count: stats.itemCount })}
          </Text>
        </View>

        {/* Icone delle sezioni su una riga a capo libero e, sotto, la barra valigia a tutta larghezza:
            così non si sovrappongono quando le sezioni sono tante. */}
        <View style={styles.iconRow}>
          {mini.map((section) => (
            <View
              key={section.id}
              style={[styles.miniIcon, { backgroundColor: SECTION_TEMPLATES[section.type].accent }]}
            >
              <Text style={styles.miniEmoji}>{section.icon}</Text>
            </View>
          ))}
          {extra > 0 ? <Text style={styles.moreText}>+{extra}</Text> : null}
          {mini.length === 0 ? <Text style={styles.metaText}>{t('card.noSections')}</Text> : null}
        </View>
        {invProgress ? (
          <View style={styles.invWrap}>
            <ProgressBar
              value={invProgress.total ? invProgress.done / invProgress.total : 0}
              height={6}
              style={styles.invBar}
            />
            <Text style={styles.invText} numberOfLines={1}>
              {t('card.packedShort', { done: invProgress.done, total: invProgress.total })}
            </Text>
          </View>
        ) : null}

        {infoText ? (
          <View style={styles.infoRow}>
            <Ionicons
              name={status.status === 'ongoing' ? 'time-outline' : 'hourglass-outline'}
              size={14}
              color={colors.primary}
            />
            <Text style={styles.infoText} numberOfLines={1}>
              {infoText}
            </Text>
            {status.status !== 'past' && missing > 0 ? (
              <Text style={styles.missingText} numberOfLines={1}>
                {missing === 1 ? t('home.missingOne') : t('home.missingMany', { count: missing })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.95, transform: [{ scale: 0.992 }] },
  cover: {
    padding: 18,
    minHeight: 148,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  bigEmoji: {
    position: 'absolute',
    right: -14,
    bottom: -30,
    fontSize: 128,
    lineHeight: 150,
    opacity: 0.16,
    transform: [{ rotate: '-8deg' }],
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusPill: { borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  statusText: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.2 },
  emojiBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBadgeText: { fontSize: 22, lineHeight: 28 },
  coverBottom: { marginTop: 16, paddingRight: 42 },
  destination: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.82)',
    marginBottom: 4,
  },
  name: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    lineHeight: 31,
    color: colors.white,
    letterSpacing: -0.3,
  },
  body: { paddingHorizontal: 16, paddingVertical: 14, gap: 11 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dateText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink, flexShrink: 1 },
  metaText: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', rowGap: 6 },
  miniIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniEmoji: { fontSize: 13.5, lineHeight: 19 },
  moreText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted, marginLeft: 2 },
  invWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  invBar: { flex: 1 },
  invText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.inkSoft, flexShrink: 0 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  infoText: { flex: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: colors.ink },
  missingText: { fontFamily: fonts.medium, fontSize: 11, color: colors.muted, flexShrink: 0, maxWidth: '48%' },
});
