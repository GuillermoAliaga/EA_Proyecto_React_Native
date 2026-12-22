import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBadge } from '../../../src/components/ui/AppBadge';
import { AppButton } from '../../../src/components/ui/AppButton';
import { AppCard } from '../../../src/components/ui/AppCard';
import { ErrorView, LoadingView } from '../../../src/components/ui/StateViews';
import { ScreenWrapper } from '../../../src/components/layout/ScreenWrapper';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { useToast } from '../../../src/context/ToastContext';
import type { Activity } from '../../../src/models/activity.model';
import { getActivity, joinActivity, leaveActivity } from '../../../src/services/activity.service';
import { categoryLabel, subcategoryLabel } from '../../../src/utils/category-labels';

function isParticipant(value: unknown, userId: string): boolean {
  if (typeof value === 'string') return value === userId;
  return typeof value === 'object' && value !== null && 'userId' in value && value.userId === userId;
}
function dateLabel(value: string | undefined) {
  if (!value) return 'Por confirmar'; const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Por confirmar' : date.toLocaleString();
}
export default function ActivityDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const { user } = useAuth(); const { colors } = useTheme(); const { showToast } = useToast();
  const [activity, setActivity] = useState<Activity | null>(null); const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => { setError(null); try { setActivity(await getActivity(id, signal)); } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : 'No se pudo cargar la actividad.'); } finally { if (!signal?.aborted) setLoading(false); } }, [id]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  if (loading) return <LoadingView title="Cargando actividad..." />;
  if (error || !activity) return <ScreenWrapper><ErrorView title="No se pudo cargar la actividad" description={error ?? 'La actividad no está disponible.'} onRetry={() => { setLoading(true); void load(); }} /><AppButton title="Volver al listado de actividades" variant="secondary" onPress={() => router.replace('/activities')} /></ScreenWrapper>;
  const participants = Array.isArray(activity.participants) ? activity.participants : [];
  const creatorId = typeof activity.creatorId === 'string' ? activity.creatorId : activity.creatorId?._id;
  const isStoreHost = user?.role === 'STORE_HOST';
  const isMine = Boolean(user?._id && creatorId === user._id);
  const enrolled = Boolean(user && participants.some((person) => isParticipant(person, user._id)));
  const full = participants.length >= activity.capacity.maxParticipants || activity.status === 'FULL';
  const canJoin = Boolean(user) && !isStoreHost && !isMine && !enrolled && !full && activity.status === 'OPEN';
  const canLeave = Boolean(user) && enrolled && activity.status !== 'COMPLETED' && activity.status !== 'CANCELLED';
  const toggle = async (leaving: boolean) => { if (busy) return; try { setBusy(true); if (leaving) await leaveActivity(id, user?.role ?? 'USER'); else await joinActivity(id); showToast(leaving ? 'Te has desapuntado de la actividad.' : 'Te has inscrito en la actividad.'); setLoading(true); await load(); } catch (e) { showToast(e instanceof Error ? e.message : 'No se pudo actualizar la inscripción.'); } finally { setBusy(false); } };
  return <ScreenWrapper scroll><AppCard accentColor={colors.primary} style={styles.card}>
    <View style={styles.top}><View style={styles.badges}><AppBadge label={categoryLabel(activity.category)} variant={activity.category.toUpperCase() === 'LEISURE' ? 'leisure' : 'sport'} /><AppBadge label={subcategoryLabel(activity.subcategory)} /></View><AppBadge label={activity.pricing.price > 0 ? `${activity.pricing.price} €` : 'Gratis'} variant="mint" /></View>
    <AppBadge label={activity.status} dot={activity.status === 'OPEN'} variant={activity.status === 'CANCELLED' ? 'danger' : activity.status === 'OPEN' ? 'mint' : 'default'} />
    <Text style={[styles.title, { color: colors.text }]}>{activity.title}</Text><Text style={[styles.description, { color: colors.textVariant }]}>{activity.description || 'Sin descripción.'}</Text>
    <View style={[styles.info, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}><Text style={[styles.label, { color: colors.textSecondary }]}>{activity.location.isStoreLocation ? 'TIENDA' : 'UBICACIÓN'}</Text><Text style={[styles.value, { color: colors.text }]}>{activity.location.addressName || 'Sin dirección'}</Text></View>
    <View style={styles.dates}><View style={styles.date}><Ionicons name="calendar-outline" size={18} color={colors.primary} /><View><Text style={[styles.label, { color: colors.textSecondary }]}>INICIO</Text><Text style={[styles.dateValue, { color: colors.text }]}>{dateLabel(activity.schedule?.startTime)}</Text></View></View><View style={styles.date}><Ionicons name="time-outline" size={18} color={colors.primary} /><View><Text style={[styles.label, { color: colors.textSecondary }]}>FIN</Text><Text style={[styles.dateValue, { color: colors.text }]}>{dateLabel(activity.schedule?.endTime)}</Text></View></View></View>
    <View style={[styles.capacity, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}><Text style={[styles.capacityText, { color: colors.text }]}>{participants.length} / {activity.capacity.maxParticipants} (mín. {activity.capacity.minParticipants})</Text><Text style={[styles.label, { color: colors.textSecondary }]}>PLAZAS</Text></View>
    {enrolled ? <AppBadge label="Inscrito" variant="mint" dot /> : null}
    {canJoin ? <AppButton title="Inscribirme" onPress={() => void toggle(false)} loading={busy} disabled={busy} /> : null}
    {canLeave ? <AppButton title="Desapuntarme" variant="danger" onPress={() => void toggle(true)} loading={busy} disabled={busy} /> : null}
  </AppCard></ScreenWrapper>;
}
const styles = StyleSheet.create({ card: { gap: 14 }, top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }, badges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, title: { fontSize: 25, fontWeight: '800' }, description: { fontSize: 15, lineHeight: 23 }, info: { padding: 13, borderRadius: 12, borderWidth: 1, gap: 6 }, label: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 }, value: { fontSize: 14 }, dates: { gap: 12 }, date: { flexDirection: 'row', gap: 10, alignItems: 'center' }, dateValue: { fontSize: 14, marginTop: 3 }, capacity: { padding: 13, borderRadius: 12, borderWidth: 1, gap: 5 }, capacityText: { fontSize: 16, fontWeight: '800' } });
