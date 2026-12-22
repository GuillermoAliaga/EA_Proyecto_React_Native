import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from '../../config/theme';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotifications } from '../../context/NotificationContext';

export function AdminMenu() {
  const { colors, isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const { logout, accountRole } = useAuth();
  const { unreadCount } = useNotifications();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // AuthContext clears the local session even if the API cannot be reached.
    } finally {
      router.replace('/login');
      setLoggingOut(false);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Notificaciones${unreadCount ? `, ${unreadCount} sin leer` : ''}`} hitSlop={8} onPress={() => router.push('/(protected)/notifications' as never)} style={({ pressed }) => [styles.iconBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }, pressed && styles.pressed]}>
        <Ionicons name={unreadCount ? 'notifications' : 'notifications-outline'} size={17} color={colors.textVariant} />
        {unreadCount > 0 ? <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.navigation }]}><Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Preferencias" hitSlop={8} onPress={() => router.push('/(protected)/preferences' as never)} style={({ pressed }) => [styles.iconBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }, pressed && styles.pressed]}>
        <Ionicons name="options-outline" size={16} color={colors.textVariant} />
      </Pressable>
      {accountRole === 'ADMIN' ? (
        <>
          <Pressable accessibilityRole="link" accessibilityLabel="Gestión de denuncias" hitSlop={8} onPress={() => router.push('/(protected)/reports' as never)} style={({ pressed }) => [styles.iconBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }, pressed && styles.pressed]}>
            <Ionicons name="flag-outline" size={16} color={colors.textVariant} />
          </Pressable>
          <Pressable accessibilityRole="link" accessibilityLabel="Gestión de usuarios" hitSlop={8} onPress={() => router.push('/(protected)/users' as never)} style={({ pressed }) => [styles.iconBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }, pressed && styles.pressed]}>
            <Ionicons name="people-outline" size={16} color={colors.textVariant} />
          </Pressable>
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        hitSlop={8}
        onPress={() => void toggleTheme()}
        style={({ pressed }) => [
          styles.iconBtn,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons
          name={isDark ? 'sunny-outline' : 'moon-outline'}
          size={15}
          color={colors.textVariant}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión"
        accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
        disabled={loggingOut}
        hitSlop={8}
        onPress={() => void handleLogout()}
        style={({ pressed }) => [
          styles.link,
          { backgroundColor: colors.dangerLight, borderColor: colors.dangerBorder },
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.text, { color: colors.danger }]}>
          {loggingOut ? 'Saliendo…' : 'Salir'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 12 },
  iconBtn: {
    position: 'relative',
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', top: -5, right: -6, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  link: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
  },
  text: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  pressed: { opacity: 0.78 },
});
