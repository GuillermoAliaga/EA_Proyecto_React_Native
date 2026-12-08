import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';
import type { Activity } from '../../models';
import { AppBadge } from '../ui/AppBadge';
import { AppCard } from '../ui/AppCard';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return '';
  const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
  const startLabel = start.toLocaleTimeString('es-ES', opts);
  const endLabel = Number.isNaN(end.getTime()) ? '' : end.toLocaleTimeString('es-ES', opts);
  return endLabel ? `${startLabel} - ${endLabel}` : startLabel;
}

function isCreator(activity: Activity, userId?: string): boolean {
  if (!userId) return false;
  const creator =
    typeof activity.creatorId === 'string' ? activity.creatorId : activity.creatorId?._id;
  return creator === userId;
}

interface ActivitiesCalendarProps {
  activities: Activity[];
  userId?: string;
  selectedDate: string | null;
  onSelectDate: (dateKey: string | null) => void;
}

export function ActivitiesCalendar({
  activities,
  userId,
  selectedDate,
  onSelectDate,
}: ActivitiesCalendarProps) {
  const { colors } = useTheme();
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const activitiesByDate = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const activity of activities) {
      const start = new Date(activity.schedule.startTime);
      if (Number.isNaN(start.getTime())) continue;
      const key = toDateKey(start);
      const list = map.get(key) ?? [];
      list.push(activity);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          new Date(a.schedule.startTime).getTime() - new Date(b.schedule.startTime).getTime(),
      );
    }
    return map;
  }, [activities]);

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Convertir domingo (0) -> 6, lunes (1) -> 0
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<{ key: string; day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ key: `empty-start-${i}`, day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = toDateKey(new Date(year, month, day));
      cells.push({ key: dateKey, day, dateKey });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `empty-end-${cells.length}`, day: null, dateKey: null });
    }
    return cells;
  }, [visibleMonth]);

  const selectedDayActivities = selectedDate ? (activitiesByDate.get(selectedDate) ?? []) : [];

  const goPrevMonth = () => {
    setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goNextMonth = () => {
    setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const goToday = () => {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    onSelectDate(null);
  };

  return (
    <AppCard style={styles.container}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          onPress={goPrevMonth}
          style={[
            styles.navButton,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
          ]}
        >
          <Ionicons name="chevron-back" size={18} color={colors.text} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={[styles.monthTitle, { color: colors.text }]}>
            {MONTHS[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
          </Text>
          <Pressable onPress={goToday}>
            <Text style={[styles.todayLink, { color: colors.primarySoft }]}>Hoy</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          onPress={goNextMonth}
          style={[
            styles.navButton,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
          ]}
        >
          <Ionicons name="chevron-forward" size={18} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((dayName) => (
          <Text key={dayName} style={[styles.weekDayLabel, { color: colors.textSecondary }]}>
            {dayName}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {calendarCells.map((cell) => {
          if (!cell.day || !cell.dateKey) {
            return <View key={cell.key} style={styles.dayCell} />;
          }

          const dayActivities = activitiesByDate.get(cell.dateKey) ?? [];
          const hasActivities = dayActivities.length > 0;
          const isSelected = selectedDate === cell.dateKey;
          const isToday = todayKey === cell.dateKey;

          return (
            <Pressable
              key={cell.key}
              accessibilityRole="button"
              accessibilityLabel={`${cell.day} de ${MONTHS[visibleMonth.getMonth()]}${
                hasActivities ? `, ${dayActivities.length} actividades` : ''
              }`}
              onPress={() => onSelectDate(isSelected ? null : cell.dateKey)}
              style={[
                styles.dayCell,
                hasActivities &&
                  !isSelected && {
                    backgroundColor: colors.surfaceAlt,
                  },
                isToday &&
                  !isSelected && [
                    styles.todayCell,
                    { borderColor: colors.primary, backgroundColor: colors.primaryLight },
                  ],
                isSelected && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.dayNumber,
                  { color: isSelected ? colors.onPrimary : colors.text },
                  (hasActivities || isToday) && !isSelected && { fontWeight: '700' },
                ]}
              >
                {cell.day}
              </Text>
              {hasActivities ? (
                <View style={styles.dotsRow}>
                  {dayActivities.slice(0, 3).map((item) => {
                    const isLeisure = item.category.toUpperCase() === 'LEISURE';
                    return (
                      <View
                        key={item._id}
                        style={[
                          styles.dot,
                          {
                            backgroundColor: isSelected
                              ? colors.onPrimary
                              : isLeisure
                                ? colors.secondary
                                : colors.primary,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              ) : (
                <View style={styles.dotPlaceholder} />
              )}
            </Pressable>
          );
        })}
      </View>

      {selectedDate ? (
        <View style={[styles.agendaBox, { borderTopColor: colors.border }]}>
          <View style={styles.agendaHeader}>
            <Text style={[styles.agendaTitle, { color: colors.text }]}>
              Agenda del {selectedDate.split('-').reverse().join('/')}
            </Text>
            <Pressable onPress={() => onSelectDate(null)}>
              <Text style={[styles.clearFilterText, { color: colors.primarySoft }]}>Ver todas</Text>
            </Pressable>
          </View>

          {selectedDayActivities.length ? (
            selectedDayActivities.map((item) => {
              const created = isCreator(item, userId);
              const isLeisure = item.category.toUpperCase() === 'LEISURE';
              return (
                <View
                  key={item._id}
                  style={[
                    styles.agendaItem,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                      borderLeftColor: isLeisure ? colors.secondary : colors.primary,
                    },
                  ]}
                >
                  <View style={styles.agendaItemMain}>
                    <Text
                      style={[
                        styles.agendaTime,
                        { color: isLeisure ? colors.secondarySoft : colors.primarySoft },
                      ]}
                    >
                      {formatTimeRange(item.schedule.startTime, item.schedule.endTime)}
                    </Text>
                    <Text style={[styles.agendaItemTitle, { color: colors.text }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </View>
                  <AppBadge
                    label={created ? 'Creada' : 'Inscrito'}
                    variant={created ? 'sport' : 'mint'}
                  />
                </View>
              );
            })
          ) : (
            <Text style={[styles.noDayEvents, { color: colors.textSecondary }]}>
              No tienes actividades programadas en esta fecha.
            </Text>
          )}
        </View>
      ) : (
        <Text style={[styles.helperHint, { color: colors.textSecondary }]}>
          Pulsa un día marcado para ver el horario de tus actividades.
        </Text>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { alignItems: 'center', gap: 2 },
  monthTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  todayLink: { fontSize: 12, fontWeight: '700' },
  weekRow: { flexDirection: 'row' },
  weekDayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    gap: 3,
  },
  todayCell: { borderWidth: 1.5 },
  dayNumber: { fontSize: 14 },
  dotsRow: { flexDirection: 'row', gap: 3, height: 6, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: radii.pill },
  dotPlaceholder: { height: 6 },
  helperHint: { fontSize: 12, textAlign: 'center' },
  agendaBox: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  agendaTitle: { fontSize: 14, fontWeight: '700' },
  clearFilterText: { fontSize: 13, fontWeight: '700' },
  agendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  agendaItemMain: { flex: 1, gap: 2 },
  agendaTime: { fontSize: 12, fontWeight: '700' },
  agendaItemTitle: { fontSize: 14, fontWeight: '600' },
  noDayEvents: { fontSize: 13 },
});
