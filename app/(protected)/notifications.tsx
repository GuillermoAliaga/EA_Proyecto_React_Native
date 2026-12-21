import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBadge } from '../../src/components/ui/AppBadge';
import { AppButton } from '../../src/components/ui/AppButton';
import { AppCard } from '../../src/components/ui/AppCard';
import { ErrorView, LoadingView } from '../../src/components/ui/StateViews';
import { ScreenWrapper } from '../../src/components/layout/ScreenWrapper';
import { useNotifications } from '../../src/context/NotificationContext';
import { useTheme } from '../../src/context/ThemeContext';
import { useToast } from '../../src/context/ToastContext';

const meta: Record<string, { icon: string; label: string; variant: 'warning' | 'danger' | 'leisure' | 'mint' | 'sport' }> = {
  ACTIVITY_REPORTED: { icon: '⚠️', label: 'Denuncia', variant: 'warning' }, ACTIVITY_AUTO_HIDDEN: { icon: '🚫', label: 'Ocultada', variant: 'danger' },
  ACTIVITY_INVITE: { icon: '✉️', label: 'Invitación', variant: 'leisure' }, FRIEND_JOINED_ACTIVITY: { icon: '👥', label: 'Amigos', variant: 'mint' },
  ACTIVITY_RECOMMENDED: { icon: '✨', label: 'Recomendación', variant: 'sport' }, FRIEND_REQUEST: { icon: '🤝', label: 'Solicitud de amistad', variant: 'mint' },
  ACTIVITY_NEW_PARTICIPANT: { icon: '🎉', label: 'Nuevo participante', variant: 'mint' }, STORE_HOST_REQUEST: { icon: '🏪', label: 'Solicitud de tienda', variant: 'warning' },
  STORE_HOST_APPROVED: { icon: '✅', label: 'Tienda aprobada', variant: 'mint' }, STORE_HOST_REJECTED: { icon: '❌', label: 'Solicitud rechazada', variant: 'danger' },
};
function relativeTime(value: string) {
  const date = new Date(value).getTime(); if (!Number.isFinite(date)) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - date) / 1000));
  if (seconds < 60) return 'Ahora'; if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `Hace ${Math.floor(seconds / 3600)} h`; return `Hace ${Math.floor(seconds / 86400)} d`;
}
export default function NotificationsScreen() {
  const { colors } = useTheme(); const { notifications, unreadCount, loading, refresh, markRead, markAll } = useNotifications();
  const { showToast } = useToast(); const router = useRouter(); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { const controller = new AbortController(); void refresh(controller.signal).catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar las notificaciones.'); }); return () => controller.abort(); }, [refresh]));
  const openNotification = async (id: string) => {
    const item = notifications.find((n) => n._id === id); if (!item) return;
    try { setBusy(id); const updated = item.isRead ? item : await markRead(id); const activity = updated.relatedActivityId ?? item.relatedActivityId; const activityId = typeof activity === 'string' ? activity : activity?._id;
      if (activityId) router.push(`/(protected)/activities/${encodeURIComponent(activityId)}` as never);
      else if (item.type === 'FRIEND_REQUEST') router.push('/chat'); else if (item.type === 'STORE_HOST_APPROVED' || item.type === 'STORE_HOST_REJECTED') router.push('/');
    } catch (e) { showToast(e instanceof Error ? e.message : 'No se pudo marcar como leída.'); } finally { setBusy(null); }
  };
  const markEverything = async () => { try { setBusy('all'); await markAll(); showToast('Todas las notificaciones están leídas.'); } catch (e) { showToast(e instanceof Error ? e.message : 'No se pudieron marcar como leídas.'); } finally { setBusy(null); } };
  if (loading && notifications.length === 0) return <LoadingView title="Cargando notificaciones..." />;
  if (error && notifications.length === 0) return <ErrorView title="No se pudieron cargar" description={error} onRetry={() => { setError(null); void refresh().catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error de carga')); }} />;
  return <ScreenWrapper scroll>
    <View style={styles.heading}><View><Text style={[styles.title, { color: colors.text }]}>Notificaciones</Text><Text style={[styles.subtitle, { color: colors.textSecondary }]}>{unreadCount} sin leer</Text></View>
      <AppButton title="Marcar todas" size="sm" variant="secondary" disabled={unreadCount === 0 || busy !== null} loading={busy === 'all'} onPress={() => void markEverything()} />
    </View>
    {notifications.length === 0 ? <AppCard style={styles.empty}><Ionicons name="notifications-off-outline" size={30} color={colors.textSecondary} /><Text style={[styles.emptyText, { color: colors.textSecondary }]}>No tienes notificaciones.</Text></AppCard> : notifications.map((item) => { const info = meta[item.type] ?? meta.ACTIVITY_RECOMMENDED; return <Pressable key={item._id} accessibilityRole="button" onPress={() => void openNotification(item._id)} disabled={busy !== null}>
      <AppCard style={[styles.card, !item.isRead && { borderColor: colors.primaryBorder }]}><View style={styles.row}><View style={[styles.icon, { backgroundColor: colors[info.variant === 'sport' ? 'primaryLight' : info.variant === 'leisure' ? 'secondaryLight' : info.variant === 'mint' ? 'tertiaryLight' : info.variant === 'danger' ? 'dangerLight' : 'warningLight'] }]}><Text style={styles.emoji}>{info.icon}</Text></View>
        <View style={styles.body}><View style={styles.top}><AppBadge label={info.label} variant={info.variant} dot={!item.isRead} /><Text style={[styles.time, { color: colors.textSecondary }]}>{relativeTime(item.createdAt)}</Text></View>
          {item.title ? <Text style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text> : null}<Text style={[styles.message, { color: colors.textVariant }]}>{item.message}</Text>
        </View>{busy === item._id ? <Ionicons name="ellipsis-horizontal" size={18} color={colors.primary} /> : null}</View></AppCard>
    </Pressable>; })}
  </ScreenWrapper>;
}
const styles = StyleSheet.create({ heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontSize: 24, fontWeight: '800' }, subtitle: { marginTop: 3, fontSize: 13 }, card: { padding: 14 }, row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, emoji: { fontSize: 19 }, body: { flex: 1, gap: 7 }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 }, time: { fontSize: 11 }, itemTitle: { fontSize: 15, fontWeight: '700' }, message: { fontSize: 14, lineHeight: 20 }, empty: { alignItems: 'center', gap: 10, paddingVertical: 28 }, emptyText: { fontSize: 14 } });
