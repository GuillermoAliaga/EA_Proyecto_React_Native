import { Link, router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenWrapper } from '../src/components/layout/ScreenWrapper';
import { GoogleAuthButton } from '../src/components/domain/GoogleAuthButton';
import type { GoogleTokenPayload } from '../src/components/domain/GoogleAuthButton';
import { AppBadge } from '../src/components/ui/AppBadge';
import { AppButton } from '../src/components/ui/AppButton';
import { AppCard } from '../src/components/ui/AppCard';
import { AppInput } from '../src/components/ui/AppInput';
import { radii } from '../src/config/theme';
import { useAuth } from '../src/context/AuthContext';
import { useToast } from '../src/context/ToastContext';
import { useTheme } from '../src/context/ThemeContext';

export default function LoginScreen() {
  const { signIn, signInWithGoogle, initializationError, retryInitialization } = useAuth();
  const { colors } = useTheme();
  const { redirect, registered, storePending } = useLocalSearchParams<{
    redirect?: string | string[];
    registered?: string | string[];
    storePending?: string | string[];
  }>();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const registrationToastShown = useRef(false);

  useEffect(() => {
    if (registered === '1' && !registrationToastShown.current) {
      showToast(storePending === '1'
        ? 'Solicitud de tienda enviada. Ya puedes iniciar sesión como usuario mientras un administrador la aprueba desde el Backoffice.'
        : 'Cuenta creada. Ya puedes iniciar sesión.');
      registrationToastShown.current = true;
    }
  }, [registered, storePending, showToast]);

  const navigateAfterLogin = (role: string) => {
    const redirectPath = Array.isArray(redirect) ? redirect[0] : redirect;
    const safeRedirect =
      redirectPath?.startsWith('/') &&
      !redirectPath.startsWith('//') &&
      !redirectPath.includes('://') &&
      redirectPath !== '/login' &&
      redirectPath !== '/register';
    router.replace(
      role === 'ADMIN'
        ? '/(protected)/(tabs)'
        : safeRedirect
          ? (redirectPath as Href)
          : '/',
    );
  };

  const handleLogin = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Introduce un correo electrónico válido.');
      return;
    }
    if (!password) {
      setError('Introduce tu contraseña.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const authenticatedUser = await signIn(email.trim(), password);
      navigateAfterLogin(authenticatedUser.role);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (tokens: GoogleTokenPayload) => {
    setLoading(true);
    setError(null);
    try {
      const authenticatedUser = await signInWithGoogle(tokens);
      navigateAfterLogin(authenticatedUser.role);
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'No se pudo iniciar sesión con Google.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper scroll>
      <View style={styles.shell}>
        <View style={styles.authHeader}>
          <AppBadge label="Deporte & Ocio Presencial" variant="sport" />
          <Text style={[styles.title, { color: colors.text }]}>Iniciar sesión</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Accede a tus quedadas, mapa interactivo y chat de la comunidad.
          </Text>
        </View>

        <AppCard style={styles.card} accentColor={colors.primary}>
          <AppInput
            label="Correo electrónico"
            placeholder="tu@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <AppInput
            label="Contraseña"
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
          />
          {error || initializationError ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: colors.dangerLight, borderColor: colors.dangerBorder },
              ]}
            >
              <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
                {error ?? initializationError}
              </Text>
            </View>
          ) : null}
          {initializationError ? (
            <AppButton
              title="Reintentar conexión"
              variant="secondary"
              onPress={() => void retryInitialization()}
              disabled={loading}
            />
          ) : null}
          <AppButton
            title={loading ? 'Entrando…' : 'Entrar'}
            onPress={() => void handleLogin()}
            loading={loading}
            disabled={loading}
          />
          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textSecondary }]}>
              o continúa con
            </Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>
          <GoogleAuthButton
            mode="signin"
            loading={loading}
            disabled={loading}
            onToken={handleGoogleLogin}
            onError={setError}
          />
        </AppCard>

        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          ¿No tienes cuenta?{' '}
          <Link href="/register" style={[styles.link, { color: colors.primarySoft }]}>
            Regístrate
          </Link>
        </Text>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          ¿Eres una tienda?{' '}
          <Link
            href={{ pathname: '/register', params: { type: 'store' } }}
            style={[styles.link, { color: colors.primarySoft }]}
          >
            Solicitar registro como tienda
          </Link>
        </Text>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    justifyContent: 'center',
    gap: 18,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  authHeader: {
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  card: {
    gap: 16,
  },
  alertBox: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  error: { fontSize: 13, fontWeight: '500' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  footerText: { textAlign: 'center', fontSize: 14 },
  link: { fontWeight: '700' },
});
