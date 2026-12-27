import { Ionicons } from '@expo/vector-icons';
import { newId, type Trip } from '@bussola/core';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import type { IoniconName } from '@/components/Button';
import { RichText } from '@/components/RichText';
import { checkAiHealth, sendAiMessage, type AiHealth, type AiHistoryEntry } from '@/lib/ai';
import { confirmAction, notify } from '@/lib/confirm';
import { hapticSuccess } from '@/lib/haptics';
import { useI18n } from '@/lib/i18n';
import { clearChat, loadChat, loadServerUrl, saveChat } from '@/lib/settings';
import { useTrips } from '@/lib/store';
import type { TranslationKey } from '@/lib/translations';
import { fonts, layout, radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  operations?: string[];
  error?: boolean;
  mode?: 'ai' | 'demo';
}

const SUGGESTIONS: { icon: IoniconName; labelKey: TranslationKey; promptKey: TranslationKey }[] = [
  { icon: 'help-circle-outline', labelKey: 'assistant.s1.label', promptKey: 'assistant.s1.prompt' },
  { icon: 'bag-add-outline', labelKey: 'assistant.s2.label', promptKey: 'assistant.s2.prompt' },
  { icon: 'checkmark-done-outline', labelKey: 'assistant.s3.label', promptKey: 'assistant.s3.prompt' },
  { icon: 'albums-outline', labelKey: 'assistant.s4.label', promptKey: 'assistant.s4.prompt' },
  { icon: 'sparkles-outline', labelKey: 'assistant.s5.label', promptKey: 'assistant.s5.prompt' },
];

function buildHistory(messages: ChatMessage[]): AiHistoryEntry[] {
  const entries: AiHistoryEntry[] = [];
  for (const message of messages) {
    if (message.error) continue;
    const content = message.content.trim();
    if (!content) continue;
    const last = entries[entries.length - 1];
    if (last && last.role === message.role) {
      last.content = `${last.content}\n${content}`.slice(-4000);
    } else {
      entries.push({ role: message.role, content: content.slice(0, 4000) });
    }
  }
  const trimmed = entries.slice(-20);
  while (trimmed.length > 0 && trimmed[0].role !== 'user') trimmed.shift();
  return trimmed;
}

export default function AssistantScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const tripId = typeof params.id === 'string' ? params.id : '';
  const { hydrated, getTrip } = useTrips();
  const { t } = useI18n();
  const trip = getTrip(tripId);

  const onClose = () => {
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
          <AppHeader title={t('assistant.title')} onClose={onClose} />
          <View style={styles.centered}>
            <Text style={styles.missingTitle}>{t('assistant.tripNotFound')}</Text>
            <Text style={styles.missingText}>{t('assistant.tripNotFoundText')}</Text>
          </View>
        </View>
      </View>
    );
  }
  return <AssistantChat key={trip.id} trip={trip} onClose={onClose} />;
}

