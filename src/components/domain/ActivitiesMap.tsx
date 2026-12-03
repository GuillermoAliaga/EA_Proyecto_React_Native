import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { Activity, UserRole } from '../../models';
import { useTheme } from '../../context/ThemeContext';
import { AppCard } from '../ui/AppCard';

interface ActivitiesMapProps {
  activities: Activity[];
  userId?: string;
  role: UserRole;
  busyId?: string | null;
  onToggleParticipation: (activity: Activity) => void;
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

function createMapHtml(activities: Activity[], userId: string | undefined, role: UserRole, busyId?: string | null): string {
  const markers = activities.map((activity) => {
    const enrolled = Boolean(userId && activity.participants.some((participant) => participant.userId === userId));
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
      button,
    };
  });
  // Escape script terminators so backend text cannot break out of the JSON literal.
  const payload = JSON.stringify(markers).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0} .leaflet-popup-content{min-width:190px;font:14px Arial,sans-serif}.title{font-weight:bold;font-size:16px;margin-bottom:6px}.address,.schedule{margin:5px 0;color:#475569}button{margin-top:8px;padding:8px 12px;border:0;border-radius:6px;background:#2563eb;color:#fff;font-weight:bold}button:disabled{opacity:.6}</style></head><body><div id="map" aria-label="Mapa de actividades"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>const items=${payload};const map=L.map('map');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);window.sendToggle=id=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'toggle',id}));const bounds=[];items.forEach(a=>{const marker=L.marker([a.latitude,a.longitude]).addTo(map);bounds.push([a.latitude,a.longitude]);marker.bindPopup('<div class="title">'+escapeText(a.title)+'</div><div class="address">'+escapeText(a.address)+'</div><div class="schedule">'+escapeText(a.schedule)+'</div>'+(a.enrolled?'<div class="schedule">Ya estás inscrito</div>':'')+a.button)});function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}if(bounds.length===1)map.setView(bounds[0],13);else if(bounds.length)map.fitBounds(bounds,{padding:[24,24],maxZoom:14});else map.setView([40.4168,-3.7038],5);</script></body></html>`;
}

export function ActivitiesMap({ activities, userId, role, busyId, onToggleParticipation }: ActivitiesMapProps) {
  const { colors } = useTheme();
  const mappedActivities = useMemo(
    () => activities.filter((activity) => !activity.deleted && isValidCoordinate(activity)),
    [activities],
  );
  const html = useMemo(() => createMapHtml(mappedActivities, userId, role, busyId), [mappedActivities, userId, role, busyId]);

  if (!mappedActivities.length) {
    return <AppCard style={styles.empty}><Text style={[styles.emptyText, { color: colors.textSecondary }]}>No hay actividades con una ubicación válida para mostrar.</Text></AppCard>;
  }

  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.map}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data) as { type?: string; id?: string };
            const activity = mappedActivities.find((item) => item._id === message.id);
            if (message.type === 'toggle' && activity && busyId !== activity._id) onToggleParticipation(activity);
          } catch { /* Ignore messages not sent by the map. */ }
        }}
        accessibilityLabel="Mapa de actividades"
      />
    </View>
  );
}

export default ActivitiesMap;

const styles = StyleSheet.create({
  container: { height: 300, overflow: 'hidden', borderWidth: 1, borderRadius: 12 },
  map: { flex: 1, backgroundColor: '#e2e8f0' },
  empty: { minHeight: 90, justifyContent: 'center' },
  emptyText: { textAlign: 'center', fontSize: 14 },
});
