import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../config/theme';
import type { User } from '../../models/user.model';
import { useTheme } from '../../context/ThemeContext';
import { AppBadge } from '../ui/AppBadge';
import type { BadgeVariant } from '../ui/AppBadge';
import { AppCard } from '../ui/AppCard';
import { AppButton } from '../ui/AppButton';

interface UserCardProps {
  user: User;
  isCurrentUser?: boolean;
  selected?: boolean;
  busy?: boolean;
  onSelect?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onDelete?: () => void;
}

function roleBadgeVariant(role: User['role']): BadgeVariant {
  if (role === 'ADMIN') return 'leisure';
  if (role === 'STORE_HOST') return 'mint';
  return 'sport';
}

export function UserCard({
  user,
  isCurrentUser = false,
  selected = false,
  busy = false,
  onSelect,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
}: UserCardProps) {
  const { colors } = useTheme();
  return (
    <AppCard
      style={styles.card}
      accentColor={user.role === 'ADMIN' ? colors.secondary : colors.primary}
    >
      <View style={styles.heading}>
        {!isCurrentUser && onSelect ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Seleccionar usuario ${user.name}`}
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
        <Text style={[styles.name, { color: colors.text }]}>{user.name}</Text>
        <AppBadge label={user.role} variant={roleBadgeVariant(user.role)} />
      </View>
      <Text style={[styles.email, { color: colors.textSecondary }]}>{user.email}</Text>
      <View style={styles.badges}>
        {user.isBanned ? <AppBadge label="Baneado" variant="danger" /> : null}
        {user.deleted ? <AppBadge label="Archivado" variant="danger" /> : null}
        {isCurrentUser ? <AppBadge label="Tu cuenta" variant="mint" dot /> : null}
      </View>
      {onEdit || onArchive || onRestore || onDelete ? (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          {onEdit ? (
            <AppButton title="Editar" variant="secondary" size="sm" onPress={onEdit} />
          ) : null}
          {!user.deleted && onArchive ? (
            <AppButton
              title="Archivar"
              variant="ghost"
              size="sm"
              onPress={onArchive}
              loading={busy}
              disabled={isCurrentUser}
            />
          ) : null}
          {!isCurrentUser && user.deleted && onRestore ? (
            <AppButton
              title="Restaurar"
              variant="mint"
              size="sm"
              onPress={onRestore}
              loading={busy}
            />
          ) : null}
          {onDelete ? (
            <AppButton
              title="Eliminar"
              variant="danger"
              size="sm"
              onPress={onDelete}
              loading={busy}
              disabled={isCurrentUser}
            />
          ) : null}
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontSize: 17, fontWeight: '700' },
  email: { fontSize: 14 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxText: { fontWeight: '700', fontSize: 13 },
});
