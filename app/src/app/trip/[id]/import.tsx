import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_REMINDER_MINUTES,
  fieldLabel,
  getTemplate,
  sectionDisplayTitle,
  type Attachment,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { TextField } from '@/components/Field';
import { Banner, SectionTitle } from '@/components/ProgressBar';
import { deleteAttachmentFile, formatBytes, pickAndStoreFile, readAttachmentBase64 } from '@/lib/attachments';
import { notify } from '@/lib/confirm';
import { importBooking, type BookingImportResult } from '@/lib/geo';
import { useI18n } from '@/lib/i18n';
import { notificationsSupported, requestNotificationPermission } from '@/lib/notifications';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export default function ImportBookingScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; sectionId?: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const sectionId = typeof params.sectionId === 'string' ? params.sectionId : '';
  const { hydrated, getTrip } = useTrips();
  const { t } = useI18n();
  const trip = getTrip(tripId);
  const section = trip?.sections.find((s) => s.id === sectionId);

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
  if (!trip || !section) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('import.title')} onClose={goBack} />
          <View style={styles.missing}>
            <Text style={styles.missingTitle}>{t('itemForm.sectionMissing')}</Text>
            <Text style={styles.missingText}>{t('itemForm.sectionMissingText')}</Text>
            <Button title={t('itemForm.backToTrip')} variant="secondary" onPress={goBack} />
          </View>
        </View>
      </View>
    );
  }
  return <ImportForm trip={trip} sectionId={section.id} onClose={goBack} />;
}

