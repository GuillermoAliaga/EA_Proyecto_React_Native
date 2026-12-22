import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { radii } from '../../config/theme';
import type { Activity, UserRole } from '../../models';
import { useTheme } from '../../context/ThemeContext';
import { AppBadge } from '../ui/AppBadge';
import type { BadgeVariant } from '../ui/AppBadge';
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
  onInvite?: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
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

function statusBadgeVariant(activity: Activity): BadgeVariant {
  if (activity.deleted || activity.status === 'CANCELLED') return 'danger';
  if (activity.status === 'OPEN') return 'mint';
  return 'default';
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
  onInvite,
  onComplete,
  onCancel,
}: ActivityCardProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const maxParticipants = activity.capacity.maxParticipants;
  const participantCount = activity.participants.length;
  const occupancy = maxParticipants > 0 ? participantCount / maxParticipants : 0;
  const showLastSpots = participantCount < maxParticipants && occupancy >= 0.8;
  const isEnrolled = Boolean(
    userId && activity.participants.some((participant) => participant.userId === userId),
  );
  const isFull = participantCount >= maxParticipants || activity.status === 'FULL';
  const creatorId = typeof activity.creatorId === 'string' ? activity.creatorId : activity.creatorId?._id;
  const isMine = Boolean(userId && creatorId === userId);
  const canQuickManage = isMine && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED';
  const hasOpenSpots =
    activity.status === 'OPEN' && participantCount < maxParticipants && !activity.deleted;
  const isLeisure = activity.category.toUpperCase() === 'LEISURE';
  const categoryVariant: BadgeVariant = isLeisure ? 'leisure' : 'sport';

  return (
    <AppCard style={styles.card} accentColor={isLeisure ? colors.secondary : colors.primary}>
      <View style={styles.topRow}>
        <View style={styles.badges}>
          {role === 'ADMIN' && onSelect ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={onSelect}
              style={[
                styles.checkbox,
                { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt },
                selected && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.checkboxText, { color: colors.onPrimary }]}>
                {selected ? '✓' : ''}
              </Text>
            </Pressable>
          ) : null}
          <AppBadge label={categoryLabel(activity.category)} variant={categoryVariant} />
          <AppBadge label={subcategoryLabel(activity.subcategory)} variant={categoryVariant} />
        </View>
        <View
          style={[
            styles.pricePill,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.price, { color: colors.text }]}>
            {formatPrice(activity.pricing.price)}
          </Text>
        </View>
      </View>

      <Pressable accessibilityRole="link" onPress={() => router.push(`/(protected)/activities/${encodeURIComponent(activity._id)}` as never)}>
        <Text style={[styles.title, { color: colors.text }]}>{activity.title}</Text>
      </Pressable>

      <View style={styles.badges}>
        <AppBadge
          label={activity.deleted ? 'Archivada' : activity.status}
          variant={statusBadgeVariant(activity)}
          dot={activity.status === 'OPEN' && !activity.deleted}
        />
        <AppBadge label={activity.modality} />
        {activity.location.isStoreLocation ? <AppBadge label="Tienda" variant="mint" /> : null}
        {showLastSpots ? <AppBadge label="Últimas plazas" variant="warning" /> : null}
      </View>

      <Text style={[styles.description, { color: colors.textSecondary }]}>
        {truncate(activity.description)}
      </Text>

      <View
        style={[
          styles.metaStack,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>
            {activity.location.isStoreLocation ? 'TIENDA' : 'LUGAR'}
          </Text>
          <Text numberOfLines={1} style={[styles.metaValue, { color: colors.text }]}>
            {activity.location.addressName}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>HORARIO</Text>
          <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.metaValue, { color: colors.text }]}>
            {formatSchedule(activity.schedule.startTime, activity.schedule.endTime)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>PLAZAS</Text>
          <AppBadge
            label={`${participantCount}/${maxParticipants} plazas`}
            variant={isFull ? 'default' : 'mint'}
            dot={!isFull}
          />
        </View>
      </View>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {onInvite && activity.status === 'OPEN' && participantCount < maxParticipants ? <AppButton title="Invitar amigo" variant="secondary" size="sm" onPress={onInvite} /> : null}
        {canQuickManage ? <View style={styles.actions}>{role !== 'ADMIN' && onEdit ? <AppButton title="Editar" variant="secondary" size="sm" onPress={onEdit} /> : null}{onComplete ? <AppButton title="Finalizar" variant="mint" size="sm" onPress={onComplete} loading={busy} /> : null}{onCancel ? <AppButton title="Cancelar actividad" variant="danger" size="sm" onPress={onCancel} loading={busy} /> : null}</View> : null}
        {role === 'USER' && isEnrolled ? (
          <View style={styles.enrolledRow}>
            <AppBadge label="Inscrito" variant="mint" dot />
            {onLeave && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED' ? (
              <AppButton
                title="Desapuntarme"
                variant="danger"
                size="sm"
                onPress={onLeave}
                loading={busy}
              />
            ) : null}
          </View>
        ) : role === 'USER' && hasOpenSpots ? (
          <AppButton
            title="Inscribirse"
            variant={isLeisure ? 'leisure' : 'primary'}
            onPress={onJoin}
            loading={busy}
            disabled={busy}
          />
        ) : null}

        {onReport && !activity.deleted ? (
          <AppButton
            title="Denunciar actividad"
            variant="ghost"
            size="sm"
            onPress={onReport}
          />
        ) : null}

        {role === 'ADMIN' ? (
          <View style={styles.actions}>
            <AppButton title="Editar" variant="secondary" size="sm" onPress={onEdit} />
            {activity.deleted ? (
              <AppButton
                title="Restaurar"
                variant="mint"
                size="sm"
                onPress={onRestore}
                loading={busy}
              />
            ) : (
              <AppButton
                title="Archivar"
                variant="secondary"
                size="sm"
                onPress={onArchive}
                loading={busy}
              />
            )}
            <AppButton
              title="Eliminar"
              variant="danger"
              size="sm"
              onPress={onDelete}
              loading={busy}
            />
          </View>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 11 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.25 },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxText: { fontWeight: '700', fontSize: 13 },
  badges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  pricePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  price: { fontSize: 13, fontWeight: '700' },
  description: { fontSize: 14, lineHeight: 20 },
  metaStack: {
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.45,
  },
  metaValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  enrolledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
