import { Ionicons } from '@expo/vector-icons';
import {
  coverColor,
  findTripBase,
  formatDateRange,
  getTemplate,
  getTripStatusInfo,
  sectionDisplayTitle,
  sectionProgress,
  todayISO,
  type Section,
  type Trip,
  type TripStatus,
} from '@bussola/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ItemCard } from '@/components/ItemCard';
import { PackingSuggestions } from '@/components/PackingSuggestions';
import { ProgressBar } from '@/components/ProgressBar';
import { FoodSuggestionsCard, StaysSuggestionsCard } from '@/components/Suggestions';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { colors, fonts, layout, radius, shadow, type } from '@/lib/theme';

const STATUS_PILL: Record<TripStatus, { bg: string; fg: string }> = {
  upcoming: { bg: 'rgba(255,255,255,0.92)', fg: '#1E2A30' },
  ongoing: { bg: '#F6C453', fg: '#3A2905' },
  past: { bg: 'rgba(20,28,32,0.38)', fg: '#FFFFFF' },
  draft: { bg: 'rgba(255,255,255,0.82)', fg: '#1E2A30' },
};

export default function TripDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { hydrated, getTrip, toggleItem } = useTrips();
  const trip = getTrip(tripId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Se la sezione attiva viene eliminata (o aggiunta dall'AI), la selezione effettiva
  // ricade sulla prima sezione disponibile senza bisogno di effetti o stato extra.
  const { t } = useI18n();
  if (!hydrated) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={styles.notFound}>
        <View style={styles.notFoundIcon}>
          <Ionicons name="map-outline" size={32} color={colors.primary} />
        </View>
        <Text style={styles.notFoundTitle}>{t('trip.notFoundTitle')}</Text>
        <Text style={styles.notFoundText}>{t('trip.notFoundText')}</Text>
        <Button title={t('common.home')} icon="home-outline" onPress={() => router.replace('/')} testID="not-found-home" />
      </View>
    );
  }

  return <TripDetail trip={trip} activeId={activeId} setActiveId={setActiveId} scrollRef={scrollRef} insetsTop={insets.top} insetsBottom={insets.bottom} onToggle={(sectionId, itemId) => toggleItem(trip.id, sectionId, itemId)} />;
}

interface TripDetailProps {
  trip: Trip;
  activeId: string | null;
  setActiveId: (id: string) => void;
  scrollRef: React.RefObject<ScrollViewInstance | null>;
  insetsTop: number;
  insetsBottom: number;
  onToggle: (sectionId: string, itemId: string) => void;
}

