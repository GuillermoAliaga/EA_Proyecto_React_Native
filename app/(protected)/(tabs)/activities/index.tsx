import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Switch, Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityCard } from '../../../../src/components/domain/ActivityCard';
import { ActivitiesMap } from '../../../../src/components/domain/ActivitiesMap';
import { Header } from '../../../../src/components/layout/Header';
import { ScreenWrapper } from '../../../../src/components/layout/ScreenWrapper';
import { AppButton } from '../../../../src/components/ui/AppButton';
import { AppInput } from '../../../../src/components/ui/AppInput';
import { EmptyView, ErrorView, LoadingView } from '../../../../src/components/ui/StateViews';
import { useAuth } from '../../../../src/context/AuthContext';
import { useDebounce } from '../../../../src/hooks/useDebounce';
import type { Activity, ActivityStatus } from '../../../../src/models';
import {
  bulkDeleteActivities,
  bulkSoftDeleteActivities,
  deleteActivity,
  getActivities,
  joinActivity,
  leaveActivity,
  restoreActivity,
  softDeleteActivity,
  updateActivity,
} from '../../../../src/services/activity.service';
import { getCategories } from '../../../../src/services/category.service';
import type { CategoryOption } from '../../../../src/services/category.service';
import { useToast } from '../../../../src/context/ToastContext';
import { useTheme } from '../../../../src/context/ThemeContext';
import { radii } from '../../../../src/config/theme';
import { categoryLabel, subcategoryLabel } from '../../../../src/utils/category-labels';
import { getFriends } from '../../../../src/services/user.service';
import type { ChatUser } from '../../../../src/services/chat.service';
import { inviteFriend } from '../../../../src/services/activity.service';

const PAGE_SIZE = 10;
const ACTIVITY_STATUSES: ActivityStatus[] = ['OPEN', 'FULL', 'COMPLETED', 'CANCELLED'];
type ActivitiesView = 'list' | 'map';

