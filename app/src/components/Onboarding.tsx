import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, type IoniconName } from '@/components/Button';
import { hapticSelection } from '@/lib/haptics';
import { useI18n } from '@/lib/i18n';
import { animateLayout } from '@/lib/motion';
import { fonts, layout, radius, spacing, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

interface Slide {
  emoji: string;
  icon: IoniconName;
  titleKey: 'onboarding.slide1Title' | 'onboarding.slide2Title' | 'onboarding.slide3Title';
  textKey: 'onboarding.slide1Text' | 'onboarding.slide2Text' | 'onboarding.slide3Text';
  gradient: [string, string];
}

const SLIDES: Slide[] = [
  { emoji: '🧳', icon: 'albums-outline', titleKey: 'onboarding.slide1Title', textKey: 'onboarding.slide1Text', gradient: ['#0E5C66', '#1F8E93'] },
  { emoji: '🗺️', icon: 'navigate-outline', titleKey: 'onboarding.slide2Title', textKey: 'onboarding.slide2Text', gradient: ['#A83A1F', '#E0743E'] },
  { emoji: '🔒', icon: 'shield-checkmark-outline', titleKey: 'onboarding.slide3Title', textKey: 'onboarding.slide3Text', gradient: ['#1E2A5A', '#4A5FB8'] },
];

/**
 * Introduzione al primo avvio (U8): 3 schermate brevi, poi «Crea il primo viaggio»
 * oppure «Prova il viaggio di esempio». Si può saltare; si rivede dalle Impostazioni.
 */
export function Onboarding({
  onSkip,
  onCreate,
  onDemo,
}: {
  onSkip: () => void;
  onCreate: () => void;
  onDemo: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  const goNext = () => {
    hapticSelection();
    animateLayout();
    setStep((s) => Math.min(SLIDES.length - 1, s + 1));
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
      showsVerticalScrollIndicator={false}
      testID="onboarding"
    >
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="compass" size={19} color="#FFFFFF" />
          </View>
          <Text style={styles.brandName}>Bussola</Text>
        </View>
        <Pressable
          onPress={onSkip}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
          hitSlop={10}
          testID="onboarding-skip"
          style={({ pressed }) => [styles.skipBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
        </Pressable>
      </View>

      <LinearGradient colors={slide.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroBigEmoji}>{slide.emoji}</Text>
        <View style={styles.heroIcon}>
          <Ionicons name={slide.icon} size={36} color="#FFFFFF" />
        </View>
        <Text style={styles.heroStep}>{t('onboarding.step', { n: step + 1, total: SLIDES.length })}</Text>
        <Text style={styles.heroTitle}>{t(slide.titleKey)}</Text>
        <Text style={styles.heroText}>{t(slide.textKey)}</Text>
      </LinearGradient>

      <View style={styles.dotsRow} accessibilityElementsHidden importantForAccessibility="no">
        {SLIDES.map((_, index) => (
          <Pressable
            key={index}
            onPress={() => {
              hapticSelection();
              setStep(index);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.step', { n: index + 1, total: SLIDES.length })}
            style={[styles.dot, index === step && styles.dotActive]}
          />
        ))}
      </View>

      {!isLast ? (
        <Button title={t('onboarding.next')} iconRight="arrow-forward" size="lg" fullWidth onPress={goNext} testID="onboarding-next" />
      ) : (
        <View style={styles.actions}>
          <Button title={t('onboarding.create')} icon="add" size="lg" fullWidth onPress={onCreate} testID="onboarding-create" />
          <Button
            title={t('onboarding.demo')}
            icon="sparkles-outline"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={onDemo}
            testID="onboarding-demo"
          />
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    content: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, gap: spacing.lg, flexGrow: 1 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    brandMark: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '-8deg' }],
    },
    brandName: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, letterSpacing: -0.2 },
    skipBtn: { minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    skipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.inkSoft },
    hero: {
      borderRadius: radius.xl,
      padding: 24,
      paddingTop: 34,
      minHeight: 330,
      justifyContent: 'flex-end',
      overflow: 'hidden',
      gap: 8,
    },
    heroBigEmoji: { position: 'absolute', right: -12, top: -24, fontSize: 140, opacity: 0.16, transform: [{ rotate: '10deg' }] },
    heroIcon: {
      width: 66,
      height: 66,
      borderRadius: 33,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    heroStep: {
      fontFamily: fonts.semibold,
      fontSize: 11.5,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: 'rgba(255,255,255,0.82)',
    },
    heroTitle: { fontFamily: fonts.displayBold, fontSize: 29, lineHeight: 34, color: '#FFFFFF', letterSpacing: -0.3 },
    heroText: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21.5, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
    dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 4 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lineStrong },
    dotActive: { width: 24, backgroundColor: colors.primary },
    actions: { gap: 10 },
  });
