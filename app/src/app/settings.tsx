import { Ionicons } from '@expo/vector-icons';
import { SUPPORTED_LOCALES, formatDateIt, isLocalServerUrl, localeLabel, tripStats, type Locale } from '@bussola/core';
import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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
import { TextField } from '@/components/Field';
import { Banner, SectionTitle } from '@/components/ProgressBar';
import { checkAiHealth } from '@/lib/ai';
import { exportBackup, importBackupFromFile } from '@/lib/backup';
import { confirmAction } from '@/lib/confirm';
import { useI18n } from '@/lib/i18n';
import {
  defaultServerUrl,
  loadServerUrl,
  normalizeServerUrl,
  saveServerUrl,
} from '@/lib/settings';
import { useTrips } from '@/lib/store';
import { colors, fonts, layout, radius } from '@/lib/theme';

type CheckState =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'ok'; model: string | null }
  | { state: 'demo' }
  | { state: 'error'; message: string };

type Notice = { tone: 'success' | 'danger' | 'warning' | 'info'; message: string } | null;

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, setLocale, t } = useI18n();
  const { trips, loadDemoTrip, replaceTrips, resetAll } = useTrips();

  const [serverUrl, setServerUrl] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>({ state: 'idle' });
  const [loaded, setLoaded] = useState(false);

  const [backupNotice, setBackupNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<'export' | 'import' | 'reset' | null>(null);

  const runCheck = useCallback(
    async (url: string) => {
      setCheck({ state: 'checking' });
      try {
        const health = await checkAiHealth(url, locale);
        if (health.mode === 'ai') setCheck({ state: 'ok', model: health.model });
        else setCheck({ state: 'demo' });
      } catch (error) {
        setCheck({
          state: 'error',
          message: error instanceof Error ? error.message : t('settings.checkErrorFallback'),
        });
      }
    },
    [locale, t],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const url = await loadServerUrl();
      if (cancelled) return;
      setServerUrl(url);
      setSavedUrl(url);
      setLoaded(true);
      void runCheck(url);
    })();
    return () => {
      cancelled = true;
    };
  }, [runCheck]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const handleLanguage = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    setBackupNotice(null);
    setUrlError(null);
    // I messaggi d'errore erano nella lingua precedente: si rivaluterà la connessione.
    setCheck((prev) => (prev.state === 'error' ? { state: 'idle' } : prev));
  };

  const handleUrlBlur = () => {
    const normalized = normalizeServerUrl(serverUrl);
    if (normalized) {
      setUrlError(null);
      if (normalized !== serverUrl) setServerUrl(normalized);
      if (normalized !== savedUrl) {
        setSavedUrl(normalized);
        void saveServerUrl(normalized);
      }
    } else if (serverUrl.trim()) {
      setUrlError(t('settings.aiUrlBlurError'));
    }
  };

  const handleCheck = async () => {
    const normalized = normalizeServerUrl(serverUrl);
    if (!normalized) {
      setUrlError(t('settings.aiUrlError'));
      setCheck({ state: 'idle' });
      return;
    }
    setUrlError(null);
    setServerUrl(normalized);
    setSavedUrl(normalized);
    await saveServerUrl(normalized);
    await runCheck(normalized);
  };

  const handleResetUrl = async () => {
    const url = defaultServerUrl();
    setServerUrl(url);
    setSavedUrl(url);
    setUrlError(null);
    await saveServerUrl(url);
    await runCheck(url);
  };

  const handleExport = async () => {
    setBusy('export');
    setBackupNotice(null);
    try {
      const result = await exportBackup(trips, locale);
      if (result.missingFiles > 0) {
        setBackupNotice({
          tone: 'warning',
          message:
            result.missingFiles === 1
              ? t('settings.exportPartialOne', { fileName: result.fileName })
              : t('settings.exportPartialMany', { fileName: result.fileName, count: result.missingFiles }),
        });
      } else {
        setBackupNotice({
          tone: 'success',
          message:
            Platform.OS === 'web'
              ? t('settings.exportSuccessWeb', { fileName: result.fileName })
              : t('settings.exportSuccessNative', { fileName: result.fileName }),
        });
      }
    } catch (error) {
      setBackupNotice({
        tone: 'danger',
        message: error instanceof Error ? error.message : t('settings.exportError'),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleImport = async () => {
    setBusy('import');
    setBackupNotice(null);
    try {
      const imported = await importBackupFromFile(locale);
      if (!imported) return;
      const dateLabel = imported.exportedAt
        ? t('settings.importConfirmDateLabel', { date: formatDateIt(imported.exportedAt.slice(0, 10), locale) })
        : '';
      const missingLabel =
        imported.missingFiles === 0
          ? ''
          : imported.missingFiles === 1
            ? t('settings.importConfirmMissingOne')
            : t('settings.importConfirmMissingMany', { count: imported.missingFiles });
      const confirmed = await confirmAction({
        title: t('settings.importConfirmTitle'),
        message:
          imported.trips.length === 1
            ? t('settings.importConfirmTripsOne', { dateLabel, missingLabel })
            : t('settings.importConfirmTripsMany', { count: imported.trips.length, dateLabel, missingLabel }),
        confirmLabel: t('settings.importConfirmButton'),
        cancelLabel: t('common.cancel'),
        destructive: true,
      });
      if (!confirmed) return;
      await replaceTrips(imported.trips);
      const success =
        imported.trips.length === 1
          ? t('settings.importSuccessOne')
          : t('settings.importSuccessMany', { count: imported.trips.length });
      const partial =
        imported.missingFiles === 0
          ? ''
          : imported.missingFiles === 1
            ? t('settings.importPartialOne')
            : t('settings.importPartialMany', { count: imported.missingFiles });
      setBackupNotice({ tone: imported.missingFiles > 0 ? 'warning' : 'success', message: success + partial });
    } catch (error) {
      setBackupNotice({
        tone: 'danger',
        message: error instanceof Error ? error.message : t('settings.importError'),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleDemo = () => {
    const id = loadDemoTrip(locale);
    if (router.canDismiss()) router.dismissAll();
    router.push({ pathname: '/trip/[id]', params: { id } });
  };

  const handleResetAll = async () => {
    const totalAttachments = trips.reduce((sum, trip) => sum + tripStats(trip).attachmentCount, 0);
    const confirmed = await confirmAction({
      title: t('settings.resetConfirmTitle'),
      message: t('settings.resetConfirmMessage', {
        trips: trips.length,
        tripsWord: trips.length === 1 ? t('settings.statTripsOne') : t('settings.statTripsMany'),
        attachments: totalAttachments,
        attWord: totalAttachments === 1 ? t('settings.statAttachmentsOne') : t('settings.statAttachmentsMany'),
      }),
      confirmLabel: t('settings.resetConfirmButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    setBusy('reset');
    setBackupNotice(null);
    try {
      await resetAll();
      setBackupNotice({ tone: 'success', message: t('settings.resetSuccess') });
    } catch (error) {
      setBackupNotice({
        tone: 'danger',
        message: error instanceof Error ? error.message : t('settings.resetError'),
      });
    } finally {
      setBusy(null);
    }
  };

  const totals = trips.reduce(
    (acc, trip) => {
      const stats = tripStats(trip);
      acc.items += stats.itemCount;
      acc.attachments += stats.attachmentCount;
      return acc;
    },
    { items: 0, attachments: 0 },
  );

  const isWeb = Platform.OS === 'web';
  const defaultUrl = defaultServerUrl();
  const helperKey = isWeb
    ? 'settings.aiHelperWeb'
    : Platform.OS === 'android'
      ? 'settings.aiHelperAndroid'
      : 'settings.aiHelperIos';
  // 10.0.2.2 è l'alias dell'emulatore Android: su un telefono fisico non è raggiungibile.
  const emulatorUrlOnDevice =
    !isWeb && Platform.OS === 'android' && Device.isDevice === true && /^https?:\/\/10\.0\.2\.2(?::\d+)?(?:\/|$)/i.test(serverUrl.trim());

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.column}>
          <AppHeader title={t('common.settings')} subtitle={t('settings.subtitle')} onClose={goBack} />
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 36 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* ── Lingua ────────────────────────────────────────────────── */}
            <View style={styles.card}>
              <SectionTitle title={t('settings.languageTitle')} subtitle={t('settings.languageSubtitle')} />
              <View style={styles.languageRow} accessibilityRole="radiogroup">
                {SUPPORTED_LOCALES.map((code) => {
                  const selected = locale === code;
                  const label = localeLabel(code);
                  return (
                    <Pressable
                      key={code}
                      onPress={() => handleLanguage(code)}
                      testID={`language-${code}`}
                      accessibilityRole="radio"
                      accessibilityLabel={label}
                      accessibilityState={{ selected, checked: selected }}
                      style={({ pressed }) => [
                        styles.langOption,
                        selected && styles.langOptionSelected,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                        {selected ? <View style={styles.radioInner} /> : null}
                      </View>
                      <Text style={[styles.langLabel, selected && styles.langLabelSelected]}>{label}</Text>
                      <Text style={styles.langCode}>{code.toUpperCase()}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* ── Assistente AI ─────────────────────────────────────────── */}
            <View style={styles.card}>
              <SectionTitle title={t('settings.aiTitle')} subtitle={t('settings.aiSubtitle')} />
              <TextField
                label={t('settings.aiUrlLabel')}
                placeholder={defaultUrl}
                value={serverUrl}
                onChangeText={(value) => {
                  setServerUrl(value);
                  if (urlError) setUrlError(null);
                  if (check.state !== 'idle' && check.state !== 'checking') setCheck({ state: 'idle' });
                }}
                onBlur={handleUrlBlur}
                error={urlError ?? undefined}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                leadingIcon="server-outline"
                editable={loaded}
                testID="server-url-input"
              />
              <Text style={styles.helperText}>{t(helperKey)}</Text>
              {emulatorUrlOnDevice ? <Banner tone="warning" message={t('settings.emulatorUrlWarning')} /> : null}

              {check.state === 'checking' ? (
                <Banner
                  tone="info"
                  message={t(isLocalServerUrl(serverUrl) ? 'settings.checking' : 'settings.checkingRemote')}
                />
              ) : null}
              {check.state === 'ok' ? (
                <Banner
                  tone="success"
                  message={check.model ? t('settings.checkOk', { model: check.model }) : t('settings.checkOkNoModel')}
                />
              ) : null}
              {check.state === 'demo' ? <Banner tone="warning" message={t('settings.checkDemo')} /> : null}
              {check.state === 'error' ? <Banner tone="danger" message={check.message} /> : null}

              <View style={styles.rowButtons}>
                <Button
                  title={t('settings.verify')}
                  icon="pulse-outline"
                  loading={check.state === 'checking'}
                  disabled={busy !== null || !loaded}
                  onPress={() => {
                    void handleCheck();
                  }}
                  style={styles.grow}
                  testID="check-server"
                />
                <Button
                  title={t('settings.default')}
                  icon="refresh-outline"
                  variant="secondary"
                  disabled={busy !== null || check.state === 'checking' || !loaded}
                  onPress={() => {
                    void handleResetUrl();
                  }}
                  style={styles.grow}
                  testID="reset-server-url"
                />
              </View>

              <View style={styles.tipBox}>
                <Ionicons name="key-outline" size={17} color={colors.inkSoft} style={{ marginTop: 1 }} />
                <Text style={styles.tipText}>{t('settings.tip')}</Text>
              </View>
            </View>

            {/* ── Backup e dati ─────────────────────────────────────────── */}
            <View style={styles.card}>
              <SectionTitle title={t('settings.backupTitle')} subtitle={t('settings.backupSubtitle')} />
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{trips.length}</Text>
                  <Text style={styles.statLabel}>
                    {trips.length === 1 ? t('settings.statTripsOne') : t('settings.statTripsMany')}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{totals.items}</Text>
                  <Text style={styles.statLabel}>
                    {totals.items === 1 ? t('settings.statItemsOne') : t('settings.statItemsMany')}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{totals.attachments}</Text>
                  <Text style={styles.statLabel}>
                    {totals.attachments === 1
                      ? t('settings.statAttachmentsOne')
                      : t('settings.statAttachmentsMany')}
                  </Text>
                </View>
              </View>

              {backupNotice ? <Banner tone={backupNotice.tone} message={backupNotice.message} /> : null}

              <Button
                title={t('settings.exportButton')}
                icon="download-outline"
                variant="dark"
                fullWidth
                loading={busy === 'export'}
                disabled={trips.length === 0 || busy !== null}
                onPress={() => {
                  void handleExport();
                }}
                testID="export-backup"
              />
              <Text style={styles.helperText}>{t('settings.exportHelper')}</Text>

              <Button
                title={t('settings.importButton')}
                icon="cloud-upload-outline"
                variant="secondary"
                fullWidth
                loading={busy === 'import'}
                disabled={busy !== null}
                onPress={() => {
                  void handleImport();
                }}
                testID="import-backup"
              />
              <Text style={styles.helperText}>{t('settings.importHelper')}</Text>
            </View>

            {/* ── Viaggio di esempio ────────────────────────────────────── */}
            <View style={styles.card}>
              <SectionTitle title={t('settings.demoTitle')} subtitle={t('settings.demoSubtitle')} />
              <Button
                title={t('settings.demoButton')}
                icon="airplane-outline"
                variant="secondary"
                fullWidth
                disabled={busy !== null}
                onPress={handleDemo}
                testID="load-demo-settings"
              />
            </View>

            {/* ── Zona pericolosa ───────────────────────────────────────── */}
            <View style={styles.card}>
              <SectionTitle title={t('settings.dangerTitle')} subtitle={t('settings.dangerSubtitle')} />
              <Button
                title={t('settings.resetButton')}
                icon="trash-outline"
                variant="danger"
                fullWidth
                loading={busy === 'reset'}
                disabled={busy !== null && busy !== 'reset'}
                onPress={() => {
                  void handleResetAll();
                }}
                testID="reset-all"
              />
            </View>

            <View style={styles.about}>
              <Text style={styles.aboutTitle}>{t('settings.aboutTitle')}</Text>
              <Text style={styles.aboutText}>{t('settings.aboutText')}</Text>
            </View>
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
    gap: 12,
  },
  helperText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: colors.muted,
  },
  languageRow: { flexDirection: 'row', gap: 10 },
  langOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  langOptionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.8,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: { borderColor: colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  langLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.inkSoft },
  langLabelSelected: { color: colors.ink },
  langCode: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.8, color: colors.muted },
  rowButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  grow: { flexGrow: 1, flexBasis: 150 },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
  },
  tipText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: colors.inkSoft,
  },
  statsRow: { flexDirection: 'row', gap: 9 },
  statBox: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 1,
  },
  statNumber: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 27, color: colors.ink },
  statLabel: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },
  about: { alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 4 },
  aboutTitle: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.inkSoft },
  aboutText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17.5,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 420,
  },
});
