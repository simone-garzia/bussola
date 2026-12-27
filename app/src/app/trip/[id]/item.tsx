import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_REMINDER_MINUTES,
  REMINDER_PRESETS,
  createReminder,
  fieldLabel,
  findTripBase,
  formatReminderOffset,
  getTemplate,
  sectionDisplayTitle,
  type Attachment,
  type FieldDef,
  type GeoPoint,
  type Item,
  type Section,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button, IconButton } from '@/components/Button';
import { TextField } from '@/components/Field';
import { attachmentIcon, tryOpenAttachment } from '@/components/ItemCard';
import { PlaceField } from '@/components/PlaceField';
import { Banner, SectionTitle } from '@/components/ProgressBar';
import {
  createLinkAttachment,
  deleteAttachmentFile,
  formatBytes,
  pickAndStoreFile,
} from '@/lib/attachments';
import { confirmAction, notify } from '@/lib/confirm';
import { useI18n } from '@/lib/i18n';
import { notificationsSupported, requestNotificationPermission } from '@/lib/notifications';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export default function ItemScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; sectionId?: string; itemId?: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const sectionId = typeof params.sectionId === 'string' ? params.sectionId : '';
  const itemId = typeof params.itemId === 'string' ? params.itemId : undefined;
  const { hydrated, getTrip } = useTrips();
  const { t } = useI18n();
  const trip = getTrip(tripId);
  const section = trip?.sections.find((s) => s.id === sectionId);
  const item = itemId ? section?.items.find((i) => i.id === itemId) : undefined;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!hydrated) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!trip || !section) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('itemForm.itemTitle')} onClose={goBack} />
          <View style={styles.missing}>
            <Text style={styles.missingTitle}>{t('itemForm.sectionMissing')}</Text>
            <Text style={styles.missingText}>{t('itemForm.sectionMissingText')}</Text>
            <Button
              title={t('itemForm.backToTrip')}
              variant="secondary"
              onPress={() => router.replace({ pathname: '/trip/[id]', params: { id: tripId } })}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <ItemForm
      key={`${section.id}:${item?.id ?? 'new'}`}
      trip={trip}
      section={section}
      item={item}
      onClose={goBack}
    />
  );
}

interface ItemFormProps {
  trip: Trip;
  section: Section;
  item?: Item;
  onClose: () => void;
}

