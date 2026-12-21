import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivitiesCalendar } from './ActivitiesCalendar';
import { AppBadge } from '../ui/AppBadge';
import { AppCard } from '../ui/AppCard';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';
import type { Activity } from '../../models';
import { subcategoryLabel } from '../../utils/category-labels';

export function StoreHostDashboard({ activities }: { activities: Activity[] }) {
  const { colors } = useTheme(); const router = useRouter(); const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const active = useMemo(() => activities.filter((activity) => activity.status === 'OPEN' || activity.status === 'FULL'), [activities]);
  const enrolled = active.reduce((total, activity) => total + activity.participants.length, 0);
  const capacity = active.reduce((total, activity) => total + activity.capacity.maxParticipants, 0);
  const occupancy = capacity > 0 ? Math.round((enrolled / capacity) * 100) : 0;
  const revenue = activities.filter((activity) => activity.status !== 'CANCELLED').reduce((total, activity) => total + activity.participants.length * (activity.pricing.price ?? 0), 0);
  const themes = useMemo(() => {
    const groups = new Map<string, { count: number; participants: number }>();
    for (const activity of activities) { const key = activity.subcategory || 'OTHER'; const value = groups.get(key) ?? { count: 0, participants: 0 }; value.count += 1; value.participants += activity.participants.length; groups.set(key, value); }
    return [...groups.entries()].map(([key, value]) => ({ key, ...value, percent: activities.length ? Math.round((value.count / activities.length) * 100) : 0 })).sort((a, b) => b.count - a.count);
  }, [activities]);
  const listActivities = useMemo(() => [...activities].sort((a, b) => new Date(a.schedule.startTime).getTime() - new Date(b.schedule.startTime).getTime()), [activities]);
  const visibleActivities = selectedDate ? listActivities.filter((activity) => { const date = new Date(activity.schedule.startTime); return Number.isFinite(date.getTime()) && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` === selectedDate; }) : listActivities;
  const currency = (value: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(value);
  const openActivity = (id: string) => router.push(`/(protected)/activities/${encodeURIComponent(id)}` as never);
  return <View style={styles.container}>
    <View style={styles.heading}><Text style={[styles.title, { color: colors.text }]}>Panel de Tienda Organizadora</Text><Text style={[styles.subtitle, { color: colors.textSecondary }]}>Resumen de tu tienda y actividades publicadas.</Text></View>
    <View style={styles.kpis}>
      <AppCard style={styles.kpi}><Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>ACTIVIDADES ACTIVAS</Text><Text style={[styles.kpiValue, { color: colors.primarySoft }]}>{active.length}</Text></AppCard>
      <AppCard style={styles.kpi}><Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>ASISTENTES INSCRITOS</Text><Text style={[styles.kpiValue, { color: colors.tertiary }]}>{enrolled}</Text></AppCard>
      <AppCard style={styles.kpi}><Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>OCUPACIÓN MEDIA</Text><Text style={[styles.kpiValue, { color: colors.secondarySoft }]}>{occupancy}%</Text></AppCard>
    </View>
    <AppCard style={styles.card}><Text style={[styles.section, { color: colors.text }]}>Rendimiento por actividad</Text>
      {activities.slice(0, 6).length ? activities.slice(0, 6).map((activity) => { const count = activity.participants.length; const max = activity.capacity.maxParticipants || 1; const min = activity.capacity.minParticipants ?? 0; const percent = Math.min(100, Math.round((count / max) * 100)); const minPercent = Math.min(100, Math.round((min / max) * 100)); const minMet = count >= min; const barColor = activity.status === 'CANCELLED' ? '#dc2626' : minMet ? '#16a34a' : '#f59e0b'; return <View key={activity._id} style={styles.progressItem}><View style={styles.progressHeader}><Text style={[styles.activityName, { color: colors.text }]} numberOfLines={1}>{activity.title}</Text><Text style={[styles.progressCount, { color: colors.textVariant }]}>{count}/{activity.capacity.maxParticipants}</Text></View><View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}><View style={[styles.fill, { width: `${percent}%`, backgroundColor: barColor }]} />{min > 0 ? <View style={[styles.minimumMark, { left: `${minPercent}%`, backgroundColor: colors.text }]} /> : null}</View><Text style={[styles.progressNote, { color: minMet ? colors.tertiary : colors.warning }]}>{minMet ? `Mínimo cubierto (${min})` : `Mínimo pendiente (${min})`}</Text></View>; }) : <Text style={[styles.empty, { color: colors.textSecondary }]}>Todavía no has publicado actividades.</Text>}
    </AppCard>
    <View style={styles.analyticsRow}>
      <AppCard style={[styles.card, styles.analyticsCard]}><Text style={[styles.section, { color: colors.text }]}>Ingresos estimados</Text><Text style={[styles.revenue, { color: colors.tertiary }]}>{currency(revenue)}</Text><Text style={[styles.progressNote, { color: colors.textSecondary }]}>Inscritos × precio por actividad</Text></AppCard>
      <AppCard style={[styles.card, styles.analyticsCard]}><Text style={[styles.section, { color: colors.text }]}>Temáticas</Text>{themes.length ? themes.map((theme) => <View key={theme.key} style={styles.themeRow}><View style={styles.themeHeader}><Text style={[styles.themeName, { color: colors.text }]}>{subcategoryLabel(theme.key)}</Text><Text style={[styles.progressNote, { color: colors.textSecondary }]}>{theme.count} · {theme.participants} inscritos</Text></View><View style={[styles.themeTrack, { backgroundColor: colors.surfaceAlt }]}><View style={[styles.themeFill, { width: `${theme.percent}%`, backgroundColor: colors.secondary }]} /></View></View>) : <Text style={[styles.empty, { color: colors.textSecondary }]}>Sin temáticas publicadas.</Text>}</AppCard>
    </View>
    <Text style={[styles.section, { color: colors.text }]}>Calendario y agenda</Text>
    <ActivitiesCalendar activities={activities} userId={undefined} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
    <AppCard style={styles.card}><View style={styles.listHeading}><Text style={[styles.section, { color: colors.text }]}>{selectedDate ? 'Actividades del día' : 'Actividades publicadas'}</Text>{selectedDate ? <Pressable onPress={() => setSelectedDate(null)}><Text style={{ color: colors.primarySoft, fontWeight: '700' }}>Ver todas</Text></Pressable> : null}</View>
      {visibleActivities.length ? visibleActivities.map((activity) => <Pressable key={activity._id} onPress={() => openActivity(activity._id)} style={[styles.agendaItem, { borderTopColor: colors.border }]}><View style={styles.agendaMain}><Text style={[styles.activityName, { color: colors.text }]}>{activity.title}</Text><Text style={[styles.progressNote, { color: colors.textSecondary }]}>{new Date(activity.schedule.startTime).toLocaleString()} · {activity.participants.length}/{activity.capacity.maxParticipants} inscritos</Text></View><AppBadge label={activity.status} variant={activity.status === 'CANCELLED' ? 'danger' : activity.status === 'OPEN' ? 'mint' : 'default'} /></Pressable>) : <Text style={[styles.empty, { color: colors.textSecondary }]}>No hay actividades para este día.</Text>}
    </AppCard>
  </View>;
}

const styles = StyleSheet.create({ container: { gap: 16 }, heading: { gap: 4 }, title: { fontSize: 24, lineHeight: 30, fontWeight: '800' }, subtitle: { fontSize: 14, lineHeight: 20 }, kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, kpi: { flexGrow: 1, flexBasis: '30%', minWidth: 105, padding: 12, gap: 6 }, kpiLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.4 }, kpiValue: { fontSize: 25, fontWeight: '800' }, card: { gap: 13 }, section: { fontSize: 17, fontWeight: '800' }, progressItem: { gap: 6 }, progressHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, activityName: { flex: 1, fontSize: 14, fontWeight: '700' }, progressCount: { fontSize: 13, fontWeight: '700' }, track: { height: 10, borderRadius: radii.pill, overflow: 'visible', position: 'relative' }, fill: { height: '100%', borderRadius: radii.pill }, minimumMark: { position: 'absolute', top: -3, width: 2, height: 16 }, progressNote: { fontSize: 11 }, analyticsRow: { gap: 12 }, analyticsCard: { flex: 1 }, revenue: { fontSize: 26, fontWeight: '800' }, themeRow: { gap: 5 }, themeHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 }, themeName: { flex: 1, fontSize: 12, fontWeight: '700' }, themeTrack: { height: 6, borderRadius: radii.pill }, themeFill: { height: 6, borderRadius: radii.pill }, empty: { fontSize: 13, paddingVertical: 5 }, listHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, agendaItem: { borderTopWidth: 1, paddingTop: 11, flexDirection: 'row', alignItems: 'center', gap: 9 }, agendaMain: { flex: 1, gap: 4 } });
