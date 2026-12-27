import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

import { radius, type Palette } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/themeContext';

export interface MapMarker {
  lat: number;
  lng: number;
  title?: string;
  subtitle?: string;
  /** Colore del cerchietto (default terracotta). */
  color?: string;
  /** Emoji o numero mostrato dentro il cerchietto (alternativa al colore). */
  emoji?: string;
}

export interface MapPolyline {
  /** Punti del tracciato come coppie [lat, lng]. */
  points: [number, number][];
  color?: string;
  dashed?: boolean;
}

interface MapViewProps {
  markers: MapMarker[];
  polylines?: MapPolyline[];
  center?: { lat: number; lng: number } | null;
  zoom?: number;
  height?: number;
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
}

const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;
const FALLBACK_PIN = '#D4542D';
const FALLBACK_ROUTE = '#176B69';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** HTML autocontenuto con Leaflet + tile OpenStreetMap (nessuna API key, nessun billing). */
export function buildMapHtml(input: {
  markers: MapMarker[];
  polylines?: MapPolyline[];
  center?: { lat: number; lng: number } | null;
  zoom?: number;
  interactive?: boolean;
  mapBg?: string;
  dark?: boolean;
  pinFallback?: string;
  routeFallback?: string;
}): string {
  const interactive = input.interactive !== false;
  const markers = input.markers
    .filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng))
    .map((m) => ({
      lat: m.lat,
      lng: m.lng,
      title: escapeHtml(m.title ?? ''),
      subtitle: escapeHtml(m.subtitle ?? ''),
      color: HEX_COLOR.test(m.color ?? '') ? m.color : input.pinFallback ?? FALLBACK_PIN,
      emoji: m.emoji ? escapeHtml(m.emoji) : '',
    }));
  const polylines = (input.polylines ?? [])
    .map((line) => ({
      points: (line.points ?? [])
        .filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map((p) => [p[0], p[1]]),
      color: HEX_COLOR.test(line.color ?? '') ? line.color : input.routeFallback ?? FALLBACK_ROUTE,
      dashed: line.dashed === true,
    }))
    .filter((line) => line.points.length >= 2);
  const center = input.center ?? (markers[0] ? { lat: markers[0].lat, lng: markers[0].lng } : { lat: 48.8566, lng: 2.3522 });
  const zoom = input.zoom ?? 14;
  const mapBg = HEX_COLOR.test(input.mapBg ?? '') ? input.mapBg : '#EFE8DA';
  const popupTitle = input.dark ? '#F4EFE6' : '#1E2A30';
  const popupMuted = input.dark ? '#C8D1D4' : '#66757A';
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${mapBg}; }
  .pin {
    width: 30px; height: 30px; border-radius: 50%;
    border: 2.5px solid #FFFFFF; box-shadow: 0 2px 6px rgba(20,28,32,0.35);
    display: flex; align-items: center; justify-content: center;
    color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-weight: 700; font-size: 13px; line-height: 1; box-sizing: border-box;
  }
  .leaflet-popup-content { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 13px; margin: 10px 12px; }
  .leaflet-popup-content b { font-size: 14px; color: ${popupTitle}; }
  .leaflet-popup-content span { color: ${popupMuted}; font-size: 12px; }
  .leaflet-control-attribution { font-size: 9px; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function () {
  var interactive = ${interactive ? 'true' : 'false'};
  var markers = ${escapeScriptJson(markers)};
  var polylines = ${escapeScriptJson(polylines)};
  var fallbackCenter = [${center.lat}, ${center.lng}];
  var map = L.map('map', {
    zoomControl: interactive,
    dragging: interactive,
    scrollWheelZoom: interactive,
    doubleClickZoom: interactive,
    touchZoom: interactive,
    boxZoom: interactive,
    keyboard: interactive,
    tap: interactive
  });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  var bounds = [];
  polylines.forEach(function (line) {
    L.polyline(line.points, {
      color: line.color,
      weight: 4,
      opacity: 0.85,
      lineCap: 'round',
      dashArray: line.dashed ? '8 8' : null
    }).addTo(map);
    line.points.forEach(function (p) { bounds.push(p); });
  });
  markers.forEach(function (m) {
    var html = '<div class="pin" style="background:' + m.color + '">' + (m.emoji || '') + '</div>';
    var icon = L.divIcon({ className: '', html: html, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -16] });
    var marker = L.marker([m.lat, m.lng], { icon: icon }).addTo(map);
    if (m.title || m.subtitle) {
      var popup = (m.title ? '<b>' + m.title + '</b>' : '') + (m.subtitle ? '<br /><span>' + m.subtitle + '</span>' : '');
      marker.bindPopup(popup);
    }
    bounds.push([m.lat, m.lng]);
  });
  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: ${zoom} });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], ${zoom});
  } else {
    map.setView(fallbackCenter, ${zoom});
  }
})();
</script>
</body>
</html>`;
}

/**
 * Mappa Leaflet/OpenStreetMap: WebView su iOS/Android, iframe su web.
 * Mostra marker e tracciati; offline resta un riquadro neutro (i link a Google Maps sono altrove).
 */
export function MapView({ markers, polylines, center, zoom, height = 180, interactive = false, style }: MapViewProps) {
  const { colors, dark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const html = buildMapHtml({
    markers,
    polylines,
    center,
    zoom,
    interactive,
    mapBg: colors.bgDeep,
    dark,
    pinFallback: colors.primary,
    routeFallback: colors.teal,
  });
  const containerStyle = [styles.container, { height }, style];
  if (Platform.OS === 'web') {
    return (
      <View style={containerStyle}>
        {React.createElement('iframe' as never, {
          srcDoc: html,
          title: 'Mappa',
          sandbox: 'allow-scripts allow-same-origin',
          style: { border: 0, width: '100%', height: '100%', display: 'block', pointerEvents: interactive ? 'auto' : 'none' },
        } as never)}
      </View>
    );
  }
  return (
    <View style={containerStyle}>
      <WebView
        source={{ html }}
        style={[styles.webview, { backgroundColor: colors.bgDeep }]}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={interactive}
        setSupportMultipleWindows={false}
        androidLayerType="software"
      />
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      width: '100%',
      borderRadius: radius.md,
      overflow: 'hidden',
      backgroundColor: colors.bgDeep,
      borderWidth: 1,
      borderColor: colors.line,
    },
    webview: { flex: 1 },
  });
