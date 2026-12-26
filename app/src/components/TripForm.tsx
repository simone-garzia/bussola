import { Ionicons } from '@expo/vector-icons';
import {
  COVER_COLORS,
  DEFAULT_EMOJI,
  DEFAULT_START_SECTIONS,
  SECTION_ORDER,
  TRIP_EMOJIS,
  coverColorName,
  getTemplate,
  type SectionType,
} from '@bussola/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { DateField } from '@/components/DateField';
import { TextField } from '@/components/Field';
import { Banner, SectionTitle } from '@/components/ProgressBar';
import { confirmAction } from '@/lib/confirm';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { colors, fonts, layout, radius } from '@/lib/theme';

interface TripFormProps {
  mode: 'create' | 'edit';
  tripId?: string;
}

const STARTER_TYPES = SECTION_ORDER.filter((type) => type !== 'custom');

export function TripForm({ mode, tripId }: TripFormProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { getTrip, createTrip, updateTrip, deleteTrip } = useTrips();
  const existing = mode === 'edit' && tripId ? getTrip(tripId) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [destination, setDestination] = useState(existing?.destination ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? DEFAULT_EMOJI);
  const [color, setColor] = useState(existing?.color ?? 'teal');
  const [startDate, setStartDate] = useState<string | null>(existing?.startDate ?? null);
  const [endDate, setEndDate] = useState<string | null>(existing?.endDate ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [sectionTypes, setSectionTypes] = useState<SectionType[]>([...DEFAULT_START_SECTIONS]);
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (mode === 'edit' && !existing) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.column}>
          <AppHeader title={t('tripForm.editTitle')} onClose={goBack} />
          <View style={styles.missing}>
            <Text style={styles.missingTitle}>{t('tripForm.notFoundTitle')}</Text>
            <Text style={styles.missingText}>{t('tripForm.notFoundText')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const toggleSectionType = (type: SectionType) => {
    setSectionTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const handleSave = () => {
    const cleanName = name.trim();
    const cleanDestination = destination.trim();
    if (!cleanName) {
      setNameError(t('tripForm.nameError'));
      setFormError(t('tripForm.formError'));
      return;
    }
    if (endDate && !startDate) {
      setFormError(t('tripForm.returnWithoutStart'));
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError(t('tripForm.endBeforeStart'));
      return;
    }
    if (sectionTypes.length > 0 && mode === 'create' && sectionTypes.length > 12) {
      setFormError(t('tripForm.tooManySections'));
      return;
    }
    setNameError(null);
    setFormError(null);

    if (mode === 'create') {
      const id = createTrip({
        name: cleanName,
        destination: cleanDestination,
        emoji,
        color,
        startDate,
        endDate,
        notes,
        sectionTypes,
      });
      router.replace({ pathname: '/trip/[id]', params: { id } });
      return;
    }

    if (!tripId) return;
    updateTrip(tripId, {
      name: cleanName,
      destination: cleanDestination,
      emoji,
      color,
      startDate,
      endDate,
      notes: notes.trim(),
    });
    goBack();
  };

  const handleDelete = async () => {
    if (!tripId || !existing) return;
    const confirmed = await confirmAction({
      title: t('tripForm.deleteConfirmTitle', { name: existing.name }),
      message: t('tripForm.deleteConfirmMessage'),
      confirmLabel: t('tripForm.deleteConfirmButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    setBusy(true);
    const deleting = deleteTrip(tripId);
    if (router.canDismiss()) router.dismissTo('/');
    else router.replace('/');
    await deleting;
    setBusy(false);
  };

  const datesInvalid = Boolean(startDate && endDate && endDate < startDate);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.column}>
          <AppHeader
            title={mode === 'create' ? t('tripForm.newTitle') : t('tripForm.editTitle')}
            subtitle={mode === 'create' ? t('tripForm.newSubtitle') : t('tripForm.editSubtitle')}
            onClose={goBack}
          />
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {formError ? <Banner tone="danger" message={formError} /> : null}

            <View style={styles.card}>
              <TextField
                label={t('tripForm.nameLabel')}
                placeholder={t('tripForm.namePlaceholder')}
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (nameError) setNameError(null);
                }}
                maxLength={80}
                error={nameError ?? undefined}
                autoCapitalize="sentences"
                returnKeyType="next"
                testID="trip-name-input"
              />
              <TextField
                label={t('tripForm.destinationLabel')}
                optional
                placeholder={t('tripForm.destinationPlaceholder')}
                value={destination}
                onChangeText={setDestination}
                maxLength={80}
                testID="trip-destination-input"
              />
              <View style={styles.dateRow}>
                <View style={styles.flex}>
                  <DateField label={t('tripForm.startLabel')} value={startDate} onChange={setStartDate} testID="trip-start-date" />
                </View>
                <View style={styles.flex}>
                  <DateField label={t('tripForm.endLabel')} value={endDate} onChange={setEndDate} testID="trip-end-date" />
                </View>
              </View>
              {datesInvalid ? (
                <Text style={styles.dateError}>{t('tripForm.endBeforeStart')}</Text>
              ) : null}
              <TextField
                label={t('tripForm.notesLabel')}
                optional
                placeholder={t('tripForm.notesPlaceholder')}
                value={notes}
                onChangeText={setNotes}
                multiline
                maxLength={2000}
                testID="trip-notes-input"
              />
            </View>

            <View style={styles.card}>
              <SectionTitle title={t('tripForm.coverTitle')} />
              <View style={styles.pickerBlock}>
                <Text style={styles.pickerLabel}>{t('tripForm.emojiLabel')}</Text>
                <View style={styles.emojiGrid}>
                  {TRIP_EMOJIS.map((item) => {
                    const selected = emoji === item;
                    return (
                      <Pressable
                        key={item}
                        onPress={() => setEmoji(item)}
                        testID={`emoji-${item}`}
                        accessibilityRole="button"
                        accessibilityLabel={t('tripForm.emojiAria', { emoji: item })}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.emojiOption,
                          selected && styles.emojiOptionSelected,
                          pressed && { opacity: 0.75 },
                        ]}
                      >
                        <Text style={styles.emojiText}>{item}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <View style={styles.pickerBlock}>
                <Text style={styles.pickerLabel}>{t('tripForm.colorLabel')}</Text>
                <View style={styles.colorRow}>
                  {COVER_COLORS.map((item) => {
                    const selected = color === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setColor(item.id)}
                        testID={`color-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={t('tripForm.colorAria', { name: coverColorName(item.id, locale) })}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.colorRing,
                          selected && { borderColor: item.from },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <LinearGradient
                          colors={[item.from, item.to]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.colorCircle}
                        >
                          {selected ? <Ionicons name="checkmark" size={17} color={colors.white} /> : null}
                        </LinearGradient>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {mode === 'create' ? (
              <View style={styles.card}>
                <SectionTitle title={t('tripForm.starterTitle')} subtitle={t('tripForm.starterSubtitle')} />
                <View style={styles.chipsWrap}>
                  {STARTER_TYPES.map((type) => {
                    const template = getTemplate(type, locale);
                    return (
                      <Chip
                        key={type}
                        emoji={template.icon}
                        label={template.title}
                        selected={sectionTypes.includes(type)}
                        onPress={() => toggleSectionType(type)}
                        testID={`starter-${type}`}
                      />
                    );
                  })}
                </View>
                <Text style={styles.hintText}>
                  {sectionTypes.length === 0
                    ? t('tripForm.starterNone')
                    : sectionTypes.length === 1
                      ? t('tripForm.starterCountOne', { count: 1 })
                      : t('tripForm.starterCountMany', { count: sectionTypes.length })}
                </Text>
              </View>
            ) : (
              <View style={styles.card}>
                <SectionTitle title={t('tripForm.sectionsTitle')} subtitle={t('tripForm.sectionsSubtitle')} />
                <Button
                  title={t('tripForm.manageSections')}
                  icon="options-outline"
                  variant="secondary"
                  fullWidth
                  onPress={() =>
                    tripId &&
                    router.replace({ pathname: '/trip/[id]/sections', params: { id: tripId } })
                  }
                  testID="manage-sections"
                />
              </View>
            )}

            <Button
              title={mode === 'create' ? t('tripForm.create') : t('tripForm.save')}
              icon="checkmark"
              size="lg"
              fullWidth
              onPress={handleSave}
              testID="save-trip"
            />

            {mode === 'edit' ? (
              <Button
                title={t('tripForm.delete')}
                icon="trash-outline"
                variant="danger"
                fullWidth
                loading={busy}
                onPress={() => {
                  void handleDelete();
                }}
                testID="delete-trip"
              />
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  content: { paddingHorizontal: layout.gutter, paddingTop: 4, gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
  },
  dateRow: { flexDirection: 'row', gap: 12 },
  dateError: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger, marginTop: -6 },
  pickerBlock: { gap: 8 },
  pickerLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12.5,
    color: colors.inkSoft,
    letterSpacing: 0.2,
  },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiOption: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiOptionSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  emojiText: { fontSize: 22, lineHeight: 28 },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hintText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
    letterSpacing: 0.1,
  },
  missing: { alignItems: 'center', padding: 32, gap: 10 },
  missingTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  missingText: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center' },
});
