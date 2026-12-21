import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppBadge } from '../../../src/components/ui/AppBadge';
import { AppCard } from '../../../src/components/ui/AppCard';
import { ErrorView, LoadingView } from '../../../src/components/ui/StateViews';
import { ScreenWrapper } from '../../../src/components/layout/ScreenWrapper';
import { useTheme } from '../../../src/context/ThemeContext';
import { getActivity } from '../../../src/services/activity.service';
import type { Activity } from '../../../src/models/activity.model';

export default function ActivityDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { colors } = useTheme();
  const [activity, setActivity] = useState<Activity | null>(null); const [error, setError] = useState<string | null>(null);
  useEffect(() => { const controller = new AbortController(); void getActivity(id, controller.signal).then(setActivity).catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo cargar la actividad.'); }); return () => controller.abort(); }, [id]);
  if (error) return <ErrorView title="No se pudo cargar la actividad" description={error} onRetry={() => { setError(null); void getActivity(id).then(setActivity).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error de carga')); }} />;
  if (!activity) return <LoadingView title="Cargando actividad..." />;
  return <ScreenWrapper scroll><AppCard accentColor={colors.primary} style={styles.card}>
    <View style={styles.badges}>{activity.category ? <AppBadge label={String(activity.category)} variant="sport" /> : null}{activity.status ? <AppBadge label={String(activity.status)} /> : null}</View>
    <Text style={[styles.title, { color: colors.text }]}>{activity.title}</Text>
    {activity.description ? <Text style={[styles.body, { color: colors.textVariant }]}>{activity.description}</Text> : null}
    {activity.location?.addressName ? <Text style={[styles.info, { color: colors.textSecondary }]}>{activity.location.addressName}</Text> : null}
  </AppCard></ScreenWrapper>;
}
const styles = StyleSheet.create({ card: { gap: 14 }, badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, title: { fontSize: 24, fontWeight: '800' }, body: { fontSize: 15, lineHeight: 22 }, info: { fontSize: 13 } });
