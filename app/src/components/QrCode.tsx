import qrcode from 'qrcode-generator';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * QR code disegnato con View native (nessuna immagine, funziona offline anche su web).
 * Serve per mostrare ingrandito il codice di una prenotazione o un link al banco.
 */
export function QrCode({
  value,
  size = 220,
  foreground = '#1E2A30',
  background = '#FFFFFF',
  quietZone = 3,
}: {
  value: string;
  size?: number;
  foreground?: string;
  background?: string;
  quietZone?: number;
}) {
  const matrix = useMemo(() => {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(value, 'Byte');
      qr.make();
      const count = qr.getModuleCount();
      const rows: boolean[][] = [];
      for (let r = 0; r < count; r += 1) {
        const row: boolean[] = [];
        for (let c = 0; c < count; c += 1) row.push(qr.isDark(r, c));
        rows.push(row);
      }
      return rows;
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix || matrix.length === 0) return null;
  const count = matrix.length;
  const total = count + quietZone * 2;
  const cell = size / total;
  return (
    <View
      style={[styles.wrap, { width: size, height: size, backgroundColor: background, padding: cell * quietZone }]}
      accessibilityRole="image"
      accessibilityLabel="Codice QR"
    >
      <View style={{ width: count * cell, height: count * cell }}>
        {matrix.map((row, r) => {
          const runs: { start: number; length: number }[] = [];
          let c = 0;
          while (c < count) {
            if (!row[c]) {
              c += 1;
              continue;
            }
            const start = c;
            while (c < count && row[c]) c += 1;
            runs.push({ start, length: c - start });
          }
          return (
            <View key={r} style={{ width: count * cell, height: cell }}>
              {runs.map((run, i) => (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    left: run.start * cell,
                    top: 0,
                    width: run.length * cell,
                    height: cell,
                    backgroundColor: foreground,
                  }}
                />
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
