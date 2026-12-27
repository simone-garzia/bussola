import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useI18n } from '@/lib/i18n';
import { fonts, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { t } = useI18n();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.box}>
        <View style={styles.icon}>
          <Ionicons name="compass-outline" size={34} color={colors.primary} />
        </View>
        <Text style={styles.title}>{t('notFound.title')}</Text>
        <Text style={styles.text}>{t('notFound.text')}</Text>
        <Button title={t('notFound.home')} icon="home-outline" onPress={() => router.replace('/')} />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.ink },
  text: { fontFamily: fonts.regular, fontSize: 15, color: colors.inkSoft, textAlign: 'center', marginBottom: 10 },
});
