import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../config/theme';
import type { Report } from '../../models/report.model';
import { useTheme } from '../../context/ThemeContext';
import { AppBadge } from '../ui/AppBadge';
import type { BadgeVariant } from '../ui/AppBadge';
import { AppCard } from '../ui/AppCard';
import { AppButton } from '../ui/AppButton';

interface ReportCardProps {
  report: Report;
  selected?: boolean;
  busy?: boolean;
  onSelect?: () => void;
  onReview?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
}

function reportStatusVariant(status: Report['status']): BadgeVariant {
  if (status === 'PENDING') return 'warning';
  if (status === 'RESOLVED') return 'mint';
  if (status === 'DISMISSED') return 'danger';
  if (status === 'REVIEWED') return 'leisure';
  return 'default';
}

export function ReportCard({
  report,
  selected = false,
  busy = false,
  onSelect,
  onReview,
  onArchive,
  onDelete,
}: ReportCardProps) {
  const { colors } = useTheme();
  return (
    <AppCard
      style={styles.card}
      accentColor={report.status === 'PENDING' ? colors.warning : colors.primary}
    >
      <View style={styles.heading}>
        {onSelect ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Seleccionar denuncia ${report._id}`}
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
        <Text style={[styles.title, { color: colors.text }]}>{report.reason}</Text>
        <AppBadge label={report.status} variant={reportStatusVariant(report.status)} />
      </View>
      {report.deleted ? <AppBadge label="Archivada" variant="danger" /> : null}
      <Text style={[styles.target, { color: colors.textSecondary }]}>
        Objetivo: {report.targetType} · {report.targetId}
      </Text>
      {report.description ? (
        <Text style={[styles.description, { color: colors.textVariant }]}>
          {report.description}
        </Text>
      ) : null}
      {onReview || onArchive || onDelete ? (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          {onReview ? (
            <AppButton title="Revisar" variant="secondary" size="sm" onPress={onReview} />
          ) : null}
          {onArchive ? (
            <AppButton
              title="Archivar"
              variant="ghost"
              size="sm"
              onPress={onArchive}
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
  title: { flex: 1, fontSize: 16, fontWeight: '700' },
  target: { fontSize: 13 },
  description: { fontSize: 14, lineHeight: 20 },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxText: { fontWeight: '700', fontSize: 13 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
});
