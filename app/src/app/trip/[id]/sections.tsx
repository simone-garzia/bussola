import { Ionicons } from '@expo/vector-icons';
import {
  SECTION_ORDER,
  getTemplate,
  sectionCountLabel,
  sectionDisplayTitle,
  usedStandardTypes,
  type SectionType,
  type Trip,
} from '@bussola/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { Button, IconButton } from '@/components/Button';
import { TextField } from '@/components/Field';
import { Banner, SectionTitle } from '@/components/ProgressBar';
import { confirmAction } from '@/lib/confirm';
import { useI18n } from '@/lib/i18n';
import { useTrips } from '@/lib/store';
import { fonts, layout, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

const MAX_SECTIONS_HINT = 20;

export default function SectionsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { hydrated, getTrip } = useTrips();
  const { t } = useI18n();
  const trip = getTrip(tripId);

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
  if (!trip) {
    return (
      <View style={styles.root}>
        <View style={styles.column}>
          <AppHeader title={t('sections.title')} onClose={goBack} />
          <View style={styles.missing}>
            <Text style={styles.missingTitle}>{t('sections.notFound')}</Text>
            <Button title={t('common.home')} variant="secondary" onPress={() => router.replace('/')} />
          </View>
        </View>
      </View>
    );
  }
  return <SectionsManager trip={trip} onClose={goBack} />;
}

type RenameState = { mode: 'create' } | { mode: 'rename'; sectionId: string; title: string; icon: string } | null;