function ItemForm({ trip, section, item, onClose }: ItemFormProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { addItem, updateItem, removeItem } = useTrips();
  const template = getTemplate(section.type, locale);
  const sectionTitle = sectionDisplayTitle(section, locale);
  const checklist = section.type === 'inventory';
  const isEdit = Boolean(item);
  const base = findTripBase(trip);
  const showPlace = section.type !== 'inventory' && section.type !== 'notes';
  const showReminder = section.type === 'tickets' || Boolean(item?.reminder);
  const initialReminder = item ? (item.reminder?.minutesBefore ?? null) : section.type === 'tickets' ? DEFAULT_REMINDER_MINUTES : null;
  const initialIsCustom = initialReminder !== null && !REMINDER_PRESETS.some((preset) => preset.minutesBefore === initialReminder);

  const initialFields: Record<string, string> = {};
  for (const def of template.fields) initialFields[def.key] = item?.fields[def.key] ?? '';
  if (item) {
    for (const [key, value] of Object.entries(item.fields)) {
      if (!(key in initialFields)) initialFields[key] = value;
    }
  }
  const extraKeys = Object.keys(initialFields).filter((key) => !template.fields.some((f) => f.key === key));

  const [title, setTitle] = useState(item?.title ?? '');
  const [fields, setFields] = useState<Record<string, string>>(initialFields);
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [done, setDone] = useState(item?.done ?? false);
  const [attachments, setAttachments] = useState<Attachment[]>(item?.attachments ?? []);
  const [geo, setGeo] = useState<GeoPoint | undefined>(item?.geo);
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(initialReminder);
  const [customReminder, setCustomReminder] = useState(initialIsCustom);
  const [customValue, setCustomValue] = useState(() => {
    if (initialReminder === null) return '2';
    if (initialReminder % 1440 === 0) return String(initialReminder / 1440);
    if (initialReminder % 60 === 0) return String(initialReminder / 60);
    return String(initialReminder);
  });
  const [customUnit, setCustomUnit] = useState<'minutes' | 'hours' | 'days'>(() => {
    if (initialReminder === null) return 'hours';
    if (initialReminder % 1440 === 0) return 'days';
    if (initialReminder % 60 === 0) return 'hours';
    return 'minutes';
  });
  const removedFilesRef = useRef<Attachment[]>([]);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);

  const [addingLink, setAddingLink] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const titleRef = useRef<TextInputInstance>(null);

  const setField = (key: string, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handlePickFile = async () => {
    setPicking(true);
    setFormError(null);
    try {
      const att = await pickAndStoreFile(locale);
      if (att) setAttachments((prev) => [...prev, att]);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('attach.errorTitle'));
    } finally {
      setPicking(false);
    }
  };

  const handleAddLink = () => {
    if (!linkUrl.trim()) {
      setLinkError(t('itemForm.linkErrorEmpty'));
      return;
    }
    const att = createLinkAttachment(linkLabel, linkUrl);
    if (!att) {
      setLinkError(t('itemForm.linkErrorInvalid'));
      return;
    }
    setAttachments((prev) => [...prev, att]);
    setLinkLabel('');
    setLinkUrl('');
    setLinkError(null);
    setAddingLink(false);
  };

  const handleRemoveAttachment = (att: Attachment) => {
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
    if (att.kind === 'file') removedFilesRef.current.push(att);
  };

  const flushRemovedFiles = () => {
    for (const att of removedFilesRef.current) {
      void deleteAttachmentFile(att).catch(() => undefined);
    }
    removedFilesRef.current = [];
  };

  const save = async (continueAdding: boolean) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError(t('itemForm.titleError'));
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      titleRef.current?.focus();
      return;
    }
    const cleanFields: Record<string, string> = {};
    for (const [key, value] of Object.entries(fields)) {
      const trimmed = value.trim();
      if (trimmed) cleanFields[key] = trimmed;
    }

    // Promemoria: preset, personalizzato o nessuno.
    let reminderToSave: { minutesBefore: number } | null = null;
    if (customReminder) {
      const amount = Number.parseInt(customValue.trim(), 10);
      const factor = customUnit === 'days' ? 1440 : customUnit === 'hours' ? 60 : 1;
      const created = amount >= 1 ? createReminder(amount * factor) : null;
      if (!created) {
        setFormError(t('itemForm.reminderCustomInvalid'));
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
      reminderToSave = created;
    } else if (reminderMinutes !== null) {
      reminderToSave = createReminder(reminderMinutes);
    }
    setFormError(null);

    if (reminderToSave && notificationsSupported) {
      const granted = await requestNotificationPermission();
      if (!granted) notify(t('itemForm.reminderTitle'), t('itemForm.reminderDenied'));
    }

    const payload = {
      title: cleanTitle,
      fields: cleanFields,
      notes: notes.trim(),
      done: checklist ? done : false,
      attachments,
    };

    if (item) {
      updateItem(trip.id, section.id, item.id, {
        ...payload,
        geo: geo ?? null,
        reminder: reminderToSave,
      });
      flushRemovedFiles();
      router.back();
      return;
    }

    addItem(trip.id, section.id, {
      ...payload,
      ...(geo ? { geo } : {}),
      ...(reminderToSave ? { reminder: reminderToSave } : {}),
    });
    if (!continueAdding) {
      router.back();
      return;
    }

    // Checklist: pronto per il prossimo elemento, mantenendo la categoria.
    const keptCategory = fields.category ?? '';
    const nextFields: Record<string, string> = {};
    for (const def of template.fields) nextFields[def.key] = def.key === 'category' ? keptCategory : '';
    for (const key of extraKeys) nextFields[key] = '';
    setTitle('');
    setFields(nextFields);
    setNotes('');
    setDone(false);
    setAttachments([]);
    setTitleError(null);
    setFormError(null);
    setQuickFeedback(t('itemForm.quickAdded', { title: cleanTitle }));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    titleRef.current?.focus();
  };

  const handleDelete = async () => {
    if (!item) return;
    const confirmed = await confirmAction({
      title: t('itemForm.deleteConfirmTitle'),
      message: t('itemForm.deleteConfirmMessage', { title: item.title, section: sectionTitle }),
      confirmLabel: t('itemForm.deleteConfirmButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    await removeItem(trip.id, section.id, item.id);
    flushRemovedFiles();
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id: trip.id } });
  };

  const notePlaceholder = checklist ? t('itemForm.notesPlaceholderChecklist') : t('itemForm.notesPlaceholder');

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.column}>
          <AppHeader
            title={isEdit ? t('itemForm.titleEdit') : t('itemForm.titleNew')}
            subtitle={`${section.icon}  ${sectionTitle}`}
            onClose={onClose}
          />

          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {quickFeedback ? <Banner tone="success" message={quickFeedback} /> : null}
            {formError ? <Banner tone="danger" message={formError} /> : null}

            <View style={styles.card}>
              <TextField
                ref={titleRef}
                label={template.itemLabel}
                placeholder={template.itemPlaceholder}
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  if (titleError) setTitleError(null);
                }}
                maxLength={160}
                error={titleError ?? undefined}
                autoCapitalize="sentences"
                testID="item-title-input"
              />

              {template.fields.length > 0 ? (
                <View style={styles.fieldsWrap}>
                  <FieldRows fields={template.fields} values={fields} onChange={setField} />
                  {extraKeys.length > 0 ? (
                    <View style={styles.sectionGap}>
                      <Text style={styles.subLabel}>{t('itemForm.extraFields')}</Text>
                      {extraKeys.map((key) => (
                        <TextField
                          key={key}
                          label={fieldLabel(section.type, key, locale)}
                          value={fields[key] ?? ''}
                          onChangeText={(value) => setField(key, value)}
                          maxLength={1000}
                          testID={`item-extra-${key}`}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {checklist ? (
                <Pressable
                  onPress={() => setDone((prev) => !prev)}
                  testID="item-done-toggle"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  style={({ pressed }) => [styles.doneRow, pressed && { opacity: 0.75 }]}
                >
                  <View style={[styles.checkbox, done && styles.checkboxDone]}>
                    {done ? <Ionicons name="checkmark" size={18} color={colors.bg} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.doneTitle}>{t('itemForm.doneTitle')}</Text>
                    <Text style={styles.doneHint}>{t('itemForm.doneHint')}</Text>
                  </View>
                </Pressable>
              ) : null}

              <TextField
                label={t('itemForm.notesLabel')}
                optional
                placeholder={notePlaceholder}
                value={notes}
                onChangeText={setNotes}
                multiline
                maxLength={4000}
                testID="item-notes-input"
              />
            </View>

            {showReminder ? (
              <View style={styles.card} testID="reminder-card">
                <SectionTitle title={t('itemForm.reminderTitle')} subtitle={t('itemForm.reminderSubtitle')} />
                <View style={styles.reminderPills}>
                  <Pressable
                    onPress={() => {
                      setCustomReminder(false);
                      setReminderMinutes(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !customReminder && reminderMinutes === null }}
                    testID="reminder-none"
                    style={[styles.reminderPill, !customReminder && reminderMinutes === null && styles.reminderPillSelected]}
                  >
                    <Text style={[styles.reminderPillText, !customReminder && reminderMinutes === null && styles.reminderPillTextSelected]}>
                      {t('itemForm.reminderNone')}
                    </Text>
                  </Pressable>
                  {REMINDER_PRESETS.map((preset) => {
                    const selected = !customReminder && reminderMinutes === preset.minutesBefore;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          setCustomReminder(false);
                          setReminderMinutes(preset.minutesBefore);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        testID={`reminder-preset-${preset.id}`}
                        style={[styles.reminderPill, selected && styles.reminderPillSelected]}
                      >
                        <Text style={[styles.reminderPillText, selected && styles.reminderPillTextSelected]}>
                          {formatReminderOffset(preset.minutesBefore, locale)}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() => setCustomReminder(true)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: customReminder }}
                    testID="reminder-custom"
                    style={[styles.reminderPill, customReminder && styles.reminderPillSelected]}
                  >
                    <Text style={[styles.reminderPillText, customReminder && styles.reminderPillTextSelected]}>
                      {t('itemForm.reminderCustom')}
                    </Text>
                  </Pressable>
                </View>
                {customReminder ? (
                  <View style={styles.customReminderRow}>
                    <TextField
                      label={t('itemForm.reminderNumber')}
                      value={customValue}
                      onChangeText={setCustomValue}
                      keyboardType="numbers-and-punctuation"
                      maxLength={4}
                      containerStyle={styles.customReminderValue}
                      testID="reminder-custom-value"
                    />
                    <View style={styles.customReminderUnitWrap}>
                      <Text style={styles.subLabel}>{t('itemForm.reminderUnit')}</Text>
                      <View style={styles.unitRow}>
                        {(['minutes', 'hours', 'days'] as const).map((unit) => (
                          <Pressable
                            key={unit}
                            onPress={() => setCustomUnit(unit)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: customUnit === unit }}
                            testID={`reminder-unit-${unit}`}
                            style={[styles.unitPill, customUnit === unit && styles.reminderPillSelected]}
                          >
                            <Text style={[styles.reminderPillText, customUnit === unit && styles.reminderPillTextSelected]}>
                              {unit === 'minutes' ? t('itemForm.unitMinutes') : unit === 'hours' ? t('itemForm.unitHours') : t('itemForm.unitDays')}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </View>
                ) : null}
                {!(fields.date ?? '').trim() ? <Text style={styles.reminderHint}>{t('itemForm.reminderNeedsDate')}</Text> : null}
                {!notificationsSupported ? <Text style={styles.reminderHint}>{t('itemForm.reminderWeb')}</Text> : null}
              </View>
            ) : null}

            {showPlace ? (
              <View style={styles.card}>
                <PlaceField
                  value={geo}
                  onChange={(next) => setGeo(next ?? undefined)}
                  addressHint={fields.address || fields.place || ''}
                  base={base}
                  testID="place-field"
                />
              </View>
            ) : null}

            <View style={styles.card}>
              <SectionTitle title={t('itemForm.docsTitle')} subtitle={t('itemForm.docsSubtitle')} />

              {attachments.length > 0 ? (
                <View style={styles.attList}>
                  {attachments.map((att) => (
                    <View key={att.id} style={styles.attRow}>
                      <View style={styles.attIcon}>
                        <Ionicons name={attachmentIcon(att)} size={18} color={colors.teal} />
                      </View>
                      <Pressable
                        style={styles.attBody}
                        onPress={() => {
                          void tryOpenAttachment(att, locale);
                        }}
                        accessibilityRole="link"
                        accessibilityLabel={t('item.attachAria', { name: att.name })}
                      >
                        <Text style={styles.attName} numberOfLines={1}>
                          {att.name}
                        </Text>
                        <Text style={styles.attMeta} numberOfLines={1}>
                          {att.kind === 'link'
                            ? att.uri.replace(/^https?:\/\//i, '')
                            : formatBytes(att.size) || 'File'}
                        </Text>
                      </Pressable>
                      <IconButton
                        icon="open-outline"
                        size={34}
                        iconSize={17}
                        color={colors.inkSoft}
                        backgroundColor="transparent"
                        borderColor="transparent"
                        accessibilityLabel={t('item.attachAria', { name: att.name })}
                        onPress={() => {
                          void tryOpenAttachment(att, locale);
                        }}
                      />
                      <IconButton
                        icon="trash-outline"
                        size={34}
                        iconSize={17}
                        color={colors.danger}
                        backgroundColor="transparent"
                        borderColor="transparent"
                        accessibilityLabel={t('item.removeAttachmentAria', { name: att.name })}
                        onPress={() => handleRemoveAttachment(att)}
                        testID={`remove-attachment-${att.id}`}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyAtt}>{t('itemForm.noAttachments')}</Text>
              )}

              {addingLink ? (
                <View style={styles.linkForm}>
                  <TextField
                    label={t('itemForm.linkLabel')}
                    optional
                    placeholder={t('itemForm.linkLabelPlaceholder')}
                    value={linkLabel}
                    onChangeText={setLinkLabel}
                    maxLength={120}
                    testID="link-label-input"
                  />
                  <TextField
                    label={t('itemForm.linkUrlLabel')}
                    placeholder={t('itemForm.linkUrlPlaceholder')}
                    value={linkUrl}
                    onChangeText={(value) => {
                      setLinkUrl(value);
                      if (linkError) setLinkError(null);
                    }}
                    error={linkError ?? undefined}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    testID="link-url-input"
                  />
                  <View style={styles.linkActions}>
                    <Button title={t('itemForm.addLink')} icon="checkmark" size="sm" onPress={handleAddLink} testID="confirm-add-link" />
                    <Button
                      title={t('common.cancel')}
                      variant="ghost"
                      size="sm"
                      onPress={() => {
                        setAddingLink(false);
                        setLinkError(null);
                      }}
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.attachButtons}>
                  <Button
                    title={t('itemForm.pickFile')}
                    icon="cloud-upload-outline"
                    variant="secondary"
                    loading={picking}
                    onPress={() => {
                      void handlePickFile();
                    }}
                    style={styles.attachButton}
                    testID="pick-file"
                  />
                  <Button
                    title={t('itemForm.addLink')}
                    icon="link-outline"
                    variant="secondary"
                    onPress={() => setAddingLink(true)}
                    style={styles.attachButton}
                    testID="open-add-link"
                  />
                </View>
              )}
            </View>

            {item ? (
              <Button
                title={t('itemForm.deleteItem')}
                icon="trash-outline"
                variant="danger"
                fullWidth
                onPress={() => {
                  void handleDelete();
                }}
                testID="delete-item"
              />
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.footerInner}>
              <Button
                title={isEdit ? t('itemForm.saveEdit') : template.addLabel}
                icon="checkmark"
                size="lg"
                fullWidth
                onPress={() => {
                  void save(false);
                }}
                testID="save-item"
              />
              {!isEdit && checklist ? (
                <Button
                  title={t('itemForm.saveAndNew')}
                  icon="add-circle-outline"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onPress={() => {
                    void save(true);
                  }}
                  testID="save-item-and-new"
                />
              ) : null}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function FieldRows({
  fields,
  values,
  onChange,
}: {
  fields: FieldDef[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const rows: React.ReactNode[] = [];
  let index = 0;
  while (index < fields.length) {
    const current = fields[index];
    const next = fields[index + 1];
    if (current.half && next?.half) {
      rows.push(
        <View key={`${current.key}-${next.key}`} style={styles.fieldRow}>
          <TextField
            label={current.label}
            placeholder={current.placeholder}
            value={values[current.key] ?? ''}
            onChangeText={(value) => onChange(current.key, value)}
            keyboardType={current.keyboard ?? 'default'}
            maxLength={300}
            containerStyle={styles.flex}
            testID={`field-${current.key}`}
          />
          <TextField
            label={next.label}
            placeholder={next.placeholder}
            value={values[next.key] ?? ''}
            onChangeText={(value) => onChange(next.key, value)}
            keyboardType={next.keyboard ?? 'default'}
            maxLength={300}
            containerStyle={styles.flex}
            testID={`field-${next.key}`}
          />
        </View>,
      );
      index += 2;
    } else {
      rows.push(
        <TextField
          key={current.key}
          label={current.label}
          placeholder={current.placeholder}
          value={values[current.key] ?? ''}
          onChangeText={(value) => onChange(current.key, value)}
          keyboardType={current.keyboard ?? 'default'}
          maxLength={500}
          testID={`field-${current.key}`}
        />,
      );
      index += 1;
    }
  }
  return <View style={styles.fieldsGap}>{rows}</View>;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  missing: { alignItems: 'center', padding: 32, gap: 10 },
  missingTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  missingText: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginBottom: 8 },
  scrollContent: { paddingHorizontal: layout.gutter, paddingTop: 4, paddingBottom: 24, gap: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
  },
  fieldsWrap: { gap: 14 },
  fieldsGap: { gap: 14 },
  fieldRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  reminderPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  reminderPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderPillSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  reminderPillText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.inkSoft },
  reminderPillTextSelected: { color: colors.bg },
  customReminderRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  customReminderValue: { width: 96 },
  customReminderUnitWrap: { flex: 1, gap: 6 },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  unitPill: {
    minHeight: 50,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderHint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  sectionGap: { gap: 12, paddingTop: 4 },
  subLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: colors.lineStrong,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: colors.teal, borderColor: colors.teal },
  doneTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  doneHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 1 },

  attList: { gap: 8 },
  attRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 8,
  },
  attIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attBody: { flex: 1, minWidth: 0 },
  attName: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
  attMeta: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 1 },
  emptyAtt: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  attachButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  attachButton: { flexGrow: 1, flexBasis: 140 },
  linkForm: {
    gap: 11,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
  },
  linkActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },

  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: layout.gutter,
    paddingTop: 10,
  },
  footerInner: { width: '100%', maxWidth: layout.maxWidth - layout.gutter * 2, alignSelf: 'center', gap: 8 },
});