function ImportForm({ trip, sectionId, onClose }: { trip: Trip; sectionId: string; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { addItem } = useTrips();
  const section = trip.sections.find((s) => s.id === sectionId);
  const template = getTemplate(section?.type ?? 'tickets', locale);
  const sectionTitle = section ? sectionDisplayTitle(section, locale) : '';

  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const attachmentRef = useRef<Attachment | null>(null);
  const savedRef = useRef(false);
  const [link, setLink] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'pdf' | 'link' | 'text' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingImportResult | null>(null);
  const [title, setTitle] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setAttachmentBoth = (att: Attachment | null) => {
    attachmentRef.current = att;
    setAttachment(att);
  };

  // Se l'utente esce senza salvare, il PDF copiato in locale viene rimosso.
  useEffect(() => {
    return () => {
      if (!savedRef.current && attachmentRef.current) void deleteAttachmentFile(attachmentRef.current).catch(() => undefined);
    };
  }, []);

  const applyResult = (res: BookingImportResult) => {
    setResult(res);
    setTitle(res.title);
    const next: Record<string, string> = {};
    for (const def of template.fields) next[def.key] = res.fields[def.key] ?? '';
    for (const [key, value] of Object.entries(res.fields)) {
      if (!(key in next)) next[key] = value;
    }
    setFields(next);
    setTitleError(null);
    setError(null);
  };

  const analyzePdf = async (att: Attachment) => {
    setBusy('pdf');
    setError(null);
    try {
      const base64 = await readAttachmentBase64(att, locale);
      if (!base64) throw new Error(att.mimeType.startsWith('image/') ? t('import.photoReadError') : t('import.pdfReadError'));
      // PDF → testo (pdfjs); foto/screenshot → OCR sul server (F11).
      const res = att.mimeType.startsWith('image/')
        ? await importBooking({ imageBase64: base64, mimeType: att.mimeType, filename: att.name }, locale)
        : await importBooking({ pdfBase64: base64, filename: att.name }, locale);
      applyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('import.error'));
    } finally {
      setBusy(null);
    }
  };

  const handlePickPdf = async (imagesOnly = false) => {
    setError(null);
    try {
      const att = await pickAndStoreFile(locale, imagesOnly ? 'image/*' : '*/*');
      if (!att) return;
      if (attachmentRef.current) void deleteAttachmentFile(attachmentRef.current).catch(() => undefined);
      setAttachmentBoth(att);
      await analyzePdf(att);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('import.error'));
    }
  };

  const handleRemovePdf = () => {
    if (attachmentRef.current) void deleteAttachmentFile(attachmentRef.current).catch(() => undefined);
    setAttachmentBoth(null);
  };

  const analyzeLink = async () => {
    const clean = link.trim();
    if (!clean) {
      setError(t('import.missingInput'));
      return;
    }
    setBusy('link');
    setError(null);
    try {
      const res = await importBooking({ url: clean }, locale);
      applyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('import.error'));
    } finally {
      setBusy(null);
    }
  };

  const analyzeText = async () => {
    const clean = text.trim();
    if (!clean) {
      setError(t('import.missingInput'));
      return;
    }
    setBusy('text');
    setError(null);
    try {
      const res = await importBooking({ text: clean }, locale);
      applyResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('import.error'));
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError(t('itemForm.titleError'));
      return;
    }
    setSaving(true);
    setTitleError(null);
    if (notificationsSupported) {
      const granted = await requestNotificationPermission();
      if (!granted) notify(t('itemForm.reminderTitle'), t('itemForm.reminderDenied'));
    }
    const cleanFields: Record<string, string> = {};
    for (const [key, value] of Object.entries(fields)) {
      const trimmed = value.trim();
      if (trimmed) cleanFields[key] = trimmed;
    }
    addItem(trip.id, sectionId, {
      title: cleanTitle,
      fields: cleanFields,
      attachments: attachment ? [attachment] : [],
      reminder: { minutesBefore: DEFAULT_REMINDER_MINUTES },
    });
    savedRef.current = true;
    setSaving(false);
    router.back();
  };

  const extraKeys = result ? Object.keys(fields).filter((key) => !template.fields.some((def) => def.key === key)) : [];
  const busyAny = busy !== null;

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.column}>
          <AppHeader title={t('import.title')} subtitle={section ? `${section.icon}  ${sectionTitle}` : undefined} onClose={onClose} />
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!result ? (
              <>
                <Text style={styles.subtitle}>{t('import.subtitle')}</Text>
                {error ? <Banner tone="danger" message={error} /> : null}

                <View style={styles.card}>
                  <SectionTitle title={t('import.fromPdf')} subtitle={t('import.fromPdfHint')} />
                  {attachment ? (
                    <View style={styles.pdfRow}>
                      <View style={styles.pdfIcon}>
                        <Ionicons name="document-text-outline" size={18} color={colors.teal} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pdfName} numberOfLines={1}>
                          {attachment.name}
                        </Text>
                        <Text style={styles.pdfMeta}>
                          {t('import.pdfAttached')}
                          {attachment.size ? ` · ${formatBytes(attachment.size)}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={handleRemovePdf}
                        accessibilityRole="button"
                        accessibilityLabel={t('import.removePdf')}
                        disabled={busyAny}
                        hitSlop={8}
                        style={styles.removeBtn}
                        testID="import-remove-pdf"
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}
                  <Button
                    title={busy === 'pdf' ? t('import.analyzing') : t('import.pickPdf')}
                    icon="document-attach-outline"
                    variant="secondary"
                    loading={busy === 'pdf'}
                    disabled={busyAny}
                    onPress={() => {
                      void handlePickPdf(false);
                    }}
                    testID="import-pick-pdf"
                  />
                  <Button
                    title={busy === 'pdf' ? t('import.analyzing') : t('import.photoButton')}
                    icon="camera-outline"
                    variant="secondary"
                    disabled={busyAny}
                    onPress={() => {
                      void handlePickPdf(true);
                    }}
                    testID="import-pick-photo"
                  />
                  <Text style={styles.photoHint}>{t('import.photoHint')}</Text>
                </View>

                <View style={styles.orRow}>
                  <View style={styles.orLine} />
                  <Text style={styles.orText}>{t('import.or')}</Text>
                  <View style={styles.orLine} />
                </View>

                <View style={styles.card}>
                  <SectionTitle title={t('import.fromLink')} subtitle={t('import.fromLinkHint')} />
                  <TextField
                    placeholder={t('import.linkPlaceholder')}
                    value={link}
                    onChangeText={(value) => {
                      setLink(value);
                      if (error) setError(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    testID="import-link-input"
                  />
                  <Button
                    title={busy === 'link' ? t('import.analyzing') : t('import.analyze')}
                    icon="link-outline"
                    variant="secondary"
                    loading={busy === 'link'}
                    disabled={busyAny}
                    onPress={() => {
                      void analyzeLink();
                    }}
                    testID="import-analyze-link"
                  />
                </View>

                <View style={styles.card}>
                  <SectionTitle title={t('import.fromText')} subtitle={t('import.fromTextHint')} />
                  <TextField
                    placeholder={t('import.textPlaceholder')}
                    value={text}
                    onChangeText={(value) => {
                      setText(value);
                      if (error) setError(null);
                    }}
                    multiline
                    maxLength={8000}
                    testID="import-text-input"
                  />
                  <Button
                    title={busy === 'text' ? t('import.analyzing') : t('import.analyze')}
                    icon="reader-outline"
                    variant="secondary"
                    loading={busy === 'text'}
                    disabled={busyAny}
                    onPress={() => {
                      void analyzeText();
                    }}
                    testID="import-analyze-text"
                  />
                </View>
              </>
            ) : (
              <>
                <Banner
                  tone="info"
                  message={result.source === 'ai' ? t('import.sourceAi') : t('import.sourceHeuristic')}
                />
                {error ? <Banner tone="danger" message={error} /> : null}

                <View style={styles.card}>
                  <SectionTitle title={t('import.resultTitle')} subtitle={section ? `${section.icon}  ${sectionTitle}` : undefined} />
                  <TextField
                    label={template.itemLabel}
                    placeholder={template.itemPlaceholder}
                    value={title}
                    onChangeText={(value) => {
                      setTitle(value);
                      if (titleError) setTitleError(null);
                    }}
                    maxLength={160}
                    error={titleError ?? undefined}
                    testID="import-title-input"
                  />
                  {template.fields.map((def) => (
                    <TextField
                      key={def.key}
                      label={def.label}
                      placeholder={def.placeholder}
                      value={fields[def.key] ?? ''}
                      onChangeText={(value) => setFields((prev) => ({ ...prev, [def.key]: value }))}
                      keyboardType={def.keyboard ?? 'default'}
                      autoCapitalize={def.keyboard === 'url' ? 'none' : 'sentences'}
                      maxLength={400}
                      testID={`import-field-${def.key}`}
                    />
                  ))}
                  {extraKeys.map((key) => (
                    <TextField
                      key={key}
                      label={fieldLabel(section?.type ?? 'tickets', key, locale)}
                      value={fields[key] ?? ''}
                      onChangeText={(value) => setFields((prev) => ({ ...prev, [key]: value }))}
                      maxLength={400}
                    />
                  ))}
                  {attachment ? (
                    <View style={styles.pdfRow}>
                      <View style={styles.pdfIcon}>
                        <Ionicons name="document-text-outline" size={18} color={colors.teal} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pdfName} numberOfLines={1}>
                          {attachment.name}
                        </Text>
                        <Text style={styles.pdfMeta}>
                          {t('import.pdfAttached')}
                          {attachment.size ? ` · ${formatBytes(attachment.size)}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={handleRemovePdf}
                        accessibilityRole="button"
                        accessibilityLabel={t('import.removePdf')}
                        hitSlop={8}
                        style={styles.removeBtn}
                        testID="import-remove-pdf"
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}
                  <Text style={styles.reminderInfo}>
                    {t('import.reminderInfo')}
                    {!notificationsSupported ? ` ${t('itemForm.reminderWeb')}` : ''}
                  </Text>
                </View>

                <Button
                  title={t('import.save')}
                  icon="checkmark"
                  size="lg"
                  fullWidth
                  loading={saving}
                  onPress={() => {
                    void handleSave();
                  }}
                  testID="import-save"
                />
                <Button
                  title={t('import.startOver')}
                  icon="refresh-outline"
                  variant="ghost"
                  fullWidth
                  onPress={() => {
                    setResult(null);
                    setTitle('');
                    setFields({});
                    setError(null);
                  }}
                  testID="import-start-over"
                />
              </>
            )}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Button title={t('common.cancel')} variant="ghost" fullWidth onPress={onClose} testID="import-cancel" />
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  content: { paddingHorizontal: layout.gutter, paddingTop: 4, paddingBottom: 24, gap: 14 },
  subtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19.5, color: colors.inkSoft },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 13,
  },
  missing: { alignItems: 'center', padding: 32, gap: 10 },
  missingTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  missingText: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginBottom: 8 },
  pdfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 8,
  },
  pdfIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfName: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink },
  photoHint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  pdfMeta: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted, marginTop: 1 },
  removeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orLine: { flex: 1, height: 1, backgroundColor: colors.line },
  orText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  reminderInfo: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: layout.gutter,
    paddingTop: 10,
  },
});