function SectionsManager({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { addSection, renameSection, removeSection, moveSection } = useTrips();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
  const [rename, setRename] = useState<RenameState>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftIcon, setDraftIcon] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);

  const used = usedStandardTypes(trip);
  const atMax = trip.sections.length >= MAX_SECTIONS_HINT;

  const handleAddStandard = (type: SectionType) => {
    if (atMax) {
      setFeedback({ tone: 'danger', message: t('sections.feedbackLimit', { max: MAX_SECTIONS_HINT }) });
      return;
    }
    const template = getTemplate(type, locale);
    const id = addSection(trip.id, type);
    if (!id) {
      setFeedback({ tone: 'danger', message: t('sections.feedbackAddFailed', { title: template.title }) });
      return;
    }
    setFeedback({ tone: 'success', message: t('sections.feedbackAdded', { title: template.title }) });
  };

  const openCreateCustom = () => {
    if (atMax) {
      setFeedback({ tone: 'danger', message: t('sections.feedbackLimit', { max: MAX_SECTIONS_HINT }) });
      return;
    }
    setRename({ mode: 'create' });
    setDraftTitle('');
    setDraftIcon('📌');
    setDraftError(null);
  };

  const openRename = (sectionId: string, title: string, icon: string) => {
    setRename({ mode: 'rename', sectionId, title, icon });
    setDraftTitle(title);
    setDraftIcon(icon);
    setDraftError(null);
  };

  const closeRename = () => {
    setRename(null);
    setDraftError(null);
  };

  const submitRename = () => {
    if (!rename) return;
    const cleanTitle = draftTitle.trim();
    const cleanIcon = draftIcon.trim() || '📌';
    if (!cleanTitle) {
      setDraftError(t('sections.modalErrorEmpty'));
      return;
    }
    const duplicate = trip.sections.find(
      (s) =>
        s.id !== (rename.mode === 'rename' ? rename.sectionId : '') &&
        s.title.toLocaleLowerCase('it-IT') === cleanTitle.toLocaleLowerCase('it-IT'),
    );
    if (duplicate) {
      setDraftError(t('sections.modalErrorDuplicate', { title: duplicate.title }));
      return;
    }
    if (rename.mode === 'create') {
      const id = addSection(trip.id, 'custom', { title: cleanTitle.slice(0, 60), icon: cleanIcon });
      if (!id) {
        setDraftError(t('sections.modalErrorCreate'));
        return;
      }
      setFeedback({ tone: 'success', message: t('sections.feedbackCreated', { title: cleanTitle }) });
    } else {
      renameSection(trip.id, rename.sectionId, { title: cleanTitle.slice(0, 60), icon: cleanIcon });
      setFeedback({ tone: 'success', message: t('sections.feedbackUpdated') });
    }
    closeRename();
  };

  const handleDelete = async (sectionId: string, title: string, itemCount: number) => {
    const confirmed = await confirmAction({
      title: t('sections.deleteConfirmTitle', { title }),
      message:
        itemCount === 0
          ? t('sections.deleteConfirmEmpty')
          : itemCount === 1
            ? t('sections.deleteConfirmOne')
            : t('sections.deleteConfirmMany', { count: itemCount }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    await removeSection(trip.id, sectionId);
    setFeedback({ tone: 'success', message: t('sections.feedbackDeleted', { title }) });
  };

  const move = (sectionId: string, direction: -1 | 1) => {
    moveSection(trip.id, sectionId, direction);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.column, { paddingBottom: insets.bottom }]}>
        <AppHeader
          title={t('sections.title')}
          subtitle={`${trip.emoji}  ${trip.name}`}
          onClose={onClose}
        />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {feedback ? <Banner tone={feedback.tone} message={feedback.message} /> : null}

          <View style={styles.block}>
            <SectionTitle
              title={t('sections.yourSections')}
              subtitle={trip.sections.length === 0 ? t('sections.subtitleEmpty') : t('sections.subtitle')}
            />
            {trip.sections.map((section, index) => {
              const template = getTemplate(section.type, locale);
              const shownTitle = sectionDisplayTitle(section, locale);
              return (
                <View key={section.id} style={styles.sectionCard} testID={`manage-section-${section.id}`}>
                  <View style={styles.sectionTop}>
                    <View style={[styles.sectionIcon, { backgroundColor: template.accent }]}>
                      <Text style={styles.sectionEmoji}>{section.icon}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.sectionTitle} numberOfLines={1}>
                        {shownTitle}
                      </Text>
                      <Text style={styles.sectionMeta} numberOfLines={1}>
                        {sectionCountLabel(section, locale)} · {template.title}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.sectionActions}>
                    <IconButton
                      icon="chevron-up"
                      size={36}
                      iconSize={18}
                      disabled={index === 0}
                      onPress={() => move(section.id, -1)}
                      accessibilityLabel={t('sections.moveUpAria', { title: shownTitle })}
                      testID={`move-up-${section.id}`}
                    />
                    <IconButton
                      icon="chevron-down"
                      size={36}
                      iconSize={18}
                      disabled={index === trip.sections.length - 1}
                      onPress={() => move(section.id, 1)}
                      accessibilityLabel={t('sections.moveDownAria', { title: shownTitle })}
                      testID={`move-down-${section.id}`}
                    />
                    <View style={styles.actionsSpacer} />
                    <Button
                      title={t('sections.rename')}
                      icon="create-outline"
                      size="sm"
                      variant="secondary"
                      onPress={() => openRename(section.id, shownTitle, section.icon)}
                      testID={`rename-${section.id}`}
                    />
                    <IconButton
                      icon="trash-outline"
                      size={38}
                      iconSize={18}
                      color={colors.danger}
                      backgroundColor={colors.dangerSoft}
                      borderColor={colors.dangerSoft}
                      onPress={() => {
                        void handleDelete(section.id, shownTitle, section.items.length);
                      }}
                      accessibilityLabel={t('sections.deleteAria', { title: shownTitle })}
                      testID={`delete-section-${section.id}`}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.block}>
            <SectionTitle
              title={t('sections.addTitle')}
              subtitle={atMax ? t('sections.addSubtitleMax', { max: MAX_SECTIONS_HINT }) : t('sections.addSubtitle')}
            />
            <View style={styles.grid}>
              {SECTION_ORDER.map((type) => {
                const template = getTemplate(type, locale);
                const isCustom = type === 'custom';
                const already = !isCustom && used.has(type);
                const disabled = already || atMax;
                const cardTitle = isCustom ? t('sections.customCardTitle') : template.title;
                return (
                  <Pressable
                    key={type}
                    onPress={() => {
                      if (isCustom) openCreateCustom();
                      else handleAddStandard(type);
                    }}
                    disabled={disabled}
                    testID={`add-template-${type}`}
                    accessibilityRole="button"
                    accessibilityLabel={
                      already ? t('sections.alreadyAria', { title: template.title }) : t('sections.addAria', { title: cardTitle })
                    }
                    accessibilityState={{ disabled }}
                    style={({ pressed }) => [
                      styles.templateCard,
                      already && styles.templateCardDisabled,
                      atMax && !already && styles.templateCardDisabled,
                      pressed && !disabled && { opacity: 0.8, transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    <View style={styles.templateTop}>
                      <View style={[styles.templateIcon, { backgroundColor: template.accent }]}>
                        <Text style={styles.templateEmoji}>{isCustom ? '✨' : template.icon}</Text>
                      </View>
                      <View style={styles.templatePlus}>
                        <Ionicons
                          name={already ? 'checkmark' : 'add'}
                          size={17}
                          color={already ? colors.muted : colors.primary}
                        />
                      </View>
                    </View>
                    <Text style={styles.templateTitle}>{cardTitle}</Text>
                    <Text style={styles.templateText} numberOfLines={2}>
                      {already ? t('sections.alreadyPresent') : template.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>

      <Modal visible={rename !== null} transparent animationType="fade" onRequestClose={closeRename} statusBarTranslucent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={closeRename} accessibilityLabel={t('common.close')} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {rename?.mode === 'create' ? t('sections.modalCreateTitle') : t('sections.modalRenameTitle')}
            </Text>
            <TextField
              label={t('sections.modalTitleLabel')}
              placeholder={t('sections.modalTitlePlaceholder')}
              value={draftTitle}
              onChangeText={(value) => {
                setDraftTitle(value);
                if (draftError) setDraftError(null);
              }}
              error={draftError ?? undefined}
              maxLength={60}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={submitRename}
              testID="section-title-input"
            />
            <TextField
              label={t('sections.modalEmojiLabel')}
              optional
              placeholder="📌"
              value={draftIcon}
              onChangeText={setDraftIcon}
              maxLength={8}
              testID="section-icon-input"
            />
            <View style={styles.modalActions}>
              <Button title={t('common.cancel')} variant="ghost" onPress={closeRename} style={{ flex: 1 }} />
              <Button
                title={rename?.mode === 'create' ? t('sections.modalCreate') : t('common.save')}
                icon="checkmark"
                onPress={submitRename}
                style={{ flex: 1 }}
                testID="section-modal-submit"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  missing: { alignItems: 'center', padding: 32, gap: 12 },
  missingTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  content: { paddingHorizontal: layout.gutter, paddingTop: 4, paddingBottom: 32, gap: 22 },
  block: { gap: 12 },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 13,
    gap: 11,
  },
  sectionTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  sectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionEmoji: { fontSize: 20, lineHeight: 26 },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 15.5, color: colors.ink },
  sectionMeta: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted, marginTop: 2 },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionsSpacer: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  templateCard: {
    flexGrow: 1,
    flexBasis: 158,
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 5,
  },
  templateCardDisabled: { opacity: 0.55 },
  templateTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  templateIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateEmoji: { fontSize: 19, lineHeight: 25 },
  templatePlus: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.ink },
  templateText: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17.5, color: colors.inkSoft },

  modalOverlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 20,
    gap: 14,
    ...shadow.modal,
  },
  modalTitle: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: colors.ink },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 2 },
});
