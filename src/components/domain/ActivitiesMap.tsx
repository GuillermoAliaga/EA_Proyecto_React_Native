import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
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
}

function isValidCoordinate(activity: Activity): boolean {
  const coordinates = activity.location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return false;
  const [longitude, latitude] = coordinates;
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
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

function createMapHtml(activities: Activity[], userId: string | undefined, role: UserRole, busyId?: string | null, selectedCoordinates?: [number, number] | null): string {
  const markers = activities.map((activity) => {
    const enrolled = Boolean(userId && activity.participants.some((participant) => participant.userId === userId));
    const full = activity.participants.length >= activity.capacity.maxParticipants;
    const state = enrolled ? 'joined' : full ? 'full' : 'available';
    const canJoin = role === 'USER' && activity.status === 'OPEN' &&
      activity.participants.length < activity.capacity.maxParticipants && !enrolled;
    const canLeave = role === 'USER' && enrolled && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED';
    const button = canJoin || canLeave
      ? `<button onclick="sendToggle('${escapeHtml(activity._id)}')" ${busyId === activity._id ? 'disabled' : ''}>${busyId === activity._id ? 'Procesando…' : canLeave ? 'Desapuntarme' : 'Inscribirme'}</button>`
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
      stateLabel: enrolled ? 'Apuntado' : full ? 'Completa' : 'Disponible',
      button,
    };
  });
  // Escape script terminators so backend text cannot break out of the JSON literal.
  const payload = JSON.stringify(markers).replace(/</g, '\\u003c');
  const picked = selectedCoordinates ? `[${selectedCoordinates[1]},${selectedCoordinates[0]}]` : 'null';
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0} .leaflet-popup-content{min-width:190px;font:14px Arial,sans-serif}.title{font-weight:bold;font-size:16px;margin-bottom:6px}.address,.schedule{margin:5px 0;color:#475569}.state{display:inline-block;padding:4px 8px;border-radius:12px;color:#fff;font-weight:bold;font-size:12px}button{margin-top:8px;padding:8px 12px;border:0;border-radius:6px;background:#2563eb;color:#fff;font-weight:bold}button:disabled{opacity:.6}</style></head><body><div id="map" aria-label="Mapa de actividades"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const items=${payload};const picked=${picked};const stateColors={joined:'#16A34A',full:'#6B7280',available:'#2563EB'};const map=L.map('map');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);window.sendToggle=id=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'toggle',id}));const bounds=[];items.forEach(a=>{const icon=L.divIcon({className:'activity-marker',html:'<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:'+stateColors[a.state]+';box-shadow:0 1px 5px #334155"></span>',iconSize:[24,24],iconAnchor:[12,12]});const marker=L.marker([a.latitude,a.longitude],{icon}).addTo(map);bounds.push([a.latitude,a.longitude]);marker.bindPopup('<div class="title">'+escapeText(a.title)+'</div><span class="state" style="background:'+stateColors[a.state]+'">'+escapeText(a.stateLabel)+'</span><div class="address">'+escapeText(a.address)+'</div><div class="schedule">'+escapeText(a.schedule)+'</div>'+a.button)});function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}if(picked){L.marker(picked).addTo(map);map.setView(picked,15)}else if(bounds.length===1)map.setView(bounds[0],13);else if(bounds.length)map.fitBounds(bounds,{padding:[24,24],maxZoom:14});else map.setView([40.4168,-3.7038],5);map.on('click',e=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'pick',longitude:e.latlng.lng,latitude:e.latlng.lat})));</script></body></html>`;
}

export function ActivitiesMap({ activities, userId, role, busyId, onToggleParticipation, selectingLocation = false, selectedCoordinates, onLocationSelected }: ActivitiesMapProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchAddress>>>([]);
  const [pickedAddress, setPickedAddress] = useState('');
  const [focusCoordinates, setFocusCoordinates] = useState<[number, number] | null>(selectedCoordinates ?? null);
  const mappedActivities = useMemo(
    () => activities.filter((activity) => !activity.deleted && isValidCoordinate(activity)),
    [activities],
  );
  const html = useMemo(() => createMapHtml(mappedActivities, userId, role, busyId, selectedCoordinates ?? focusCoordinates), [mappedActivities, userId, role, busyId, selectedCoordinates, focusCoordinates]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.searchRow}>
        <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => void runSearch()} placeholder="Buscar calle o lugar" placeholderTextColor={colors.textSecondary} returnKeyType="search" accessibilityLabel="Buscar dirección en el mapa" style={[styles.searchInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]} />
        <AppButton title="Buscar" onPress={() => void runSearch()} loading={searching} disabled={query.trim().length < 3} style={styles.searchButton} />
      </View>
      <View style={styles.legend}>
        <LegendItem color="#16A34A" label="Apuntado" />
        <LegendItem color="#6B7280" label="Completa" />
        <LegendItem color="#2563EB" label="Disponible" />
      </View>
      {searchError ? <Text style={{ color: colors.danger }}>{searchError}</Text> : null}
      {results.map((result) => <Text key={`${result.coordinates}`} onPress={() => { setPickedAddress(result.label); setSelectedCenter(result.coordinates); onLocationSelected?.(result.coordinates, result.label); setResults([]); }} style={[styles.result, { color: colors.text, backgroundColor: colors.surface }]}>{result.label}</Text>)}
      {pickedAddress ? <Text style={{ color: colors.textSecondary }}>{pickedAddress}</Text> : selectingLocation ? <Text style={{ color: colors.textSecondary }}>Pulsa un punto del mapa para fijar la ubicación y buscar su dirección.</Text> : null}
      <View style={[styles.container, { borderColor: colors.border }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.map}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data) as { type?: string; id?: string; longitude?: number; latitude?: number };
            const activity = mappedActivities.find((item) => item._id === message.id);
            if (message.type === 'toggle' && activity && busyId !== activity._id) onToggleParticipation(activity);
            if (message.type === 'pick' && Number.isFinite(message.longitude) && Number.isFinite(message.latitude)) {
              const picked: [number, number] = [message.longitude!, message.latitude!];
              setSelectedCenter(picked);
              setPickedAddress('Buscando dirección…');
              void reverseGeocode(picked[0], picked[1]).then((address) => {
                setPickedAddress(address);
                onLocationSelected?.(picked, address);
              }).catch((error: unknown) => setPickedAddress(error instanceof Error ? error.message : 'No se pudo encontrar la dirección.'));
            }
          } catch { /* Ignore messages not sent by the map. */ }
        }}
        accessibilityLabel="Mapa de actividades"
      />
      </View>
    </View>
  );

  async function runSearch() {
    setSearching(true); setSearchError(null); setResults([]);
    try {
      const found = await searchAddress(query);
      if (!found.length) setSearchError('No se encontraron direcciones.');
      setResults(found);
    } catch (error) { setSearchError(error instanceof Error ? error.message : 'No se pudo buscar la dirección.'); }
    finally { setSearching(false); }
  }

  function setSelectedCenter(coords: [number, number]) {
    // Updating the WebView HTML recenters it and adds a marker.
    setFocusCoordinates(coords);
  }
}

export default ActivitiesMap;

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInput: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 15 },
  searchButton: { minHeight: 46 },
  result: { padding: 10, borderRadius: 8, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center' },
  legendItem: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  container: { height: 300, overflow: 'hidden', borderWidth: 1, borderRadius: 12 },
  map: { flex: 1, backgroundColor: '#e2e8f0' },
});

function LegendItem({ color, label }: { color: string; label: string }) {
  return <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text>{label}</Text></View>;
}
