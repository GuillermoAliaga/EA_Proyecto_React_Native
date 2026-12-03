import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

function formatSchedule(startTime: string, endTime: string): string {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Horario por confirmar';
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(start);
  const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time.format(start)}–${time.format(end)}`;
}

const markerIcon = L.divIcon({
  className: 'activity-map-marker',
  html: '<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#2563eb;box-shadow:0 1px 5px #334155"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function FitMarkers({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length === 1) map.setView(positions[0], 13);
    else if (positions.length > 1) map.fitBounds(positions, { padding: [24, 24], maxZoom: 14 });
    // Leaflet map object stays stable; positions drive viewport updates.
  }, [map, positions]);
  return null;
}

export function ActivitiesMap({ activities, userId, role, busyId, onToggleParticipation }: ActivitiesMapProps) {
  const { colors } = useTheme();
  const mappedActivities = useMemo(() => activities.filter((activity) => !activity.deleted && isValidCoordinate(activity)), [activities]);
  const positions = useMemo(() => mappedActivities.map((activity) => [activity.location.coordinates[1], activity.location.coordinates[0]] as [number, number]), [mappedActivities]);

  if (!mappedActivities.length) {
    return <AppCard style={styles.empty}><Text style={[styles.emptyText, { color: colors.textSecondary }]}>No hay actividades con una ubicación válida para mostrar.</Text></AppCard>;
  }

  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <MapContainer center={positions[0]} zoom={13} scrollWheelZoom style={styles.map}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <FitMarkers positions={positions} />
        {mappedActivities.map((activity) => {
          const enrolled = Boolean(userId && activity.participants.some((participant) => participant.userId === userId));
          const canJoin = role === 'USER' && activity.status === 'OPEN' && activity.participants.length < activity.capacity.maxParticipants && !enrolled;
          const canLeave = role === 'USER' && enrolled && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED';
          return (
            <Marker key={activity._id} position={[activity.location.coordinates[1], activity.location.coordinates[0]]} icon={markerIcon}>
              <Popup>
                <View style={styles.popup}>
                  <Text style={styles.title}>{activity.title}</Text>
                  <Text style={styles.detail}>{activity.location.addressName}</Text>
                  <Text style={styles.detail}>{formatSchedule(activity.schedule.startTime, activity.schedule.endTime)}</Text>
                  {enrolled ? <Text style={styles.enrolled}>Ya estás inscrito</Text> : null}
                  {canJoin || canLeave ? (
                    <Pressable disabled={busyId === activity._id} onPress={() => onToggleParticipation(activity)} style={[styles.button, busyId === activity._id && styles.disabled]}>
                      <Text style={styles.buttonText}>{busyId === activity._id ? 'Procesando…' : canLeave ? 'Desapuntarme' : 'Inscribirme'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </View>
  );
}

export default ActivitiesMap;

const styles = StyleSheet.create({
  container: { height: 300, overflow: 'hidden', borderWidth: 1, borderRadius: 12 },
  map: { height: '100%', width: '100%' },
  empty: { minHeight: 90, justifyContent: 'center' },
  emptyText: { textAlign: 'center', fontSize: 14 },
  popup: { minWidth: 190, gap: 5 },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  detail: { fontSize: 13, color: '#475569' },
  enrolled: { color: '#2563eb', fontSize: 12, fontWeight: '600' },
  button: { marginTop: 4, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 6, backgroundColor: '#2563eb', alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.6 },
});