function TripDetail({ trip, activeId, setActiveId, scrollRef, insetsTop, insetsBottom, onToggle }: TripDetailProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const cover = coverColor(trip.color);
  const status = getTripStatusInfo(trip, todayISO(), locale);
  const pill = STATUS_PILL[status.status];
  const activeSection = trip.sections.find((s) => s.id === activeId) ?? trip.sections[0] ?? null;
  const template = activeSection ? getTemplate(activeSection.type, locale) : null;
  const activeTitle = activeSection ? sectionDisplayTitle(activeSection, locale) : '';
  const base = findTripBase(trip);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const openSections = () => router.push({ pathname: '/trip/[id]/sections', params: { id: trip.id } });
  const openAssistant = () => router.push({ pathname: '/trip/[id]/assistant', params: { id: trip.id } });
  const openNewItem = () => {
    if (activeSection) {
      router.push({ pathname: '/trip/[id]/item', params: { id: trip.id, sectionId: activeSection.id } });
    } else {
      openSections();
    }
  };
  const openEditItem = (sectionId: string, itemId: string) =>
    router.push({ pathname: '/trip/[id]/item', params: { id: trip.id, sectionId, itemId } });

  const selectSection = (id: string) => {
    setActiveId(id);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.headerOuter, { backgroundColor: cover.from }]}>
        <LinearGradient colors={[cover.from, cover.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insetsTop + 10 }]}>
          <Text style={styles.headerBigEmoji}>{trip.emoji}</Text>
          <View style={styles.headerColumn}>
            <View style={styles.headerTopRow}>
              <IconButton
                icon="chevron-back"
                onPress={goBack}
                accessibilityLabel={t('common.back')}
                color={colors.white}
                backgroundColor="rgba(255,255,255,0.16)"
                borderColor="rgba(255,255,255,0.12)"
                testID="trip-back"
              />
              <View style={styles.headerActions}>
                <IconButton
                  icon="map-outline"
                  onPress={() => router.push({ pathname: '/trip/[id]/map', params: { id: trip.id } })}
                  accessibilityLabel={t('trip.mapAria')}
                  color={colors.white}
                  backgroundColor="rgba(255,255,255,0.16)"
                  borderColor="rgba(255,255,255,0.12)"
                  testID="trip-map-top"
                />
                <IconButton
                  icon="options-outline"
                  onPress={openSections}
                  accessibilityLabel={t('trip.manageSectionsAria')}
                  color={colors.white}
                  backgroundColor="rgba(255,255,255,0.16)"
                  borderColor="rgba(255,255,255,0.12)"
                  testID="trip-sections-top"
                />
                <IconButton
                  icon="create-outline"
                  onPress={() => router.push({ pathname: '/trip/[id]/edit', params: { id: trip.id } })}
                  accessibilityLabel={t('trip.editAria')}
                  color={colors.white}
                  backgroundColor="rgba(255,255,255,0.16)"
                  borderColor="rgba(255,255,255,0.12)"
                  testID="trip-edit-top"
                />
              </View>
            </View>

            <View style={styles.headerMetaRow}>
              <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
                <Text style={[styles.statusText, { color: pill.fg }]}>{status.label}</Text>
              </View>
              <Text style={styles.statusDetail} numberOfLines={1}>
                {status.detail}
              </Text>
            </View>

            {trip.destination ? (
              <Text style={styles.headerDestination} numberOfLines={1}>
                {trip.destination}
              </Text>
            ) : null}
            <Text style={styles.headerName} testID="trip-title">
              {trip.name}
            </Text>
            <View style={styles.headerDateRow}>
              <Ionicons name="calendar-outline" size={15} color="rgba(255,255,255,0.86)" />
              <Text style={styles.headerDate}>{formatDateRange(trip.startDate, trip.endDate, locale)}</Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insetsBottom + 128 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentColumn}>
          {trip.sections.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabsScroll}
              contentContainerStyle={styles.tabsRow}
            >
              {trip.sections.map((section) => {
                const isInventory = section.type === 'inventory';
                const p = isInventory ? sectionProgress(section) : null;
                return (
                  <Chip
                    key={section.id}
                    emoji={section.icon}
                    label={sectionDisplayTitle(section, locale)}
                    count={p ? `${p.done}/${p.total}` : section.items.length}
                    selected={activeSection?.id === section.id}
                    onPress={() => selectSection(section.id)}
                    testID={`section-tab-${section.type}`}
                  />
                );
              })}
              <Chip
                leading={<Ionicons name="options-outline" size={16} color={colors.inkSoft} />}
                label={t('trip.organizeChip')}
                onPress={openSections}
                testID="section-tab-manage"
              />
            </ScrollView>
          ) : null}

          {!activeSection || !template ? (
            <View style={styles.noSections}>
              <View style={styles.noSectionsIcon}>
                <Ionicons name="albums-outline" size={30} color={colors.primary} />
              </View>
              <Text style={styles.noSectionsTitle}>{t('trip.noSectionsTitle')}</Text>
              <Text style={styles.noSectionsText}>{t('trip.noSectionsText')}</Text>
              <View style={styles.noSectionsActions}>
                <Button title={t('trip.addSection')} icon="add" fullWidth onPress={openSections} testID="empty-add-section" />
                <Button title={t('trip.askAiCreate')} icon="sparkles-outline" variant="secondary" fullWidth onPress={openAssistant} testID="empty-open-assistant" />
              </View>
            </View>
          ) : (
            <View style={styles.sectionBody}>
              <View style={styles.sectionIntro}>
                <Text style={styles.sectionTitle}>{activeTitle}</Text>
                <Text style={styles.sectionDescription}>{template.description}</Text>
              </View>

              {activeSection.type === 'inventory' ? <ChecklistProgress section={activeSection} /> : null}

              {activeSection.type === 'tickets' ? (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/trip/[id]/import', params: { id: trip.id, sectionId: activeSection.id } })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('trip.importTicket')}
                  testID="open-import"
                  style={({ pressed }) => [styles.importCard, pressed && { opacity: 0.85 }]}
                >
                  <View style={styles.importIcon}>
                    <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.importTitle}>{t('trip.importTicket')}</Text>
                    <Text style={styles.importText}>{t('trip.importTicketHint')}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ) : null}

              {activeSection.type === 'food' ? <FoodSuggestionsCard trip={trip} section={activeSection} base={base} /> : null}
              {activeSection.type === 'lodging' ? <StaysSuggestionsCard trip={trip} section={activeSection} base={base} /> : null}
              {activeSection.type === 'inventory' ? <PackingSuggestions trip={trip} section={activeSection} /> : null}

              {activeSection.items.length === 0 ? (
                <SectionEmpty section={activeSection} onAdd={openNewItem} onAskAi={openAssistant} />
              ) : (
                <View style={styles.items}>
                  {activeSection.items.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      section={activeSection}
                      base={base}
                      onPress={() => openEditItem(activeSection.id, item.id)}
                      onToggle={
                        activeSection.type === 'inventory'
                          ? () => onToggle(activeSection.id, item.id)
                          : undefined
                      }
                    />
                  ))}
                  <Pressable
                    onPress={openNewItem}
                    accessibilityRole="button"
                    accessibilityLabel={template.addLabel}
                    testID="add-item-inline"
                    style={({ pressed }) => [styles.addInline, pressed && { opacity: 0.7 }]}
                  >
                    <Ionicons name="add-circle-outline" size={19} color={colors.primary} />
                    <Text style={styles.addInlineText}>{template.addLabel}</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.fabWrap, { bottom: insetsBottom + 16 }]} pointerEvents="box-none">
        <View style={styles.fabRow}>
          <Pressable
            onPress={openAssistant}
            testID="open-assistant-fab"
            accessibilityRole="button"
            accessibilityLabel={t('trip.aiFabAria')}
            style={({ pressed }) => [styles.aiFab, shadow.fab, pressed && styles.fabPressed]}
          >
            <Ionicons name="sparkles" size={18} color="#F6C453" />
            <Text style={styles.aiFabText}>{t('trip.aiFab')}</Text>
          </Pressable>
          <Pressable
            onPress={openNewItem}
            testID="add-item-fab"
            accessibilityRole="button"
            accessibilityLabel={template ? template.addLabel : t('trip.addSectionFab')}
            style={({ pressed }) => [styles.addFab, shadow.fab, pressed && styles.fabPressed]}
          >
            <Ionicons name="add" size={21} color={colors.white} />
            <Text style={styles.addFabText}>{template ? template.addLabel : t('trip.addSectionFab')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function ChecklistProgress({ section }: { section: Section }) {
  const { t } = useI18n();
  const { done, total } = sectionProgress(section);
  const ratio = total > 0 ? done / total : 0;
  const hint =
    total === 0
      ? t('checklist.emptyHint')
      : done === total
        ? t('checklist.completeHint')
        : done === 0
          ? t('checklist.zeroHint')
          : total - done === 1
            ? t('checklist.missingOne', { count: 1 })
            : t('checklist.missingMany', { count: total - done });
  return (
    <View style={styles.progressCard}>
      <View style={styles.progressTopRow}>
        <Text style={styles.progressTitle}>
          {done === 1 && total === 1
            ? t('checklist.progressOne', { done, total })
            : t('checklist.progressMany', { done, total })}
        </Text>
        <Text style={styles.progressPct}>{Math.round(ratio * 100)}%</Text>
      </View>
      <ProgressBar value={ratio} height={9} color={total > 0 && done === total ? colors.success : colors.teal} trackColor={colors.bgDeep} />
      <Text style={styles.progressHint}>{hint}</Text>
    </View>
  );
}

function SectionEmpty({ section, onAdd, onAskAi }: { section: Section; onAdd: () => void; onAskAi: () => void }) {
  const { locale, t } = useI18n();
  const template = getTemplate(section.type, locale);
  return (
    <View style={styles.emptyCard}>
      <View style={[styles.emptyIcon, { backgroundColor: template.accent }]}>
        <Text style={styles.emptyEmoji}>{section.icon}</Text>
      </View>
      <Text style={styles.emptyTitle}>{t('trip.emptyTitle')}</Text>
      <Text style={styles.emptyText}>{t('trip.emptyText', { section: sectionDisplayTitle(section, locale) })}</Text>
      <View style={styles.emptyActions}>
        <Button title={template.addLabel} icon="add" onPress={onAdd} testID="empty-add-item" />
        <Button title={t('trip.askAi')} icon="sparkles-outline" variant="secondary" onPress={onAskAi} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  notFound: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  notFoundIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  notFoundTitle: { fontFamily: fonts.displayBold, fontSize: 25, color: colors.ink },
  notFoundText: { ...type.body, textAlign: 'center', marginBottom: 12, maxWidth: 360 },

  headerOuter: { width: '100%' },
  header: {
    paddingHorizontal: layout.gutter,
    paddingBottom: 24,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: 'hidden',
    width: '100%',
  },
  headerBigEmoji: {
    position: 'absolute',
    right: -6,
    bottom: -34,
    fontSize: 150,
    lineHeight: 170,
    opacity: 0.16,
    transform: [{ rotate: '-8deg' }],
  },
  headerColumn: { width: '100%', maxWidth: layout.maxWidth - layout.gutter * 2, alignSelf: 'center' },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 20, flexWrap: 'wrap' },
  statusPill: { borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  statusText: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.2 },
  statusDetail: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.86)', flexShrink: 1 },
  headerDestination: {
    fontFamily: fonts.semibold,
    fontSize: 11.5,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.82)',
    marginTop: 16,
  },
  headerName: {
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 37,
    color: colors.white,
    letterSpacing: -0.4,
    marginTop: 3,
    paddingRight: 30,
  },
  headerDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  headerDate: { fontFamily: fonts.medium, fontSize: 13.5, color: 'rgba(255,255,255,0.9)' },

  scroll: { flex: 1 },
  scrollContent: { paddingTop: 4 },
  contentColumn: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  tabsScroll: { marginTop: 10 },
  tabsRow: { paddingHorizontal: layout.gutter, gap: 8, paddingRight: layout.gutter + 8 },

  sectionBody: { paddingHorizontal: layout.gutter, paddingTop: 18, gap: 14 },
  sectionIntro: { gap: 4 },
  sectionTitle: { fontFamily: fonts.displayBold, fontSize: 25, lineHeight: 30, color: colors.ink, letterSpacing: -0.2 },
  sectionDescription: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.inkSoft },
  items: { gap: 11 },

  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    gap: 9,
  },
  importCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 13,
  },
  importIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.ink },
  importText: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft, marginTop: 1 },
  progressTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.ink },
  progressPct: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.teal },
  progressHint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.inkSoft },

  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 8,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyEmoji: { fontSize: 30, lineHeight: 38 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.ink },
  emptyText: { ...type.small, textAlign: 'center', maxWidth: 380, lineHeight: 19.5, marginBottom: 8 },
  emptyActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 9 },

  addInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
  },
  addInlineText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.primary },

  noSections: {
    alignItems: 'center',
    marginHorizontal: layout.gutter,
    marginTop: 18,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
    gap: 8,
  },
  noSectionsIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  noSectionsTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  noSectionsText: { ...type.small, textAlign: 'center', lineHeight: 19.5, maxWidth: 400, marginBottom: 8 },
  noSectionsActions: { width: '100%', maxWidth: 360, gap: 9 },

  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fabRow: {
    width: '100%',
    maxWidth: layout.maxWidth,
    paddingHorizontal: layout.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  aiFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  aiFabText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  addFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 50,
    paddingLeft: 12,
    paddingRight: 17,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexShrink: 1,
  },
  addFabText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white, flexShrink: 1 },
  fabPressed: { opacity: 0.9, transform: [{ scale: 0.97 }] },
});