type RouteParams = {
  search?: string | string[];
  page?: string | string[];
  category?: string | string[];
  subcategory?: string | string[];
  status?: string | string[];
  showDeleted?: string | string[];
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function pageNumber(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export default function ActivitiesScreen() {
  const params = useLocalSearchParams<RouteParams>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const role = user?.role ?? 'USER';
  const isAdmin = role === 'ADMIN';
  const canCreate = role === 'ADMIN' || role === 'STORE_HOST';

  const search = firstParam(params.search);
  const page = pageNumber(firstParam(params.page));
  const category = firstParam(params.category);
  const subcategory = firstParam(params.subcategory);
  const status = firstParam(params.status);
  const showDeleted = isAdmin && firstParam(params.showDeleted) === 'true';

  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebounce(searchText, 400);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [view, setView] = useState<ActivitiesView>('list');
  const [friends, setFriends] = useState<ChatUser[]>([]);
  const [inviteActivity, setInviteActivity] = useState<Activity | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [totalActivities, setTotalActivities] = useState(0);

  useEffect(() => setSearchText(search), [search]);

  useEffect(() => { const controller = new AbortController(); void getFriends(controller.signal).then(setFriends).catch(() => { if (!controller.signal.aborted) setFriends([]); }); return () => controller.abort(); }, []);

  const inviteSelectedFriend = async (friend: ChatUser) => {
    if (!inviteActivity) return;
    try { setBusyId(`invite:${inviteActivity._id}`); await inviteFriend(inviteActivity._id, friend._id); showToast(`Invitación enviada a ${friend.name}.`); setInviteActivity(null); }
    catch (e) { showToast(e instanceof Error ? e.message : 'No se pudo enviar la invitación.'); }
    finally { setBusyId(null); }
  };

  useEffect(() => {
    if (debouncedSearch === search) return;
    router.setParams({
      search: debouncedSearch || undefined,
      page: '1',
    });
  }, [debouncedSearch, search]);

  useEffect(() => {
    const controller = new AbortController();
    void getCategories(controller.signal).then((result) => {
      if (!controller.signal.aborted) setCategories(result);
    }).catch((requestError: unknown) => {
      if (controller.signal.aborted) return;
      setCategories([]);
      showToast(
        requestError instanceof Error
          ? `No se pudieron cargar las categorías: ${requestError.message}`
          : 'No se pudieron cargar las categorías.',
      );
    });
    return () => controller.abort();
  }, [showToast]);

  const query = useMemo(
    () => ({
      page: onlyMine ? 1 : page,
      limit: onlyMine ? 100 : PAGE_SIZE,
      search: search || undefined,
      category: category ? (onlyMine ? category.toUpperCase() : category) : undefined,
      subcategory: onlyMine ? undefined : subcategory || undefined,
      status: status || undefined,
      showDeleted: onlyMine ? false : isAdmin ? showDeleted : undefined,
    }),
    [page, search, category, subcategory, status, isAdmin, showDeleted, onlyMine],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getActivities(query, controller.signal)
      .then((result) => {
        setActivities(result.data);
        setTotalPages(result.totalPages);
        setTotalActivities(result.totalDocs);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setActivities([]);
        setTotalPages(0);
        setTotalActivities(0);
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudieron cargar las actividades.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, reloadKey]);

  useEffect(() => {
    setSelectedIds([]);
  }, [page, search, category, subcategory, status, showDeleted, onlyMine]);

  const updateFilters = useCallback(
    (next: { category?: string; status?: string; showDeleted?: boolean }) => {
      const nextCategory = next.category === undefined ? category : next.category;
      const nextStatus = next.status === undefined ? status : next.status;
      const nextShowDeleted = next.showDeleted === undefined ? showDeleted : next.showDeleted;
      router.setParams({
        category: nextCategory || undefined,
        subcategory: next.category === undefined ? subcategory || undefined : undefined,
        status: nextStatus || undefined,
        showDeleted: nextShowDeleted ? 'true' : undefined,
        page: '1',
      });
    },
    [category, subcategory, status, showDeleted],
  );

  const runMutation = async (id: string, operation: () => Promise<unknown>, message: string) => {
    setBusyId(id);
    try {
      await operation();
      showToast(message);
      setSelectedIds([]);
      setReloadKey((key) => key + 1);
    } catch (mutationError) {
      showToast(
        mutationError instanceof Error ? mutationError.message : 'No se pudo completar la acción.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const confirmAction = (title: string, message: string, action: () => void) => {
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', style: 'destructive', onPress: action },
    ]);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  };

  const runBulkAction = async (operation: (ids: string[]) => Promise<void>, message: string) => {
    const ids = [...selectedIds];
    setBusyId('bulk');
    try {
      await operation(ids);
      showToast(message);
      setSelectedIds([]);
      setReloadKey((key) => key + 1);
    } catch (mutationError) {
      showToast(
        mutationError instanceof Error ? mutationError.message : 'No se pudo completar la acción.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const selectedCategory = categories.find((item) => item.slug === category);
  const visibleActivities = useMemo(() => onlyMine
    ? activities.filter((activity) => {
      const creatorId = typeof activity.creatorId === 'string' ? activity.creatorId : activity.creatorId?._id;
      return creatorId === user?._id;
    })
    : activities, [activities, onlyMine, user?._id]);
  const setStatusQuickly = (activity: Activity, nextStatus: 'COMPLETED' | 'CANCELLED') => {
    const finalizing = nextStatus === 'COMPLETED';
    confirmAction(
      finalizing ? 'Finalizar actividad' : 'Cancelar actividad',
      finalizing ? `¿Marcar «${activity.title}» como finalizada?` : `¿Cancelar «${activity.title}»?`,
      () => void runMutation(activity._id, () => updateActivity(activity._id, { status: nextStatus }), finalizing ? 'Actividad finalizada.' : 'Actividad cancelada.'),
    );
  };
  const toggleParticipation = (activity: Activity) => {
    const enrolled = activity.participants.some(
      (participant) => participant.userId === user?._id,
    );
    if (enrolled) {
      void runMutation(
        activity._id,
        () => leaveActivity(activity._id, role),
        'Te has desapuntado de la actividad.',
      );
    } else {
      void runMutation(
        activity._id,
        () => joinActivity(activity._id),
        'Te has inscrito en la actividad.',
      );
    }
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      <Header title="Actividades" />
      {canCreate ? (
        <AppButton
          title="+ Nueva Actividad"
          onPress={() => router.push('/activities/new')}
        />
      ) : null}
      <AppInput
        label="Buscar"
        placeholder="Título, descripción o dirección"
        value={searchText}
        onChangeText={(value) => {
          setSearchText(value);
          setSelectedIds([]);
        }}
        returnKeyType="search"
      />
      <View style={[styles.viewToggle, styles.authorshipToggle, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceSolid }]}>
        {[{ mine: false, label: 'Todas' }, { mine: true, label: role === 'STORE_HOST' ? 'Mis actividades' : 'Organizadas por mí' }].map((option) => {
          const selected = onlyMine === option.mine;
          return <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { setOnlyMine(option.mine); router.setParams({ page: '1' }); setSelectedIds([]); }} style={[styles.authorshipOption, selected && { backgroundColor: colors.primary }]}><Text style={[styles.viewOptionText, { color: selected ? colors.onPrimary : colors.textSecondary }]}>{option.label}</Text></Pressable>;
        })}
      </View>
      <Text style={[styles.resultCount, { color: colors.textSecondary }]}>{onlyMine ? visibleActivities.length : totalActivities} actividades</Text>
      <View style={styles.filters}>
        <View style={[styles.pickerWrap, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}>
          <Picker
            accessibilityLabel="Filtrar por categoría"
            selectedValue={category}
            onValueChange={(value: string) =>
              updateFilters({ category: value, status, showDeleted })
            }
            dropdownIconColor={colors.textSecondary}
            style={[styles.picker, { color: colors.text }]}
          >
            <Picker.Item label="Todas las categorías" value="" />
            {categories.map((item) => (
              <Picker.Item key={item.slug} label={categoryLabel(item.slug, item.name)} value={item.slug} />
            ))}
          </Picker>
        </View>
        <View style={[styles.pickerWrap, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}>
          <Picker
            accessibilityLabel="Filtrar por estado"
            selectedValue={status}
            onValueChange={(value: string) =>
              updateFilters({ category, status: value, showDeleted })
            }
            dropdownIconColor={colors.textSecondary}
            style={[styles.picker, { color: colors.text }]}
          >
            <Picker.Item label="Todos los estados" value="" />
            {ACTIVITY_STATUSES.map((item) => (
              <Picker.Item key={item} label={item} value={item} />
            ))}
          </Picker>
        </View>
      </View>
      {selectedCategory?.subcategories.length ? (
        <View style={[styles.pickerWrap, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}>
          <Picker
            accessibilityLabel="Filtrar por subcategoría"
            selectedValue={firstParam(params.subcategory)}
            onValueChange={(value: string) =>
              router.setParams({
                subcategory: value || undefined,
                page: '1',
              })
            }
            dropdownIconColor={colors.textSecondary}
            style={[styles.picker, { color: colors.text }]}
          >
            <Picker.Item label="Todas las subcategorías" value="" />
            {selectedCategory.subcategories.map((item) => (
              <Picker.Item key={item.slug} label={subcategoryLabel(item.slug, item.name)} value={item.slug} />
            ))}
          </Picker>
        </View>
      ) : null}
      <View style={[styles.viewToggle, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceSolid }]}>
        {(['list', 'map'] as const).map((nextView) => {
          const selected = view === nextView;
          return (
            <Pressable
              key={nextView}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setView(nextView)}
              style={[
                styles.viewOption,
                selected && { backgroundColor: colors.primary },
              ]}
            >
              <Text style={[styles.viewOptionText, { color: selected ? colors.onPrimary : colors.textSecondary }]}>
                {nextView === 'list' ? 'Lista' : 'Mapa'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {view === 'map' ? (
        error && !loading ? (
          <ErrorView
            title="No se pudieron cargar las actividades"
            description={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : loading && activities.length === 0 ? (
          <LoadingView title="Cargando actividades..." />
        ) : (
          <ActivitiesMap
            activities={visibleActivities}
            userId={user?._id}
            role={role}
            busyId={busyId}
            onToggleParticipation={toggleParticipation}
          />
        )
      ) : null}
      {isAdmin ? (
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.textVariant }]}>Ver archivadas</Text>
          <Switch
            accessibilityLabel="Ver archivadas"
            value={showDeleted}
            onValueChange={(value) => updateFilters({ category, status, showDeleted: value })}
            trackColor={{ false: colors.surfaceHighest, true: colors.primary }}
          />
        </View>
      ) : null}
      {isAdmin && selectedIds.length ? (
        <View
          style={[
            styles.bulkActions,
            { backgroundColor: colors.primaryLight, borderColor: colors.primaryBorder },
          ]}
        >
          <Text style={[styles.selectedLabel, { color: colors.text }]}>
            {selectedIds.length} seleccionadas
          </Text>
          <AppButton
            title="Archivar selección"
            variant="secondary"
            size="sm"
            loading={busyId === 'bulk'}
            onPress={() =>
              confirmAction(
                'Archivar actividades',
                `¿Archivar ${selectedIds.length} actividades seleccionadas?`,
                () => void runBulkAction(bulkSoftDeleteActivities, 'Actividades archivadas.'),
              )
            }
          />
          <AppButton
            title="Eliminar selección"
            variant="danger"
            size="sm"
            loading={busyId === 'bulk'}
            onPress={() =>
              confirmAction(
                'Eliminar actividades',
                `¿Eliminar definitivamente ${selectedIds.length} actividades? Esta acción no se puede deshacer.`,
                () => void runBulkAction(bulkDeleteActivities, 'Actividades eliminadas.'),
              )
            }
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <ScreenWrapper>
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => setReloadKey((key) => key + 1)}
            tintColor={colors.primary}
          />
        }
        data={view === 'map' || error || (loading && activities.length === 0) ? [] : visibleActivities}
        keyExtractor={(item) => item._id}
        ListHeaderComponent={listHeader}
        renderItem={({ item }) => (
          <ActivityCard
            activity={item}
            role={role}
            userId={user?._id}
            selected={selectedIds.includes(item._id)}
            busy={busyId === item._id}
            onSelect={() => toggleSelected(item._id)}
            onJoin={() =>
              void runMutation(
                item._id,
                () => joinActivity(item._id),
                'Te has inscrito en la actividad.',
              )
            }
            onInvite={user && friends.length > 0 && item.status === 'OPEN' && item.participants.length < item.capacity.maxParticipants ? () => setInviteActivity(item) : undefined}
            onLeave={() =>
              void runMutation(
                item._id,
                () => leaveActivity(item._id, role),
                'Te has desapuntado de la actividad.',
              )
            }
            onEdit={() =>
              router.push({
                pathname: '/(protected)/activities/[id]/edit',
                params: { id: item._id },
              })
            }
            onComplete={() => setStatusQuickly(item, 'COMPLETED')}
            onCancel={() => setStatusQuickly(item, 'CANCELLED')}
            onArchive={() =>
              confirmAction(
                'Archivar actividad',
                `¿Archivar «${item.title}»?`,
                () =>
                  void runMutation(
                    item._id,
                    () => softDeleteActivity(item._id),
                    'Actividad archivada.',
                  ),
              )
            }
            onRestore={() =>
              void runMutation(
                item._id,
                () => restoreActivity(item._id),
                'Actividad restaurada.',
              )
            }
            onDelete={() =>
              confirmAction(
                'Eliminar actividad',
                `¿Eliminar definitivamente «${item.title}»? Esta acción no se puede deshacer.`,
                () =>
                  void runMutation(
                    item._id,
                    () => deleteActivity(item._id),
                    'Actividad eliminada.',
                  ),
              )
            }
            onReport={(() => {
              const creatorId = typeof item.creatorId === 'string' ? item.creatorId : item.creatorId?._id;
              return !item.deleted && user?._id !== creatorId
                ? () => router.push({
                    pathname: '/(protected)/(tabs)/reports/new',
                    params: { targetType: 'ACTIVITY', targetId: item._id, title: item.title },
                  })
                : undefined;
            })()}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          view === 'map' ? undefined : error && !loading ? (
            <ErrorView
              title="No se pudieron cargar las actividades"
              description={error}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          ) : loading ? (
            <LoadingView title="Cargando actividades..." />
          ) : (
            <EmptyView
              title="No hay actividades"
              description="Prueba a cambiar los filtros o crea una nueva actividad."
            />
          )
        }
        ListFooterComponent={
          !onlyMine && visibleActivities.length > 0 ? (
            <View style={styles.pagination}>
              <AppButton
                title="Anterior"
                variant="secondary"
                disabled={page <= 1}
                onPress={() => router.setParams({ page: String(page - 1) })}
              />
              <Text style={[styles.pageLabel, { color: colors.textSecondary }]}>
                Página {page} de {Math.max(totalPages, 1)}
              </Text>
              <AppButton
                title="Siguiente"
                variant="secondary"
                disabled={totalPages === 0 || page >= totalPages}
                onPress={() => router.setParams({ page: String(page + 1) })}
              />
            </View>
          ) : undefined
        }
      />
      <Modal visible={Boolean(inviteActivity)} transparent animationType="slide" onRequestClose={() => setInviteActivity(null)}>
        <View style={styles.modalBackdrop}><View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.modalTitle, { color: colors.text }]}>Invitar amigo</Text>{inviteActivity ? <Text style={{ color: colors.textSecondary }}>{inviteActivity.title}</Text> : null}<FlatList data={friends} keyExtractor={(friend) => friend._id} style={{ maxHeight: 320 }} ListEmptyComponent={<Text style={{ color: colors.textSecondary }}>No tienes amigos para invitar.</Text>} renderItem={({ item }) => <Pressable onPress={() => void inviteSelectedFriend(item)} style={[styles.friendOption, { borderColor: colors.border }]}><Text style={{ color: colors.text, fontWeight: '700' }}>{item.name}</Text></Pressable>} /><AppButton title="Cancelar" variant="secondary" size="sm" onPress={() => setInviteActivity(null)} /></View></View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 12, marginBottom: 12 },
  filters: { flexDirection: 'row', gap: 8 },
  viewToggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    padding: 4,
    borderWidth: 1,
    borderRadius: radii.pill,
    gap: 4,
  },
  viewOption: {
    minWidth: 78,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  viewOptionText: { fontSize: 13, fontWeight: '700' },
  authorshipToggle: { alignSelf: 'stretch' },
  authorshipOption: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: radii.pill },
  resultCount: { fontSize: 12, fontWeight: '600' },
  pickerWrap: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  picker: {},
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontSize: 14, fontWeight: '600' },
  bulkActions: {
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  selectedLabel: { fontWeight: '600' },
  list: { flex: 1 },
  listContent: { flexGrow: 1, paddingBottom: 24 },
  separator: { height: 12 },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 16,
  },
  pageLabel: { fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 },
  modalCard: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 12 },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  friendOption: { paddingVertical: 13, borderBottomWidth: 1 },
});
