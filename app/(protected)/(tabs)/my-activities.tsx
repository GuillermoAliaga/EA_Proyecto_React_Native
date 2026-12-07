import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ActivitiesCalendar } from '../../../src/components/domain/ActivitiesCalendar';
import { ActivityCard } from '../../../src/components/domain/ActivityCard';
import { Header } from '../../../src/components/layout/Header';
import { ScreenWrapper } from '../../../src/components/layout/ScreenWrapper';
import { AppButton } from '../../../src/components/ui/AppButton';
import { AppCard } from '../../../src/components/ui/AppCard';
import { ErrorView, LoadingView } from '../../../src/components/ui/StateViews';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { useToast } from '../../../src/context/ToastContext';
import type { Activity } from '../../../src/models';
import {
  getActivities,
  getJoinedActivities,
  joinActivity,
  leaveActivity,
} from '../../../src/services/activity.service';

type RelationFilter = 'ALL' | 'JOINED' | 'CREATED';

function toDateKey(isoDate: string): string | null {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCreatorId(activity: Activity): string {
  return typeof activity.creatorId === 'string'
    ? activity.creatorId
    : activity.creatorId?._id ?? '';
}

export default function MyActivitiesScreen() {
  const { user, accountRole } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [relationFilter, setRelationFilter] = useState<RelationFilter>('ALL');

  useEffect(() => {
    if (!user?._id) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const allRequest = getActivities({ page: 1, limit: 100 }, controller.signal);
    const joinedRequest =
      accountRole === 'ADMIN'
        ? Promise.resolve<Activity[]>([])
        : user.role === 'USER'
          ? getJoinedActivities(user.role, controller.signal)
          : Promise.resolve<Activity[]>([]);

    void Promise.all([allRequest, joinedRequest])
      .then(([allResponse, joinedList]) => {
        const mergedMap = new Map<string, Activity>();

        for (const item of allResponse.data) {
          if (item.deleted) continue;
          const isCreated = getCreatorId(item) === user._id;
          const isJoined = item.participants.some((p) => p.userId === user._id);
          if (isCreated || isJoined) {
            mergedMap.set(item._id, item);
          }
        }

        for (const item of joinedList) {
          if (!item.deleted) {
            mergedMap.set(item._id, item);
          }
        }

        const sorted = Array.from(mergedMap.values()).sort(
          (a, b) =>
            new Date(a.schedule.startTime).getTime() - new Date(b.schedule.startTime).getTime(),
        );
        setActivities(sorted);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setActivities([]);
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron cargar tus actividades.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey, user?._id, user?.role, accountRole]);

  const byRelation = useMemo(() => {
    if (!user?._id || relationFilter === 'ALL') return activities;
    if (relationFilter === 'CREATED') {
      return activities.filter((item) => getCreatorId(item) === user._id);
    }
    return activities.filter((item) =>
      item.participants.some((participant) => participant.userId === user._id),
    );
  }, [activities, relationFilter, user?._id]);

  const displayedActivities = useMemo(() => {
    if (!selectedDate) return byRelation;
    return byRelation.filter((item) => toDateKey(item.schedule.startTime) === selectedDate);
  }, [byRelation, selectedDate]);

  const toggleParticipation = useCallback(
    async (activity: Activity) => {
      if (!user || busyId) return;
      const enrolled = activity.participants.some((p) => p.userId === user._id);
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

  if (loading && activities.length === 0 && !error) {
    return (
      <ScreenWrapper>
        <LoadingView title="Cargando tus actividades..." />
      </ScreenWrapper>
    );
  }

  if (error) {
    return (
      <ScreenWrapper>
        <ErrorView
          title="No se pudieron cargar tus actividades"
          description={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper
      scroll
      refreshing={loading}
      onRefresh={() => setReloadKey((key) => key + 1)}
      refreshTintColor={colors.primary}
    >
      <Header
        title="Mis actividades"
        subtitle="Organiza tus actividades creadas e inscripciones en el calendario"
      />

      {activities.length === 0 ? (
        <AppCard style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Aún no tienes actividades asociadas
          </Text>
          <Text style={[styles.emptyDescription, { color: colors.textSecondary }]}>
            Cuando crees una actividad o te inscribas en alguna, aparecerá aquí y en tu calendario.
          </Text>
          <AppButton
            title="Explorar actividades disponibles"
            onPress={() => router.push('/activities')}
          />
        </AppCard>
      ) : (
        <>
          <View style={styles.filterRow}>
            {(
              [
                { key: 'ALL', label: `Todas (${activities.length})` },
                {
                  key: 'JOINED',
                  label: `Inscritas (${
                    activities.filter((a) =>
                      a.participants.some((p) => p.userId === user?._id),
                    ).length
                  })`,
                },
                {
                  key: 'CREATED',
                  label: `Creadas (${
                    activities.filter((a) => getCreatorId(a) === user?._id).length
                  })`,
                },
              ] as const
            ).map((option) => {
              const active = relationFilter === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setRelationFilter(option.key)}
                  style={[
                    styles.filterChip,
                    {
                      borderColor: active ? colors.primary : colors.borderStrong,
                      backgroundColor: active ? colors.primary : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? colors.onPrimary : colors.textVariant },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ActivitiesCalendar
            activities={byRelation}
            userId={user?._id}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />

          <View style={styles.listHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {selectedDate
                ? `Actividades del ${selectedDate.split('-').reverse().join('/')}`
                : 'Listado de mis actividades'}
            </Text>
            {selectedDate ? (
              <Pressable onPress={() => setSelectedDate(null)}>
                <Text style={[styles.resetLink, { color: colors.primarySoft }]}>Mostrar todas</Text>
              </Pressable>
            ) : null}
          </View>

          {displayedActivities.length ? (
            displayedActivities.map((activity) => (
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
            <AppCard style={styles.emptyCard}>
              <Text style={[styles.emptyDescription, { color: colors.textSecondary }]}>
                No hay actividades para el filtro o fecha seleccionados.
              </Text>
              {selectedDate ? (
                <AppButton
                  title="Ver todas mis actividades"
                  variant="secondary"
                  onPress={() => setSelectedDate(null)}
                />
              ) : null}
            </AppCard>
          )}
        </>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  emptyCard: { gap: 12, alignItems: 'center', paddingVertical: 20 },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyDescription: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  resetLink: { fontSize: 13, fontWeight: '600' },
});