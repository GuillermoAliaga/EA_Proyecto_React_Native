import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ActivitiesMap } from '../../../src/components/domain/ActivitiesMap';
import { ActivityCard } from '../../../src/components/domain/ActivityCard';
import { StoreHostDashboard } from '../../../src/components/domain/StoreHostDashboard';
import { ScreenWrapper } from '../../../src/components/layout/ScreenWrapper';
import { AppBadge } from '../../../src/components/ui/AppBadge';
import { AppButton } from '../../../src/components/ui/AppButton';
import { AppCard } from '../../../src/components/ui/AppCard';
import { ErrorView, LoadingView } from '../../../src/components/ui/StateViews';
import { radii } from '../../../src/config/theme';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import type { ThemeMode } from '../../../src/context/ThemeContext';
import { useToast } from '../../../src/context/ToastContext';
import type { Activity } from '../../../src/models';
import { categoryLabel } from '../../../src/utils/category-labels';
import {
  getActivities,
  getJoinedActivities,
  joinActivity,
  leaveActivity,
} from '../../../src/services/activity.service';

const HOME_LIMIT = 30;
type MapCategory = 'ALL' | 'SPORT' | 'LEISURE';

function activityListFromResponse(response: unknown): Activity[] {
  if (typeof response !== 'object' || response === null) return [];
  const record = response as Record<string, unknown>;
  for (const key of ['items', 'docs', 'data']) {
    if (Array.isArray(record[key])) return record[key] as Activity[];
  }
  return [];
}

function activityCreatorId(activity: Activity): string {
  return typeof activity.creatorId === 'string' ? activity.creatorId : activity.creatorId?._id ?? '';
}

function isUpcoming(activity: Activity, now: number): boolean {
  const start = new Date(activity.schedule.startTime).getTime();
  return (
    Number.isFinite(start) &&
    start > now &&
    !activity.deleted &&
    activity.status !== 'CANCELLED' &&
    activity.status !== 'COMPLETED'
  );
}

