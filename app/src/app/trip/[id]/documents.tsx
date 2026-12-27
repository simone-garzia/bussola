import { Ionicons } from '@expo/vector-icons';
import {
  normalizeLink,
  sectionDisplayTitle,
  type Attachment,
  type Locale,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/Field';
import { attachmentIcon, tryOpenAttachment } from '@/components/ItemCard';
import { QrCode } from '@/components/QrCode';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

type DocFilter = 'all' | 'files' | 'codes';

interface FileEntry {
  key: string;
  attachment: Attachment;
  itemTitle: string;
  sectionTitle: string;
  sectionIcon: string;
  sectionId: string;
  itemId: string;
}

interface CodeEntry {
  key: string;
  code: string;
  title: string;
  sectionTitle: string;
  sectionIcon: string;
  sectionId: string;
  itemId: string;
  link?: string;
  date?: string;
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function collectDocuments(trip: Trip, locale: Locale): { files: FileEntry[]; codes: CodeEntry[] } {
  const files: FileEntry[] = [];
  const codes: CodeEntry[] = [];
  for (const section of trip.sections) {
    if (section.type === 'inventory') continue;
    const sectionTitle = sectionDisplayTitle(section, locale);
    for (const item of section.items) {
      for (const att of item.attachments) {
        files.push({
          key: `att:${item.id}:${att.id}`,
          attachment: att,
          itemTitle: item.title,
          sectionTitle,
          sectionIcon: section.icon,
          sectionId: section.id,
          itemId: item.id,
        });
      }
      const fieldLink = normalizeLink(item.fields.link ?? '');
      if (fieldLink && !item.attachments.some((a) => a.kind === 'link' && a.uri === fieldLink)) {
        files.push({
          key: `fieldlink:${item.id}`,
          attachment: {
            id: `fieldlink:${item.id}`,
            name: domainOf(fieldLink),
            mimeType: 'text/uri-list',
            size: 0,
            kind: 'link',
            uri: fieldLink,
            createdAt: item.createdAt,
          },
          itemTitle: item.title,
          sectionTitle,
          sectionIcon: section.icon,
          sectionId: section.id,
          itemId: item.id,
        });
      }
      const confirmation = (item.fields.confirmation ?? '').trim();
      if (confirmation) {
        const codeEntry: CodeEntry = {
          key: `code:${item.id}`,
          code: confirmation,
          title: item.title,
          sectionTitle,
          sectionIcon: section.icon,
          sectionId: section.id,
          itemId: item.id,
        };
        if (fieldLink) codeEntry.link = fieldLink;
        const date = (item.fields.date ?? item.fields.checkIn ?? '').trim();
        if (date) codeEntry.date = date;
        codes.push(codeEntry);
      }
    }
  }
  return { files, codes };
}

export default function TripDocumentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { locale, t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { hydrated, getTrip } = useTrips();
  const trip = getTrip(tripId);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DocFilter>('all');
  const [qrEntry, setQrEntry] = useState<CodeEntry | null>(null);
  const [qrMode, setQrMode] = useState<'code' | 'link'>('code');

  const { files, codes } = useMemo(
    () => (trip ? collectDocuments(trip, locale) : { files: [], codes: [] }),
    [trip, locale],
  );

  const q = query.trim().toLocaleLowerCase('it-IT');
  const visibleFiles = useMemo(() => {
    if (!q) return files;
    return files.filter((entry) =>
      [entry.attachment.name, entry.itemTitle, entry.sectionTitle, entry.attachment.uri]
        .join(' ')
        .toLocaleLowerCase('it-IT')
        .includes(q),
    );
  }, [files, q]);
  const visibleCodes = useMemo(() => {
    if (!q) return codes;
    return codes.filter((entry) =>
      [entry.code, entry.title, entry.sectionTitle, entry.link ?? ''].join(' ').toLocaleLowerCase('it-IT').includes(q),
    );
  }, [codes, q]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: tripId } });
  };

  if (!hydrated || !trip) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('docs.title')} onClose={goBack} />
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('trip.notFoundTitle')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </View>
    );
  }

  const showFiles = filter !== 'codes';
  const showCodes = filter !== 'files';
  const totalVisible = (showFiles ? visibleFiles.length : 0) + (showCodes ? visibleCodes.length : 0);
  const hasAny = files.length + codes.length > 0;

  const openItem = (sectionId: string, itemId: string) =>
    router.push({ pathname: '/trip/[id]/item', params: { id: trip.id, sectionId, itemId } });

  const openQr = (entry: CodeEntry) => {
    setQrEntry(entry);
    setQrMode('code');
  };

  return (
    <View style={styles.root}>
      <View style={styles.column}>
        <AppHeader title={t('docs.title')} subtitle={trip.name} onClose={goBack} />
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.subtitle}>{t('docs.subtitle')}</Text>

          {hasAny ? (
            <>
              <View style={styles.searchWrap}>
                <TextField
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('docs.searchPlaceholder')}
                  leadingIcon="search-outline"
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  testID="docs-search"
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll} contentContainerStyle={styles.filtersRow}>
                <Chip label={t('docs.all')} count={files.length + codes.length} selected={filter === 'all'} onPress={() => setFilter('all')} testID="docs-filter-all" />
                <Chip label={t('docs.files')} count={files.length} selected={filter === 'files'} onPress={() => setFilter('files')} testID="docs-filter-files" />
                <Chip label={t('docs.codes')} count={codes.length} selected={filter === 'codes'} onPress={() => setFilter('codes')} testID="docs-filter-codes" />
              </ScrollView>
            </>
          ) : null}

          {!hasAny ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="folder-open-outline" size={30} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{t('docs.emptyTitle')}</Text>
              <Text style={styles.emptyText}>{t('docs.emptyText')}</Text>
            </View>
          ) : totalVisible === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{t('docs.emptyFiltered')}</Text>
              <Button
                title={t('common.retry')}
                variant="secondary"
                size="sm"
                icon="refresh-outline"
                onPress={() => {
                  setQuery('');
                  setFilter('all');
                }}
              />
            </View>
          ) : null}

          {showCodes && visibleCodes.length > 0 ? (
            <>
              {filter === 'all' ? <Text style={styles.sectionCaps}>{t('docs.codes')} · {visibleCodes.length}</Text> : null}
              <View style={styles.list}>
                {visibleCodes.map((entry) => (
                  <View key={entry.key} style={styles.card}>
                    <View style={[styles.iconBubble, { backgroundColor: colors.goldSoft }]}>
                      <Ionicons name="qr-code-outline" size={19} color={colors.gold} />
                    </View>
                    <Pressable
                      onPress={() => openItem(entry.sectionId, entry.itemId)}
                      accessibilityRole="button"
                      accessibilityLabel={`${entry.title} · ${t('docs.codeLabel')} ${entry.code}`}
                      style={{ flex: 1 }}
                    >
                      <Text style={styles.cardTitle} numberOfLines={1}>{entry.title}</Text>
                      <Text style={styles.code} selectable numberOfLines={1}>{entry.code}</Text>
                      <Text style={styles.cardMeta} numberOfLines={1}>
                        {entry.sectionIcon} {entry.sectionTitle}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => openQr(entry)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('docs.openQr')} · ${entry.title}`}
                      testID={`doc-qr-${entry.key}`}
                      style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.75 }]}
                    >
                      <Ionicons name="qr-code" size={18} color={colors.primary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {showFiles && visibleFiles.length > 0 ? (
            <>
              {filter === 'all' ? <Text style={styles.sectionCaps}>{t('docs.files')} · {visibleFiles.length}</Text> : null}
              <View style={styles.list}>
                {visibleFiles.map((entry) => {
                  const att = entry.attachment;
                  const isLink = att.kind === 'link';
                  return (
                    <Pressable
                      key={entry.key}
                      onPress={() => {
                        void tryOpenAttachment(att, locale);
                      }}
                      accessibilityRole="link"
                      accessibilityLabel={t('docs.openAria', { name: att.name })}
                      testID={`doc-file-${entry.key}`}
                      style={({ pressed }) => [styles.card, pressed && { opacity: 0.82 }]}
                    >
                      <View style={[styles.iconBubble, { backgroundColor: isLink ? colors.tealSoft : colors.primarySoft }]}>
                        <Ionicons name={attachmentIcon(att)} size={19} color={isLink ? colors.teal : colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle} numberOfLines={1}>{att.name}</Text>
                        <Text style={styles.cardMeta} numberOfLines={1}>
                          {entry.sectionIcon} {entry.sectionTitle} · {entry.itemTitle}
                        </Text>
                        {isLink ? (
                          <Text style={styles.linkText} numberOfLines={1}>{att.uri}</Text>
                        ) : null}
                      </View>
                      <View style={styles.openHint}>
                        <Ionicons name={isLink ? 'open-outline' : 'eye-outline'} size={17} color={colors.muted} />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <View style={styles.noteRow}>
            <Ionicons name="cloud-offline-outline" size={15} color={colors.muted} />
            <Text style={styles.noteText}>{t('docs.offlineNote')}</Text>
          </View>
        </ScrollView>
      </View>

      <BottomSheet
        visible={qrEntry !== null}
        onClose={() => setQrEntry(null)}
        title={t('docs.qrTitle')}
        subtitle={qrEntry ? `${qrEntry.title} · ${t('docs.qrSubtitle')}` : undefined}
        testID="doc-qr-sheet"
      >
        {qrEntry ? (
          <View style={styles.qrBody}>
            {qrEntry.link ? (
              <View style={styles.qrToggle}>
                <Chip label={t('docs.qrFromCode')} selected={qrMode === 'code'} onPress={() => setQrMode('code')} testID="qr-mode-code" />
                <Chip label={t('docs.qrFromLink')} selected={qrMode === 'link'} onPress={() => setQrMode('link')} testID="qr-mode-link" />
              </View>
            ) : null}
            {/* Colori fissi scuro su bianco: i QR invertiti da alcuni lettori non vengono riconosciuti. */}
            <QrCode
              value={qrMode === 'link' && qrEntry.link ? qrEntry.link : qrEntry.code}
              size={240}
              foreground="#11181C"
              background="#FFFFFF"
            />
            <Text style={styles.qrCode} selectable>{qrMode === 'link' && qrEntry.link ? qrEntry.link : qrEntry.code}</Text>
            {qrEntry.link && qrMode === 'code' ? (
              <Button
                title={t('docs.openLink')}
                icon="open-outline"
                variant="secondary"
                fullWidth
                onPress={() => {
                  if (qrEntry.link) void Linking.openURL(qrEntry.link).catch(() => undefined);
                }}
                testID="qr-open-link"
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
    scroll: { flex: 1 },
    content: { paddingHorizontal: layout.gutter, paddingTop: 4, gap: 12 },
    empty: { alignItems: 'center', padding: 30, gap: 12 },
    emptyTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.ink, textAlign: 'center' },
    subtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft },
    searchWrap: { marginBottom: -2 },
    filtersScroll: { flexGrow: 0, marginHorizontal: -layout.gutter },
    filtersRow: { paddingHorizontal: layout.gutter, gap: 8 },
    sectionCaps: {
      fontFamily: fonts.semibold,
      fontSize: 11.5,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: colors.muted,
      marginTop: 4,
    },
    list: { gap: 9 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 12,
      minHeight: 64,
    },
    iconBubble: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    cardTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.ink },
    cardMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 1 },
    code: { fontFamily: fonts.bold, fontSize: 15, color: colors.gold, letterSpacing: 0.6, marginTop: 1 },
    linkText: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.teal, marginTop: 1 },
    actionBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    openHint: { width: 32, alignItems: 'center' },
    noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingHorizontal: 4, marginTop: 6 },
    noteText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
    emptyCard: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 24,
      gap: 8,
    },
    emptyIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft, textAlign: 'center', marginBottom: 4 },
    qrBody: { alignItems: 'center', gap: 12, paddingBottom: 8 },
    qrToggle: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
    qrCode: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink, letterSpacing: 1, textAlign: 'center' },
  });
