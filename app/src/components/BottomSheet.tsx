import { Ionicons } from '@expo/vector-icons';
import React, { type ReactNode } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, shadow, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Contenuto fisso in basso (es. pulsante di conferma). */
  footer?: ReactNode;
  /** Larghezza massima su tablet/web. */
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Pannello a scomparsa dal basso (U6): azioni e moduli rapidi nel terzo inferiore
 * dello schermo, facilmente raggiungibili con il pollice. Usa Modal nativo (web compreso).
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 620,
  style,
  testID,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.scrim }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Chiudi"
          testID={testID ? `${testID}-backdrop` : undefined}
        />
        <View
          style={[
            styles.sheet,
            shadow.modal,
            { paddingBottom: Math.max(insets.bottom, 14) + 8, maxWidth },
            style,
          ]}
          accessibilityViewIsModal
          testID={testID}
        >
          <View style={styles.handle} accessibilityElementsHidden importantForAccessibility="no" />
          {title ? (
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Chiudi"
                hitSlop={10}
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.65 }]}
              >
                <Ionicons name="close" size={20} color={colors.inkSoft} />
              </Pressable>
            </View>
          ) : null}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
    backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    sheet: {
      width: '100%',
      maxHeight: '88%',
      backgroundColor: colors.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: colors.line,
      paddingTop: 10,
    },
    handle: {
      alignSelf: 'center',
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.lineStrong,
      marginBottom: 8,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      paddingHorizontal: 20,
      paddingBottom: 10,
    },
    title: { fontSize: 18, fontWeight: '700', color: colors.ink },
    subtitle: { fontSize: 13, lineHeight: 18, color: colors.inkSoft, marginTop: 2 },
    closeBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
    },
    body: { flexGrow: 0 },
    bodyContent: { paddingHorizontal: 20, paddingBottom: 8, gap: 12 },
    footer: { paddingHorizontal: 20, paddingTop: 10, gap: 8 },
  });
