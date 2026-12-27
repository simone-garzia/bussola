import { Ionicons } from '@expo/vector-icons';
import {
  SECTION_TEMPLATES,
  estimateRoute,
  fieldDef,
  fieldLabel,
  formatDateIt,
  formatReminderOffset,
  formatRouteEstimate,
  googleMapsDirectionsUrl,
  googleMapsPlaceUrl,
  isValidISODate,
  type Attachment,
  type GeoPoint,
  type Item,
  type Locale,
  type Section,
} from '@bussola/core';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { openAttachment } from '@/lib/attachments';
import { notify } from '@/lib/confirm';
import { hapticSelection } from '@/lib/haptics';
import { translate, useI18n } from '@/lib/i18n';
import { fonts, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';
import type { IoniconName } from './Button';

const DATE_FIELD_KEYS = new Set(['date', 'checkIn', 'checkOut']);

/** Le date restano salvate in ISO (YYYY-MM-DD) ma si leggono nella lingua dell'interfaccia. */
function displayFieldValue(key: string, value: string, locale: Locale): string {
  return DATE_FIELD_KEYS.has(key) && isValidISODate(value) ? formatDateIt(value, locale) : value;
}

interface ItemCardProps {
  item: Item;
  section: Section;
  onPress: () => void;
  onToggle?: () => void;
  /** Base del viaggio (primo alloggio geolocalizzato) per mostrare la distanza. */
  base?: GeoPoint | null;
}

export function attachmentIcon(att: Attachment): IoniconName {
  if (att.kind === 'link') return 'link-outline';
  if (att.mimeType === 'application/pdf') return 'document-text-outline';
  if (att.mimeType.startsWith('image/')) return 'image-outline';
  return 'document-attach-outline';
}

export async function tryOpenAttachment(att: Attachment, locale: Locale = 'it'): Promise<void> {
  try {
    await openAttachment(att, locale);
  } catch (error) {
    notify(translate(locale, 'attach.errorTitle'), error instanceof Error ? error.message : undefined);
  }
}

function AttachmentsRow({ attachments, indent = 0 }: { attachments: Attachment[]; indent?: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  if (!attachments.length) return null;
  return (
    <View style={[styles.attachments, indent ? { marginLeft: indent } : null]}>
      {attachments.map((att) => (
        <Pressable
          key={att.id}
          onPress={(event) => {
            event.stopPropagation?.();
            void tryOpenAttachment(att, locale);
          }}
          accessibilityRole="link"
          accessibilityLabel={t('item.attachAria', { name: att.name })}
          style={({ pressed }) => [styles.attChip, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name={attachmentIcon(att)} size={14} color={colors.teal} />
          <Text style={styles.attName} numberOfLines={1}>
            {att.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ItemCard({ item, section, onPress, onToggle, base }: ItemCardProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { locale, t } = useI18n();
  const template = SECTION_TEMPLATES[section.type];
  const checklist = section.type === 'inventory';

  if (checklist) {
    return (
      <Pressable
        onPress={onPress}
        testID={`item-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={t('item.editAria', { title: item.title })}
        style={({ pressed }) => [styles.card, item.done && styles.cardDone, pressed && styles.pressed]}
      >
        <View style={styles.checkRow}>
          <Pressable
            onPress={(event) => {
              event.stopPropagation?.();
              hapticSelection();
              onToggle?.();
            }}
            hitSlop={12}
            testID={`toggle-${item.id}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.done }}
            accessibilityLabel={t(item.done ? 'item.readyAria' : 'item.notReadyAria', { title: item.title })}
            style={({ pressed }) => [styles.checkbox, item.done && styles.checkboxDone, pressed && { opacity: 0.7 }]}
          >
            {item.done ? <Ionicons name="checkmark" size={18} color={colors.bg} /> : null}
          </Pressable>
          <View style={styles.checkContent}>
            <Text style={[styles.title, item.done && styles.titleDone]}>{item.title}</Text>
            <View style={styles.metaRow}>
              {item.fields.category ? (
                <View style={styles.categoryChip}>
                  <Text style={styles.categoryText}>{item.fields.category}</Text>
                </View>
              ) : null}
              {item.fields.qty ? <Text style={styles.qtyText}>× {item.fields.qty}</Text> : null}
              {item.ai ? (
                <View style={styles.aiBadge}>
                  <Text style={styles.aiBadgeText}>✨ {t('trip.aiBadge')}</Text>
                </View>
              ) : null}
            </View>
            {item.notes ? (
              <Text style={styles.checkNotes} numberOfLines={2}>
                {item.notes}
              </Text>
            ) : null}
          </View>
          <Ionicons name="create-outline" size={16} color={colors.muted} style={styles.editIcon} />
        </View>
        <AttachmentsRow attachments={item.attachments} indent={42} />
      </Pressable>
    );
  }

  const entries = Object.entries(item.fields).filter(([, value]) => value.trim().length > 0);
  const walkFromBase = item.geo && base ? estimateRoute(base, item.geo, 'walking') : null;

  return (
    <Pressable
      onPress={onPress}
      testID={`item-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={t('item.editAria', { title: item.title })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.headRow}>
        <View style={[styles.iconBubble, { backgroundColor: template.accent }]}>
          <Text style={styles.iconEmoji}>{section.icon}</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        {item.ai ? (
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>✨ {t('trip.aiBadge')}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={17} color={colors.muted} />
      </View>

      {item.geo || item.reminder ? (
        <View style={styles.metaChips}>
          {item.geo && base && walkFromBase ? (
            <Pressable
              onPress={(event) => {
                event.stopPropagation?.();
                if (item.geo) void Linking.openURL(googleMapsDirectionsUrl(base, item.geo, 'walking')).catch(() => undefined);
              }}
              accessibilityRole="link"
              accessibilityLabel={t('item.directionsAria', { title: item.title })}
              testID={`directions-${item.id}`}
              style={({ pressed }) => [styles.metaChip, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="navigate-outline" size={14} color={colors.teal} />
              <Text style={styles.metaChipText}>{formatRouteEstimate(walkFromBase, 'walking', locale)}</Text>
            </Pressable>
          ) : null}
          {item.geo && !base ? (
            <Pressable
              onPress={(event) => {
                event.stopPropagation?.();
                if (item.geo) void Linking.openURL(googleMapsPlaceUrl(item.geo, item.geo.label)).catch(() => undefined);
              }}
              accessibilityRole="link"
              accessibilityLabel={t('item.openPlaceAria', { title: item.title })}
              style={({ pressed }) => [styles.metaChip, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="location-outline" size={14} color={colors.teal} />
              <Text style={styles.metaChipText}>{t('item.openPlace')}</Text>
            </Pressable>
          ) : null}
          {item.reminder ? (
            <View style={styles.metaChip}>
              <Ionicons name="notifications-outline" size={14} color={colors.gold} />
              <Text style={styles.metaChipText}>{formatReminderOffset(item.reminder.minutesBefore, locale)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {entries.length ? (
        <View style={styles.fields}>
          {entries.map(([key, value]) => {
            const def = fieldDef(section.type, key, locale);
            const long = def?.long === true || ['address', 'tip', 'link', 'notes'].includes(key);
            return (
              <View key={key} style={[styles.fieldCell, { flexBasis: long ? '100%' : '42%' }]}>
                <Text style={styles.fieldLabel}>{fieldLabel(section.type, key, locale)}</Text>
                <Text style={styles.fieldValue}>{displayFieldValue(key, value, locale)}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {item.notes ? (
        <View style={styles.notesBox}>
          <Text style={styles.notesText} numberOfLines={4}>
            {item.notes}
          </Text>
        </View>
      ) : null}

      <AttachmentsRow attachments={item.attachments} />
    </Pressable>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  cardDone: { backgroundColor: colors.cardDone },
  pressed: { opacity: 0.9, transform: [{ scale: 0.994 }] },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: { fontSize: 18, lineHeight: 24 },
  metaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 11 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    maxWidth: '100%',
  },
  metaChipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft, flexShrink: 1 },
  title: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.ink,
  },
  fields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 11,
    columnGap: 12,
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  fieldCell: { flexGrow: 1, minWidth: 110 },
  fieldLabel: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: 2,
  },
  fieldValue: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 19.5,
    color: colors.ink,
  },
  notesBox: {
    marginTop: 12,
    backgroundColor: colors.noteBg,
    borderRadius: radius.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  notesText: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 19.5,
    color: colors.inkSoft,
  },
  attachments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    maxWidth: '100%',
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.tealSoft,
  },
  attName: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.teal,
    flexShrink: 1,
  },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: colors.lineStrong,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  checkContent: { flex: 1, gap: 4 },
  titleDone: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  categoryChip: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  categoryText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.inkSoft },
  qtyText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.muted },
  aiBadge: {
    backgroundColor: colors.goldSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  aiBadgeText: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.gold },
  checkNotes: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkSoft,
  },
  editIcon: { marginTop: 4 },
});