function AssistantChat({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { colors, dark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, t } = useI18n();
  const { applyAiOperations, aiUndo, undoAiOperations, dismissAiUndo } = useTrips();

  const tripRef = useRef(trip);
  useEffect(() => {
    tripRef.current = trip;
  }, [trip]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  const [chatLoaded, setChatLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const serverUrlRef = useRef<string>('');
  const [health, setHealth] = useState<AiHealth | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const commitMessages = useCallback(
    (next: ChatMessage[]) => {
      messagesRef.current = next;
      setMessages(next);
      void saveChat(trip.id, next);
    },
    [trip.id],
  );

  // Carica la conversazione salvata per questo viaggio.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadChat(trip.id);
      if (cancelled) return;
      const loaded: ChatMessage[] = stored.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        operations: m.operations,
        error: m.error,
        mode: m.mode,
      }));
      messagesRef.current = loaded;
      setMessages(loaded);
      setChatLoaded(true);
      if (loaded.length > 0) {
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [trip.id]);

  const refreshHealth = useCallback(async () => {
    setChecking(true);
    try {
      const url = await loadServerUrl();
      serverUrlRef.current = url;
      const result = await checkAiHealth(url, locale);
      setHealth(result);
      setHealthError(null);
    } catch (error) {
      setHealth(null);
      setHealthError(error instanceof Error ? error.message : t('settings.checkErrorFallback'));
    } finally {
      setChecking(false);
    }
  }, [locale, t]);

  // Ricontrolla il server ogni volta che la schermata torna in primo piano
  // (ad esempio dopo aver cambiato l'indirizzo nelle Impostazioni).
  useFocusEffect(
    useCallback(() => {
      void refreshHealth();
    }, [refreshHealth]),
  );

  const scrollToEnd = (animated = true) => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated }));
  };

  const send = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sendingRef.current) return;
    const currentTrip = tripRef.current;
    sendingRef.current = true;
    setSending(true);

    const userMessage: ChatMessage = { id: newId('msg'), role: 'user', content: text };
    const withUser = [...messagesRef.current, userMessage];
    commitMessages(withUser);
    setInput('');
    scrollToEnd();

    const priorForHistory = withUser;
    try {
      let serverUrl = serverUrlRef.current;
      if (!serverUrl) {
        serverUrl = await loadServerUrl();
        serverUrlRef.current = serverUrl;
      }
      const result = await sendAiMessage({
        serverUrl,
        history: buildHistory(priorForHistory),
        trip: currentTrip,
        locale,
      });

      let appliedLabels: string[] = [];
      let note = '';
      if (result.operations.length > 0) {
        const applied = applyAiOperations(currentTrip.id, result.operations, locale);
        appliedLabels = applied.applied.map((entry) => entry.label);
        if (applied.applied.length === 0) {
          note = `\n\n${t('assistant.opsNotApplied')}`;
        } else if (applied.skipped > 0) {
          note = `\n\n${applied.skipped === 1 ? t('assistant.opsSkippedOne', { count: 1 }) : t('assistant.opsSkippedMany', { count: applied.skipped })}`;
        }
      }

      const replyText = result.reply.trim() || (appliedLabels.length ? t('assistant.doneFallback') : '');
      const assistantMessage: ChatMessage = {
        id: newId('msg'),
        role: 'assistant',
        content: (replyText || t('assistant.replyFallback')) + note,
        operations: appliedLabels.length ? appliedLabels : undefined,
        mode: result.mode,
      };
      commitMessages([...withUser, assistantMessage]);
      setHealth({ ok: true, mode: result.mode, model: result.model ?? null });
      setHealthError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : t('assistant.genericError');
      const assistantMessage: ChatMessage = {
        id: newId('msg'),
        role: 'assistant',
        content: message,
        error: true,
      };
      commitMessages([...withUser, assistantMessage]);
    } finally {
      sendingRef.current = false;
      setSending(false);
      scrollToEnd();
    }
  };

  const handleClear = async () => {
    if (sendingRef.current || messages.length === 0) return;
    const confirmed = await confirmAction({
      title: t('assistant.clearConfirmTitle'),
      message: t('assistant.clearConfirmMessage'),
      confirmLabel: t('assistant.clearConfirmButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    messagesRef.current = [];
    setMessages([]);
    await clearChat(trip.id);
  };

  const statusColor = healthError ? colors.danger : health ? (health.mode === 'ai' ? colors.success : colors.gold) : colors.muted;
  const statusText = checking
    ? t('assistant.statusChecking')
    : healthError
      ? t('assistant.statusOffline')
      : health
        ? health.mode === 'ai'
          ? health.model
            ? t('assistant.statusAiModel', { model: health.model })
            : t('assistant.statusAi')
          : t('assistant.statusDemo')
        : t('assistant.statusUnknown');

  const canSend = input.trim().length > 0 && !sending && chatLoaded;

  return (
    <View style={styles.root}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.column}>
          <AppHeader
            title={t('assistant.title')}
            subtitle={`${trip.emoji}  ${trip.name}`}
            onClose={onClose}
            right={
              <Pressable
                onPress={() => {
                  void handleClear();
                }}
                disabled={sending || messages.length === 0}
                accessibilityRole="button"
                accessibilityLabel={t('assistant.clearAria')}
                testID="clear-chat"
                style={({ pressed }) => [styles.headerAction, (sending || messages.length === 0) && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="trash-outline" size={19} color={colors.inkSoft} />
              </Pressable>
            }
          />

          {aiUndo && aiUndo.tripId === trip.id ? (
            <View style={styles.undoBar} testID="assistant-undo-bar">
              <Ionicons name="sparkles" size={15} color={colors.gold} />
              <Text style={styles.undoText}>
                {aiUndo.count === 1 ? t('trip.aiUndoOne') : t('trip.aiUndoApplied', { count: aiUndo.count })}
              </Text>
              <Pressable
                onPress={() => {
                  hapticSuccess();
                  if (undoAiOperations(trip.id)) notify(t('assistant.undoButton'), t('assistant.undone'));
                  else notify(t('assistant.undoButton'), t('assistant.undoNone'));
                }}
                accessibilityRole="button"
                accessibilityLabel={t('trip.aiUndoButton')}
                testID="assistant-undo"
                style={({ pressed }) => [styles.undoBtn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="arrow-undo-outline" size={14} color={colors.primary} />
                <Text style={styles.undoBtnText}>{t('trip.aiUndoButton')}</Text>
              </Pressable>
              <Pressable
                onPress={dismissAiUndo}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                hitSlop={8}
                style={({ pressed }) => [styles.undoClose, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="close" size={16} color={colors.muted} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.statusRow}>
            <Pressable
              onPress={() => {
                void refreshHealth();
              }}
              accessibilityRole="button"
              accessibilityLabel={t('assistant.statusAria')}
              testID="ai-status"
              style={({ pressed }) => [styles.statusPill, pressed && { opacity: 0.7 }]}
            >
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusLabel} numberOfLines={1}>
                {statusText}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel={t('assistant.settingsAria')}
              testID="assistant-open-settings"
              style={({ pressed }) => [styles.settingsLink, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="settings-outline" size={14} color={colors.teal} />
              <Text style={styles.settingsLinkText}>{t('assistant.settingsLink')}</Text>
            </Pressable>
          </View>

          {!chatLoaded ? (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={[styles.listContent, messages.length === 0 && { flexGrow: 1 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => {
                // Con la schermata di benvenuto non scrolliamo in fondo: il contenuto deve restare visibile dall'alto.
                if (messagesRef.current.length > 0) scrollToEnd(false);
              }}
            >
              {messages.length === 0 ? (
                <View style={styles.welcome}>
                  <View style={styles.welcomeAvatar}>
                    <Ionicons name="sparkles" size={30} color={colors.primary} />
                  </View>
                  <Text style={styles.welcomeTitle}>{t('assistant.welcomeTitle')}</Text>
                  <Text style={styles.welcomeText}>
                    {health?.mode === 'ai' ? t('assistant.welcomeAi') : t('assistant.welcomeDemo')}
                  </Text>
                  <View style={styles.suggestions}>
                    {SUGGESTIONS.map((item, index) => {
                      const label = t(item.labelKey);
                      const prompt = t(item.promptKey);
                      return (
                        <Pressable
                          key={item.promptKey}
                          onPress={() => {
                            void send(prompt);
                          }}
                          disabled={sending}
                          testID={`suggestion-${index}`}
                          accessibilityRole="button"
                          accessibilityLabel={label}
                          style={({ pressed }) => [styles.suggestion, pressed && { opacity: 0.75 }]}
                        >
                          <View style={styles.suggestionIcon}>
                            <Ionicons name={item.icon} size={18} color={colors.teal} />
                          </View>
                          <Text style={styles.suggestionText}>{label}</Text>
                          <Ionicons name="arrow-up-outline" size={16} color={colors.muted} style={{ transform: [{ rotate: '45deg' }] }} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <View style={styles.messages}>
                  {messages.map((message) =>
                    message.role === 'user' ? (
                      <View key={message.id} style={styles.userRow}>
                        <View style={styles.userBubble}>
                          <Text style={styles.userText} testID="user-message">
                            {message.content}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View key={message.id} style={styles.assistantRow}>
                        <View style={[styles.avatar, message.error && { backgroundColor: colors.dangerSoft }]}>
                          <Ionicons
                            name={message.error ? 'warning-outline' : 'sparkles'}
                            size={16}
                            color={message.error ? colors.danger : colors.primary}
                          />
                        </View>
                        <View style={styles.assistantBody}>
                          <Text style={styles.speaker}>
                            {message.error
                              ? t('assistant.speakerError')
                              : message.mode === 'demo'
                                ? t('assistant.speakerDemo')
                                : t('assistant.speakerAi')}
                          </Text>
                          <View style={[styles.assistantBubble, message.error && styles.errorBubble]} testID="assistant-message">
                            <RichText
                              text={message.content}
                              style={[styles.assistantText, message.error ? { color: colors.danger } : null]}
                            />
                            {message.operations && message.operations.length > 0 ? (
                              <View style={styles.ops}>
                                {message.operations.map((label, index) => (
                                  <View key={`${message.id}-op-${index}`} style={styles.opRow}>
                                    <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                                    <Text style={styles.opText}>{label}</Text>
                                  </View>
                                ))}
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    ),
                  )}

                  {sending ? (
                    <View style={styles.assistantRow} testID="assistant-typing">
                      <View style={styles.avatar}>
                        <Ionicons name="sparkles" size={16} color={colors.primary} />
                      </View>
                      <View style={styles.assistantBody}>
                        <Text style={styles.speaker}>{t('assistant.speakerAi')}</Text>
                        <View style={[styles.assistantBubble, styles.typingBubble]}>
                          <ActivityIndicator size="small" color={colors.primary} />
                          <Text style={styles.typingText}>{t('assistant.typing')}</Text>
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>
              )}
            </ScrollView>
          )}

          <View style={[styles.composerWrap, { paddingBottom: insets.bottom + 10 }]}>
            <View style={styles.composer}>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={t('assistant.inputPlaceholder')}
                placeholderTextColor={colors.muted}
                style={[styles.input, webNoOutline]}
                multiline
                maxLength={1000}
                editable={chatLoaded}
                testID="chat-input"
                accessibilityLabel={t('assistant.inputAria')}
              />
              <Pressable
                onPress={() => {
                  void send(input);
                }}
                disabled={!canSend}
                testID="chat-send"
                accessibilityRole="button"
                accessibilityLabel={t('assistant.sendAria')}
                accessibilityState={{ disabled: !canSend }}
                style={({ pressed }) => [
                  styles.sendButton,
                  !canSend && styles.sendButtonDisabled,
                  pressed && canSend && { opacity: 0.85, transform: [{ scale: 0.96 }] },
                ]}
              >
                <Ionicons name="arrow-up" size={21} color={colors.onPrimary} />
              </Pressable>
            </View>
            <Text style={styles.disclaimer}>{t('assistant.disclaimer')}</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const webNoOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as TextStyle | null;

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  column: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  missingTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink, marginBottom: 6 },
  missingText: { fontFamily: fonts.regular, fontSize: 14, color: colors.inkSoft, textAlign: 'center' },

  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: layout.gutter,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.goldSoft,
  },
  undoText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.ink },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  undoBtnText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.primary },
  undoClose: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: layout.gutter,
    paddingBottom: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.inkSoft, flexShrink: 1 },
  settingsLink: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 2 },
  settingsLinkText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.teal },

  listContent: { paddingHorizontal: layout.gutter, paddingTop: 8, paddingBottom: 18 },
  welcome: { alignItems: 'center', paddingTop: 18, gap: 8 },
  welcomeAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  welcomeTitle: { fontFamily: fonts.displayBold, fontSize: 25, color: colors.ink, letterSpacing: -0.2 },
  welcomeText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20.5,
    color: colors.inkSoft,
    textAlign: 'center',
    maxWidth: 460,
    marginBottom: 8,
  },
  suggestions: { width: '100%', maxWidth: 500, gap: 8 },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  suggestionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, color: colors.ink },

  messages: { gap: 14 },
  userRow: { alignItems: 'flex-end' },
  userBubble: {
    maxWidth: '86%',
    backgroundColor: colors.ink,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21, color: colors.bg },
  assistantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  assistantBody: { flex: 1, minWidth: 0, gap: 4 },
  speaker: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: colors.muted,
    marginLeft: 4,
  },
  assistantBubble: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorBubble: { backgroundColor: colors.dangerSoft, borderColor: 'rgba(185,58,43,0.22)' },
  assistantText: { color: colors.ink, fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21.5 },
  ops: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 6,
  },
  opRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  opText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18, color: colors.inkSoft },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  typingText: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.inkSoft },

  composerWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    width: '100%',
    maxWidth: layout.maxWidth - 28,
    alignSelf: 'center',
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    lineHeight: 20,
    color: colors.ink,
  },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.fab,
  },
  sendButtonDisabled: { backgroundColor: colors.lineStrong, shadowOpacity: 0, elevation: 0 },
  disclaimer: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 7,
    maxWidth: 480,
    alignSelf: 'center',
  },
});
