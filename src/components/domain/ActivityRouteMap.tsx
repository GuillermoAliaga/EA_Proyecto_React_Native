import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

interface ActivityRouteMapProps {
  // Coordenadas en formato GeoJSON:
  coordinates: [number, number][];
  //Punto inicial de referencia si aún no hay recorrido:
  fallbackCenter?: [number, number];
  height?: number;
  followUser?: boolean;
}

export function ActivityRouteMap({
  coordinates,
  fallbackCenter = [1.9866, 41.2756],
  height = 280,
  followUser = true,
}: ActivityRouteMapProps) {
  const { colors, isDark } = useTheme();
  const webViewRef = useRef<WebView<{}>>(null);

  const initialHtml = useMemo(() => {
    const startLatLng =
      coordinates.length > 0
        ? `[${coordinates[0][1]}, ${coordinates[0][0]}]`
        : `[${fallbackCenter[1]}, ${fallbackCenter[0]}]`;

    const darkCss = isDark
      ? `.leaflet-tile-pane{filter:invert(100%) hue-rotate(180deg) brightness(88%) contrast(92%) saturate(85%)}.leaflet-control-attribution{background:rgba(16,19,25,0.85)!important;color:${colors.textSecondary}!important}.leaflet-control-zoom a{background:${colors.surfaceSolid}!important;color:${colors.text}!important;border-color:${colors.borderStrong}!important}`
      : '';

    return `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <style>
    html, body, #map { height: 100%; margin: 0; background: ${colors.backgroundLowest}; }
    ${darkCss}
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map').setView(${startLatLng}, 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(map);

    const polyline = L.polyline([], { color: '${colors.primary}', weight: 5, opacity: 0.9 }).addTo(map);
    let startMarker = null;
    let endMarker = null;

    window.updateRoute = function(latLngs, shouldFollow) {
      polyline.setLatLngs(latLngs);
      if (!latLngs || latLngs.length === 0) return;

      const first = latLngs[0];
      const last = latLngs[latLngs.length - 1];

      if (!startMarker) {
        startMarker = L.circleMarker(first, {
          radius: 7, color: '#ffffff', weight: 2, fillColor: '#16a34a', fillOpacity: 1
        }).addTo(map).bindPopup('Inicio');
      } else {
        startMarker.setLatLng(first);
      }

      if (!endMarker) {
        endMarker = L.circleMarker(last, {
          radius: 8, color: '#ffffff', weight: 2, fillColor: '#2563eb', fillOpacity: 1
        }).addTo(map).bindPopup('Posición actual / Fin');
      } else {
        endMarker.setLatLng(last);
      }

      if (shouldFollow) {
        map.panTo(last, { animate: true });
      } else if (latLngs.length > 1) {
        map.fitBounds(polyline.getBounds(), { padding: [24, 24], maxZoom: 16 });
      } else {
        map.setView(first, 15);
      }
    };
  </script>
</body>
</html>`;

  }, [isDark, colors.primary]);

  useEffect(() => {
    const latLngs = coordinates.map(([lng, lat]) => [lat, lng]);
    const js = `window.updateRoute && window.updateRoute(${JSON.stringify(latLngs)}, ${Boolean(followUser)}); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, [coordinates, followUser]);

  return (
    <View style={[styles.container, { height, borderColor: colors.border }]}>
      <WebView<{}>
        ref={webViewRef}
        source={{ html: initialHtml }}
        style={styles.webview}
        onLoadEnd={() => {
          const latLngs = coordinates.map(([lng, lat]) => [lat, lng]);
          const js = `window.updateRoute && window.updateRoute(${JSON.stringify(latLngs)}, ${Boolean(followUser)}); true;`;
          webViewRef.current?.injectJavaScript(js);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  webview: {
    flex: 1,
  },
});
