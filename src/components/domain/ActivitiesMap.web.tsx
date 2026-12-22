import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { radii } from '../../config/theme';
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

function formatSchedule(startTime: string, endTime: string): string {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Horario por confirmar';
  const date = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium' }).format(start);
  const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time.format(start)}–${time.format(end)}`;
}

const STATE_COLORS = {
  joined: '#16a34a',
  full: '#6b7280',
  available: '#3b82f6',
  cancelled: '#dc2626',
} as const;

function markerIcon(color: string) {
  return L.divIcon({
    className: 'activity-map-marker',
    html: `<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:${color};box-shadow:0 2px 8px rgba(0,0,0,0.45)"></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function FitMarkers({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length === 1) map.setView(positions[0], 13);
    else if (positions.length > 1) map.fitBounds(positions, { padding: [24, 24], maxZoom: 14 });
  }, [map, positions]);
  return null;
}

function MapCenter({ position }: { position: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView([position[1], position[0]], 15);
  }, [map, position]);
  return null;
}

function LocationClickHandler({ onPick }: { onPick: (coordinates: [number, number]) => void }) {
  useMapEvents({ click: (event) => onPick([event.latlng.lng, event.latlng.lat]) });
  return null;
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
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchAddress>>>([]);
  const [focusCoordinates, setFocusCoordinates] = useState<[number, number] | null>(
    selectedCoordinates ?? null,
  );
  const [pickedAddress, setPickedAddress] = useState('');
  const mappedActivities = useMemo(
    () => activities.filter((activity) => !activity.deleted && isValidCoordinate(activity)),
    [activities],
  );
  const positions = useMemo(
    () =>
      mappedActivities.map(
        (activity) =>
          [activity.location.coordinates[1], activity.location.coordinates[0]] as [number, number],
      ),
    [mappedActivities],
  );
  const activeLocation = selectedCoordinates ?? focusCoordinates;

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
        <Pressable
          key={`${result.coordinates}`}
          onPress={() => {
            setFocusCoordinates(result.coordinates);
            setPickedAddress(result.label);
            onLocationSelected?.(result.coordinates, result.label);
            setResults([]);
          }}
          style={[
            styles.result,
            { borderColor: colors.borderStrong, backgroundColor: colors.surface },
          ]}
        >
          <Text style={{ color: colors.text }}>{result.label}</Text>
        </Pressable>
      ))}
      {pickedAddress ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{pickedAddress}</Text>
      ) : selectingLocation ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
          Pulsa un punto del mapa para rellenar la dirección.
        </Text>
      ) : null}
      <View style={[styles.container, { borderColor: colors.borderStrong }]}>
        <MapContainer
          center={
            positions[0] ??
            (activeLocation ? [activeLocation[1], activeLocation[0]] : [40.4168, -3.7038])
          }
          zoom={activeLocation ? 15 : 5}
          scrollWheelZoom
          style={styles.map}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <FitMarkers positions={positions} />
          <MapCenter position={activeLocation} />
          <LocationClickHandler
            onPick={(coordinates) => {
              const picked: [number, number] = [Number(coordinates[0].toFixed(6)), Number(coordinates[1].toFixed(6))];
              const provisional = `Zona seleccionada (${picked[1].toFixed(4)}, ${picked[0].toFixed(4)})`;
              setFocusCoordinates(picked);
              setPickedAddress(provisional);
              onLocationSelected?.(picked, provisional);
              void reverseGeocode(picked[0], picked[1])
                .then((address) => {
                  setPickedAddress(address);
                    onLocationSelected?.(picked, address);
                })
                .catch(() => undefined);
            }}
          />
          {activeLocation ? (
            <Marker
              position={[activeLocation[1], activeLocation[0]]}
              icon={markerIcon(STATE_COLORS.available)}
            />
          ) : null}
          {activeLocation && radiusKm ? <Circle center={[activeLocation[1], activeLocation[0]]} radius={radiusKm * 1000} pathOptions={{ color: colors.primary, fillColor: colors.primary, fillOpacity: 0.14, weight: 2 }} /> : null}
          {mappedActivities.map((activity) => {
            const enrolled = Boolean(
              userId && activity.participants.some((participant) => participant.userId === userId),
            );
            const cancelled = activity.status === 'CANCELLED';
            const full =
              activity.participants.length >= activity.capacity.maxParticipants ||
              activity.status === 'FULL';
            const state = cancelled ? 'cancelled' : enrolled ? 'joined' : full ? 'full' : 'available';
            const stateLabel = cancelled
              ? 'Cancelada'
              : enrolled
                ? 'Inscrito'
                : full
                  ? 'Completa'
                  : 'Disponible';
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
            return (
              <Marker
                key={activity._id}
                position={[activity.location.coordinates[1], activity.location.coordinates[0]]}
                icon={markerIcon(STATE_COLORS[state])}
              >
                <Popup>
                  <View style={styles.popup}>
                    <Text style={styles.title}>{activity.title}</Text>
                    <View style={[styles.stateBadge, { backgroundColor: STATE_COLORS[state] }]}>
                      <Text style={styles.stateText}>{stateLabel}</Text>
                    </View>
                    <Text style={styles.detail}>{activity.location.addressName}</Text>
                    <Text style={styles.detail}>
                      {formatSchedule(activity.schedule.startTime, activity.schedule.endTime)}
                    </Text>
                    {enrolled ? <Text style={[styles.enrolled, { color: colors.tertiary }]}>Ya estás inscrito</Text> : null}
                    {canJoin || canLeave ? (
                      <Pressable
                        disabled={busyId === activity._id}
                        onPress={() => onToggleParticipation(activity)}
                        style={[
                          styles.button,
                          {
                            backgroundColor: canLeave
                              ? colors.dangerStrong
                              : isLeisure
                                ? colors.secondary
                                : colors.primary,
                          },
                          busyId === activity._id && styles.disabled,
                        ]}
                      >
                        <Text style={styles.buttonText}>
                          {busyId === activity._id
                            ? 'Procesando…'
                            : canLeave
                              ? 'Desapuntarme'
                              : 'Inscribirme'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </View>
      <View
        style={[
          styles.legend,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <LegendItem color={STATE_COLORS.available} label="Disponible" textColor={colors.textSecondary} />
        <LegendItem color={STATE_COLORS.joined} label="Inscrito" textColor={colors.textSecondary} />
        <LegendItem color={STATE_COLORS.full} label="Completa" textColor={colors.textSecondary} />
        <LegendItem color={STATE_COLORS.cancelled} label="Cancelada" textColor={colors.textSecondary} />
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
  result: { padding: 12, borderWidth: 1, borderRadius: radii.md },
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
  map: { height: '100%', width: '100%' },
  popup: { minWidth: 190, gap: 6 },
  title: { fontSize: 15, fontWeight: '700', color: '#101319' },
  stateBadge: { alignSelf: 'flex-start', borderRadius: radii.pill, paddingVertical: 3, paddingHorizontal: 9 },
  stateText: { color: '#ffffff', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  detail: { fontSize: 13, color: '#5b6478' },
  enrolled: { fontSize: 12, fontWeight: '700' },
  button: {
    marginTop: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.6 },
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
