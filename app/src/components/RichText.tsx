import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { fonts, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_\n]+_)/g).filter((part) => part.length > 0);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <Text key={index} style={{ fontFamily: fonts.semibold }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <Text key={index} style={{ fontFamily: fonts.regularItalic }}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={index}>{part.replace(/`/g, '')}</Text>;
  });
}

/** Rendering leggero del testo dell'AI: paragrafi, elenchi puntati/numerati, **grassetto**. */
export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const styles = useThemedStyles(createStyles);
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^(\d+)[.)]\s+(.*)$/.exec(line);
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (bullet) {
      blocks.push(
        <View key={index} style={styles.row}>
          <Text style={[styles.bullet, style]}>•</Text>
          <Text style={[styles.text, style]}>{renderInline(bullet[1])}</Text>
        </View>,
      );
    } else if (numbered) {
      blocks.push(
        <View key={index} style={styles.row}>
          <Text style={[styles.number, style]}>{numbered[1]}.</Text>
          <Text style={[styles.text, style]}>{renderInline(numbered[2])}</Text>
        </View>,
      );
    } else if (heading) {
      blocks.push(
        <Text key={index} style={[styles.text, styles.heading, style]}>
          {renderInline(heading[1])}
        </Text>,
      );
    } else {
      blocks.push(
        <Text key={index} style={[styles.text, style]}>
          {renderInline(line)}
        </Text>,
      );
    }
  });

  return <View style={styles.container}>{blocks}</View>;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
  container: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  bullet: { fontSize: 15, lineHeight: 21, width: 10 },
  number: { fontSize: 14.5, lineHeight: 21, fontFamily: fonts.semibold, minWidth: 18 },
  text: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 21.5 },
  heading: { fontFamily: fonts.semibold, fontSize: 15.5 },
  bold: { fontFamily: fonts.semibold },
  italic: { fontFamily: fonts.regularItalic },
});
