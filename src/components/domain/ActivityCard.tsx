import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Activity, UserRole } from '../../models';
import { useTheme } from '../../context/ThemeContext';
import { AppBadge } from '../ui/AppBadge';
import { AppButton } from '../ui/AppButton';
import { AppCard } from '../ui/AppCard';
import { categoryLabel, subcategoryLabel } from '../../utils/category-labels';

interface ActivityCardProps {
  activity: Activity;
  role: UserRole;
  userId?: string;
  selected?: boolean;
  busy?: boolean;
  onSelect?: () => void;
  onJoin?: () => void;
  onLeave?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
}

function formatPrice(price: number): string {
  if (price === 0) return 'Gratis';
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(price);
}

function formatSchedule(startTime: string, endTime: string): string {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Fecha por confirmar';

  const date = new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).format(start);
  const times = new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${date} · ${times.format(start)}–${times.format(end)}`;
}

function truncate(text: string, length = 140): string {
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

export function ActivityCard({
  activity,
  role,
  userId,
  selected = false,
  busy = false,
  onSelect,
  onJoin,
  onLeave,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  onReport,
}: ActivityCardProps) {
  const { colors } = useTheme();
  const maxParticipants = activity.capacity.maxParticipants;
  const participantCount = activity.participants.length;
  const occupancy = maxParticipants > 0 ? participantCount / maxParticipants : 0;
  const showLastSpots = participantCount < maxParticipants && occupancy >= 0.8;
  const isEnrolled = Boolean(
    userId && activity.participants.some((participant) => participant.userId === userId),
  );
  const hasOpenSpots =
    activity.status === 'OPEN' && participantCount < maxParticipants && !activity.deleted;

  return (
    <AppCard style={styles.card}>
      <View style={styles.titleRow}>
        {role === 'ADMIN' && onSelect ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            onPress={onSelect}
            style={[
              styles.checkbox,
              { borderColor: colors.textSecondary },
              selected && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
          >
            <Text style={[styles.checkboxText, { color: colors.surface }]}>{selected ? '✓' : ''}</Text>
          </Pressable>
        ) : null}
        <Text style={[styles.title, { color: colors.text }]}>{activity.title}</Text>
        <AppBadge label={activity.deleted ? 'Archivada' : activity.status} />
      </View>

      <View style={styles.badges}>
        <AppBadge label={categoryLabel(activity.category)} />
        <AppBadge label={subcategoryLabel(activity.subcategory)} />
        <AppBadge label={activity.modality} />
        {showLastSpots ? (
          <View accessibilityLabel="Últimas plazas" style={styles.lastSpotsBadge}>
            <Text style={styles.lastSpotsLabel}>Últimas plazas</Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.description, { color: colors.text }]}>{truncate(activity.description)}</Text>
      <Text style={[styles.detail, { color: colors.textSecondary }]}>{activity.location.addressName}</Text>
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.schedule, { color: colors.textSecondary }]}
      >
        {formatSchedule(activity.schedule.startTime, activity.schedule.endTime)}
      </Text>
      <View style={styles.meta}>
        <Text style={[styles.price, { color: colors.text }]}>{formatPrice(activity.pricing.price)}</Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>
          Plazas: {participantCount}/{maxParticipants}
        </Text>
      </View>

      {role === 'USER' && isEnrolled ? (
        onLeave && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED' ? (
          <AppButton title="Desapuntarme" variant="secondary" onPress={onLeave} loading={busy} />
        ) : (
          <AppButton title="Inscrito" variant="secondary" disabled />
        )
      ) : role === 'USER' && hasOpenSpots ? (
        <AppButton title="Inscribirse" onPress={onJoin} loading={busy} disabled={busy} />
      ) : null}

      {onReport && !activity.deleted ? (
        <AppButton title="Denunciar actividad" variant="ghost" onPress={onReport} />
      ) : null}

      {role === 'ADMIN' ? (
        <View style={styles.actions}>
          <AppButton title="Editar" variant="secondary" onPress={onEdit} />
          {activity.deleted ? (
            <AppButton title="Restaurar" variant="secondary" onPress={onRestore} loading={busy} />
          ) : (
            <AppButton title="Archivar" variant="ghost" onPress={onArchive} loading={busy} />
          )}
          <AppButton title="Eliminar" variant="danger" onPress={onDelete} loading={busy} />
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 17, fontWeight: '700' },
  checkbox: {
    width: 24,
    height: 24,
    textAlign: 'center',
    textAlignVertical: 'center',
    borderWidth: 1,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxText: { fontWeight: '700' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  lastSpotsBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  lastSpotsLabel: { color: '#92400e', fontSize: 12, fontWeight: '800' },
  description: { fontSize: 14, lineHeight: 20 },
  detail: { fontSize: 13 },
  schedule: { flexShrink: 1, fontSize: 13 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  price: { fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