export default function HomeScreen() {
  const { user, accountRole } = useAuth();
  const { colors, mode, setMode, isLoaded: themeLoaded } = useTheme();
  const { showToast } = useToast();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [joinedActivities, setJoinedActivities] = useState<Activity[]>([]);
  const [mapCategory, setMapCategory] = useState<MapCategory>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [themeSaving, setThemeSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const activitiesRequest = getActivities(
      { page: 1, limit: user?.role === 'STORE_HOST' ? 50 : HOME_LIMIT },
      controller.signal,
    );
    const joinedRequest =
      accountRole === 'ADMIN'
        ? Promise.resolve<Activity[] | null>(null)
        : user?.role === 'USER'
          ? getJoinedActivities(user.role, controller.signal)
          : Promise.resolve<Activity[] | null>([]);
    void Promise.all([activitiesRequest, joinedRequest])
      .then(([response, joined]) => {
        const loadedActivities = activityListFromResponse(response);
        setActivities(loadedActivities);
        setJoinedActivities(
          joined ??
            loadedActivities.filter((activity) =>
              activity.participants.some((participant) => participant.userId === user?._id),
            ),
        );
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setActivities([]);
        setJoinedActivities([]);
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron cargar las actividades próximas.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey, user?._id, user?.role, accountRole]);

  const upcoming = useMemo(
    () =>
      activities
        .filter((activity) => isUpcoming(activity, Date.now()))
        .sort(
          (left, right) =>
            new Date(left.schedule.startTime).getTime() -
            new Date(right.schedule.startTime).getTime(),
        )
        .slice(0, 10),
    [activities],
  );
  const openActivities = activities.filter((activity) => activity.status === 'OPEN');
  const storeHostedCount = activities.filter((activity) => activity.location.isStoreLocation).length;
  const mapActivities =
    mapCategory === 'ALL'
      ? activities
      : activities.filter((activity) => activity.category.toUpperCase() === mapCategory);
  const upcomingOpen = upcoming.filter((activity) => activity.status === 'OPEN');
  const featuredActivities = (upcomingOpen.length ? upcomingOpen : upcoming).slice(0, 4);
  const isStoreHost = user?.role === 'STORE_HOST';
  const myHostedActivities = useMemo(
    () => isStoreHost ? activities.filter((activity) => activityCreatorId(activity) === user?._id) : [],
    [activities, isStoreHost, user?._id],
  );

  const toggleParticipation = useCallback(
    async (activity: Activity) => {
      if (!user || busyId) return;
      const enrolled = activity.participants.some(
        (participant) => participant.userId === user._id,
      );
      setBusyId(activity._id);
      try {
        if (enrolled) {
          if (user.role !== 'USER') return;
          await leaveActivity(activity._id, user.role);
          showToast('Te has desapuntado de la actividad.');
        } else {
          await joinActivity(activity._id);
          showToast('Te has inscrito en la actividad.');
        }
        setReloadKey((key) => key + 1);
      } catch (requestError) {
        showToast(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo actualizar la inscripción.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, showToast, user],
  );

  const changeTheme = async (nextMode: ThemeMode) => {
    if (themeSaving || !themeLoaded || nextMode === mode) return;
    setThemeSaving(true);
    try {
      await setMode(nextMode);
      showToast('Preferencia de apariencia guardada.');
    } catch {
      showToast('No se pudo guardar la preferencia de apariencia.');
    } finally {
      setThemeSaving(false);
    }
  };

  if (loading && activities.length === 0 && !error) {
    return (
      <ScreenWrapper>
        <LoadingView title="Cargando actividades próximas..." />
      </ScreenWrapper>
    );
  }
  if (error) {
    return (
      <ScreenWrapper>
        <ErrorView
          title="No se pudo cargar el inicio"
          description={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </ScreenWrapper>
    );
  }

  if (isStoreHost) {
    return <ScreenWrapper scroll refreshing={loading} onRefresh={() => setReloadKey((key) => key + 1)} refreshTintColor={colors.primary}>
      <StoreHostDashboard activities={myHostedActivities} />
    </ScreenWrapper>;
  }

  return (
    <ScreenWrapper
      scroll
      refreshing={loading}
      onRefresh={() => setReloadKey((key) => key + 1)}
      refreshTintColor={colors.primary}
    >
      {/* Hero / Bienvenida (Kinetic Pulse) */}
      <AppCard style={[styles.heroCard, { borderColor: colors.borderStrong }]}>
        <AppBadge label="Comunidad · Deporte y Ocio Presencial" variant="mint" dot />
        <Text style={[styles.heroTitle, { color: colors.text }]}>
          Hola, {user?.name ?? 'deportista'}
        </Text>
        <Text style={[styles.heroDesc, { color: colors.textSecondary }]}>
          Encuentra quedadas de deporte, torneos de cartas y eventos cerca de ti, al aire libre o en tiendas colaboradoras.
        </Text>

        <View style={styles.heroActions}>
          <AppButton
            title="Explorar"
            size="sm"
            onPress={() => router.push('/activities')}
          />
          <AppButton
            title="Mis actividades"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/my-activities')}
          />
          {user?.role === 'ADMIN' || user?.role === 'STORE_HOST' ? (
            <AppButton
              title="+ Publicar"
              variant="leisure"
              size="sm"
              onPress={() => router.push('/activities/new')}
            />
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>ABIERTAS</Text>
            <Text style={[styles.statValue, { color: colors.tertiary }]}>
              {openActivities.length}
            </Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
              {user?.role === 'ADMIN' ? 'PUBLICADAS' : 'INSCRITO'}
            </Text>
            <Text style={[styles.statValue, { color: colors.primarySoft }]}>
              {user?.role === 'ADMIN' ? activities.length : joinedActivities.length}
            </Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>TIENDAS</Text>
            <Text style={[styles.statValue, { color: colors.secondarySoft }]}>
              {storeHostedCount}
            </Text>
          </View>
        </View>
      </AppCard>

      {/* Mapa interactivo de actividades */}
      <View style={styles.sectionHeading}>
        <View style={styles.mapHeading}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Mapa de quedadas y eventos
          </Text>
          <Text style={[styles.mapHint, { color: colors.textSecondary }]}>
            Toca un marcador para ver los detalles e inscribirte.
          </Text>
        </View>
        <AppButton
          title="Ver todas"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/activities')}
        />
      </View>

      {/* Filtro segmentado estilo Kinetic Pulse (Todas / Deporte / Ocio) */}
      <View
        style={[
          styles.segmented,
          { backgroundColor: colors.surfaceSolid, borderColor: colors.borderStrong },
        ]}
      >
        {(
          [
            { key: 'ALL', label: `Todas (${activities.length})` },
            { key: 'SPORT', label: categoryLabel('SPORT') },
            { key: 'LEISURE', label: categoryLabel('LEISURE') },
          ] as const
        ).map((option) => {
          const active = mapCategory === option.key;
          const activeBg =
            option.key === 'SPORT'
              ? colors.primary
              : option.key === 'LEISURE'
                ? colors.secondary
                : colors.surfaceHighest;
          const activeColor =
            option.key === 'SPORT'
              ? colors.onPrimary
              : option.key === 'LEISURE'
                ? colors.onSecondary
                : colors.text;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setMapCategory(option.key)}
              style={[
                styles.segmentOption,
                active && {
                  backgroundColor: activeBg,
                  borderColor: option.key === 'ALL' ? colors.borderStrong : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentLabel,
                  { color: active ? activeColor : colors.textSecondary },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ActivitiesMap
        activities={mapActivities}
        userId={user?._id}
        role={user?.role ?? 'USER'}
        busyId={busyId}
        onToggleParticipation={(activity) => void toggleParticipation(activity)}
      />

      {/* Próximas actividades */}
      <View style={styles.sectionHeading}>
        <View style={styles.mapHeading}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Próximas actividades</Text>
          <Text style={[styles.mapHint, { color: colors.textSecondary }]}>
            Quedadas activas y eventos destacados en tu comunidad.
          </Text>
        </View>
      </View>
      {featuredActivities.length ? (
        featuredActivities.map((activity) => (
          <ActivityCard
            key={activity._id}
            activity={activity}
            role={user?.role ?? 'USER'}
            userId={user?._id}
            busy={busyId === activity._id}
            onJoin={() => void toggleParticipation(activity)}
            onLeave={() => void toggleParticipation(activity)}
            onEdit={() =>
              router.push({
                pathname: '/(protected)/activities/[id]/edit',
                params: { id: activity._id },
              })
            }
          />
        ))
      ) : (
        <AppCard>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No hay actividades próximas. Explora el listado para encontrar una.
          </Text>
        </AppCard>
      )}
      <AppButton
        title="Explorar actividades"
        variant="secondary"
        onPress={() => router.push('/activities')}
      />

      {/* Preferencia de apariencia */}
      <AppCard style={styles.themeCard}>
        <Text style={[styles.themeLabel, { color: colors.textVariant }]}>APARIENCIA</Text>
        <View
          style={[
            styles.segmented,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
          ]}
        >
          {(
            [
              { key: 'dark', label: 'Oscuro' },
              { key: 'light', label: 'Claro' },
              { key: 'system', label: 'Sistema' },
            ] as const
          ).map((option) => {
            const active = mode === option.key;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: themeSaving || !themeLoaded }}
                disabled={themeSaving || !themeLoaded}
                onPress={() => void changeTheme(option.key)}
                style={[
                  styles.segmentOption,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? colors.onPrimary : colors.textSecondary },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: radii.xl,
    gap: 12,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  heroDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  statCard: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 4,
  },
  statLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  statValue: { fontSize: 24, fontWeight: '700' },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3 },
  mapHeading: { flex: 1, gap: 2 },
  mapHint: { fontSize: 13 },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentLabel: { fontSize: 12, fontWeight: '700' },
  emptyText: { textAlign: 'center', fontSize: 14 },
  themeCard: { gap: 10 },
  themeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
});
