import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { radii } from '../../config/theme';
import type { ThemeColors } from '../../config/theme';
import type { Activity, UserRole } from '../../models';
import { useTheme } from '../../context/ThemeContext';
import { AppButton } from '../ui/AppButton';
import { reverseGeocode, searchAddress } from '../../services/nominatim.service';

interface ActivitiesMapProps {
  activities: Activity[];
  userId?: string;
  role: UserRole;
  busyId?: string | null;
  onToggleParticipation: (activity: Activity) => void;
  selectingLocation?: boolean;
  selectedCoordinates?: [number, number] | null;
  onLocationSelected?: (coordinates: [number, number], address: string) => void;
  radiusKm?: number;
  showSearch?: boolean;
}

const MARKER_COLORS = {
  available: '#3b82f6',
  joined: '#16a34a',
  full: '#6b7280',
  cancelled: '#dc2626',
} as const;

function isValidCoordinate(activity: Activity): boolean {
  const coordinates = activity.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return false;
  const [longitude, latitude] = coordinates;
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

function formatSchedule(startTime: string, endTime: string): string {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Horario por confirmar';
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(start);
  const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time.format(start)}–${time.format(end)}`;
}

function createMapHtml(
  activities: Activity[],
  userId: string | undefined,
  role: UserRole,
  colors: ThemeColors,
  isDark: boolean,
  busyId?: string | null,
  selectedCoordinates?: [number, number] | null,
  radiusKm?: number,
): string {
  const markers = activities.map((activity) => {
    const enrolled = Boolean(
      userId && activity.participants.some((participant) => participant.userId === userId),
    );
    const cancelled = activity.status === 'CANCELLED';
    const full = activity.participants.length >= activity.capacity.maxParticipants || activity.status === 'FULL';
    const state = cancelled ? 'cancelled' : enrolled ? 'joined' : full ? 'full' : 'available';
    const isLeisure = activity.category.toUpperCase() === 'LEISURE';
    const canJoin =
      role === 'USER' &&
      activity.status === 'OPEN' &&
      activity.participants.length < activity.capacity.maxParticipants &&
      !enrolled;
    const canLeave =
      role === 'USER' &&
      enrolled &&
      activity.status !== 'COMPLETED' &&
      activity.status !== 'CANCELLED';
    const buttonClass = canLeave ? 'btn-danger' : isLeisure ? 'btn-leisure' : 'btn-primary';
    const button =
      canJoin || canLeave
        ? `<button class="${buttonClass}" onclick="sendToggle('${escapeHtml(activity._id)}')" ${busyId === activity._id ? 'disabled' : ''}>${busyId === activity._id ? 'Procesando…' : canLeave ? 'Desapuntarme' : 'Inscribirme'}</button>`
        : '';
    return {
      id: activity._id,
      title: activity.title,
      address: activity.location.addressName,
      schedule: formatSchedule(activity.schedule.startTime, activity.schedule.endTime),
      latitude: activity.location.coordinates[1],
      longitude: activity.location.coordinates[0],
      enrolled,
      state,
      stateLabel: cancelled ? 'Cancelada' : enrolled ? 'Inscrito' : full ? 'Completa' : 'Disponible',
      button,
    };
  });
  const payload = JSON.stringify(markers).replace(/</g, '\\u003c');
  const picked = selectedCoordinates ? `[${selectedCoordinates[1]},${selectedCoordinates[0]}]` : 'null';
  const darkTileCss = isDark
    ? `.leaflet-tile-pane{filter:invert(100%) hue-rotate(180deg) brightness(88%) contrast(92%) saturate(85%)}.leaflet-control-attribution{background:rgba(16,19,25,0.85)!important;color:${colors.textSecondary}!important}.leaflet-control-attribution a{color:${colors.primarySoft}!important}.leaflet-control-zoom a{background:${colors.surfaceSolid}!important;color:${colors.text}!important;border-color:${colors.borderStrong}!important}`
    : '';

  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0;background:${colors.backgroundLowest}}.leaflet-popup-content-wrapper{border-radius:14px;background:${colors.surfaceSolid};color:${colors.text};border:1px solid ${colors.borderStrong};box-shadow:0 14px 36px rgba(0,0,0,0.45)}.leaflet-popup-tip{background:${colors.surfaceSolid}}.leaflet-popup-close-button{color:${colors.textSecondary}!important}.leaflet-popup-content{min-width:200px;font:14px system-ui,-apple-system,sans-serif;color:${colors.text}}.title{font-weight:700;font-size:15px;margin-bottom:6px;color:${colors.text}}.address,.schedule{margin:4px 0;font-size:12px;color:${colors.textSecondary}}.state{display:inline-block;padding:3px 9px;border-radius:9999px;color:#fff;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em}button{margin-top:8px;width:100%;padding:8px 14px;border:1px solid rgba(255,255,255,0.18);border-radius:9999px;font-weight:700;font-size:13px;cursor:pointer}.btn-primary{background:${colors.primary};color:${colors.onPrimary}}.btn-leisure{background:${colors.secondary};color:${colors.onSecondary}}.btn-danger{background:${colors.dangerLight};border-color:${colors.dangerBorder};color:${colors.danger}}button:disabled{opacity:.5}${darkTileCss}</style></head><body><div id="map" aria-label="Mapa de actividades"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const items=${payload};const picked=${picked};const radius=${radiusKm ?? 'null'};const stateColors=${JSON.stringify(MARKER_COLORS)};const map=L.map('map');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);window.sendToggle=id=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'toggle',id}));const bounds=[];items.forEach(a=>{const icon=L.divIcon({className:'activity-marker',html:'<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:'+stateColors[a.state]+';box-shadow:0 2px 8px rgba(0,0,0,0.45)"></span>',iconSize:[24,24],iconAnchor:[12,12]});const marker=L.marker([a.latitude,a.longitude],{icon}).addTo(map);bounds.push([a.latitude,a.longitude]);marker.bindPopup('<div class="title">'+escapeText(a.title)+'</div><span class="state" style="background:'+stateColors[a.state]+'">'+escapeText(a.stateLabel)+'</span><div class="address">'+escapeText(a.address)+'</div><div class="schedule">'+escapeText(a.schedule)+'</div>'+a.button)});function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}if(picked){L.marker(picked).addTo(map);if(radius)L.circle(picked,{radius:radius*1000,color:'${colors.primary}',fillColor:'${colors.primary}',fillOpacity:.14,weight:2,interactive:false}).addTo(map);map.setView(picked,15)}else if(bounds.length===1)map.setView(bounds[0],13);else if(bounds.length)map.fitBounds(bounds,{padding:[24,24],maxZoom:14});else map.setView([40.4168,-3.7038],5);map.on('click',e=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'pick',longitude:e.latlng.lng,latitude:e.latlng.lat})));</script></body></html>`;
}

export function ActivitiesMap({
  activities,
  userId,
  role,
  busyId,
  onToggleParticipation,
  selectingLocation = false,
  selectedCoordinates,
  onLocationSelected,
  radiusKm,
  showSearch = true,
}: ActivitiesMapProps) {
  const { colors, isDark } = useTheme();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchAddress>>>([]);
  const [pickedAddress, setPickedAddress] = useState('');
  const [focusCoordinates, setFocusCoordinates] = useState<[number, number] | null>(
    selectedCoordinates ?? null,
  );
  const mappedActivities = useMemo(
    () => activities.filter((activity) => !activity.deleted && isValidCoordinate(activity)),
    [activities],
  );
  const html = useMemo(
    () =>
      createMapHtml(
        mappedActivities,
        userId,
        role,
        colors,
        isDark,
        busyId,
        selectedCoordinates ?? focusCoordinates,
        radiusKm,
      ),
    [mappedActivities, userId, role, colors, isDark, busyId, selectedCoordinates, focusCoordinates, radiusKm],
  );

  return (
    <View style={styles.wrapper}>
      {showSearch ? <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch()}
          placeholder="Buscar calle o lugar"
          placeholderTextColor={colors.textSecondary}
          returnKeyType="search"
          accessibilityLabel="Buscar dirección en el mapa"
          style={[
            styles.searchInput,
            {
              color: colors.text,
              borderColor: colors.borderStrong,
              backgroundColor: colors.surfaceAlt,
            },
          ]}
        />
        <AppButton
          title="Buscar"
          size="sm"
          onPress={() => void runSearch()}
          loading={searching}
          disabled={query.trim().length < 3}
          style={styles.searchButton}
        />
      </View> : null}
      {showSearch && searchError ? <Text style={{ color: colors.danger }}>{searchError}</Text> : null}
      {results.map((result) => (
        <Text
          key={`${result.coordinates}`}
          onPress={() => {
            setPickedAddress(result.label);
            setSelectedCenter(result.coordinates);
            onLocationSelected?.(result.coordinates, result.label);
            setResults([]);
          }}
          style={[
            styles.result,
            {
              color: colors.text,
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          {result.label}
        </Text>
      ))}
      {pickedAddress ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{pickedAddress}</Text>
      ) : selectingLocation ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
          Pulsa un punto del mapa para fijar la ubicación y buscar su dirección.
        </Text>
      ) : null}
      <View style={[styles.container, { borderColor: colors.borderStrong }]}>
        <WebView
          originWhitelist={['*']}
          source={{ html }}
          style={[styles.map, { backgroundColor: colors.backgroundLowest }]}
          javaScriptEnabled
          domStorageEnabled
          onMessage={(event) => {
            try {
              const message = JSON.parse(event.nativeEvent.data) as {
                type?: string;
                id?: string;
                longitude?: number;
                latitude?: number;
              };
              const activity = mappedActivities.find((item) => item._id === message.id);
              if (message.type === 'toggle' && activity && busyId !== activity._id) {
                onToggleParticipation(activity);
              }
              if (
                message.type === 'pick' &&
                Number.isFinite(message.longitude) &&
                Number.isFinite(message.latitude)
              ) {
                const picked: [number, number] = [message.longitude!, message.latitude!];
                setSelectedCenter(picked);
                const rounded: [number, number] = [Number(picked[0].toFixed(6)), Number(picked[1].toFixed(6))];
                const provisional = `Zona seleccionada (${rounded[1].toFixed(4)}, ${rounded[0].toFixed(4)})`;
                setPickedAddress(provisional);
                onLocationSelected?.(rounded, provisional);
                void reverseGeocode(rounded[0], rounded[1])
                  .then((address) => {
                    setPickedAddress(address);
                    onLocationSelected?.(rounded, address);
                  }).catch(() => undefined);
              }
            } catch {
              /* Ignore messages not sent by the map. */
            }
          }}
          accessibilityLabel="Mapa de actividades"
        />
      </View>
      <View
        style={[
          styles.legend,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <LegendItem color={MARKER_COLORS.available} label="Disponible" textColor={colors.textSecondary} />
        <LegendItem color={MARKER_COLORS.joined} label="Inscrito" textColor={colors.textSecondary} />
        <LegendItem color={MARKER_COLORS.full} label="Completa" textColor={colors.textSecondary} />
        <LegendItem color={MARKER_COLORS.cancelled} label="Cancelada" textColor={colors.textSecondary} />
      </View>
    </View>
  );

  async function runSearch() {
    setSearching(true);
    setSearchError(null);
    setResults([]);
    try {
      const found = await searchAddress(query);
      if (!found.length) setSearchError('No se encontraron direcciones.');
      setResults(found);
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'No se pudo buscar la dirección.');
    } finally {
      setSearching(false);
    }
  }

  function setSelectedCenter(coords: [number, number]) {
    setFocusCoordinates(coords);
  }
}

export default ActivitiesMap;

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  searchButton: { minHeight: 44 },
  result: { padding: 12, borderRadius: radii.md, borderWidth: 1, overflow: 'hidden', fontSize: 14 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  legendItem: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  legendDot: { width: 10, height: 10, borderRadius: radii.pill },
  legendLabel: { fontSize: 12, fontWeight: '600' },
  container: { height: 320, overflow: 'hidden', borderWidth: 1, borderRadius: radii.lg },
  map: { flex: 1 },
});

function LegendItem({
  color,
  label,
  textColor,
}: {
  color: string;
  label: string;
  textColor: string;
}) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendLabel, { color: textColor }]}>{label}</Text>
    </View>
  );
}
