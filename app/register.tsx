import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScreenWrapper } from '../src/components/layout/ScreenWrapper';
import { GoogleAuthButton } from '../src/components/domain/GoogleAuthButton';
import type { GoogleTokenPayload } from '../src/components/domain/GoogleAuthButton';
import { AppBadge } from '../src/components/ui/AppBadge';
import { AppButton } from '../src/components/ui/AppButton';
import { AppCard } from '../src/components/ui/AppCard';
import { AppInput } from '../src/components/ui/AppInput';
import { useAuth } from '../src/context/AuthContext';
import { radii } from '../src/config/theme';
import { register } from '../src/services/auth.service';
import { useTheme } from '../src/context/ThemeContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ type?: string | string[] }>();
  const { colors } = useTheme();
  const { signInWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isStoreMode, setIsStoreMode] = useState(() => (Array.isArray(params.type) ? params.type[0] : params.type) === 'store');
  const [storeRequestNote, setStoreRequestNote] = useState('');

  const handleRegister = async () => {
    if (name.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Introduce un correo electrónico válido.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!acceptedTerms) {
      setError('Debes aceptar los términos para continuar.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        ...(isStoreMode ? { requestStoreHost: true, ...(storeRequestNote.trim() ? { storeRequestNote: storeRequestNote.trim() } : {}) } : {}),
      });
      router.replace({ pathname: '/login', params: { registered: '1', storePending: isStoreMode ? '1' : undefined } });
    } catch (registrationError) {
      setError(
        registrationError instanceof Error
          ? registrationError.message
          : 'No se pudo crear la cuenta.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async (tokens: GoogleTokenPayload) => {
    setLoading(true);
    setError(null);
    try {
      const authenticatedUser = await signInWithGoogle(tokens);
      router.replace(authenticatedUser.role === 'ADMIN' ? '/(protected)/(tabs)' : '/');
    } catch (googleError) {
      setError(
        googleError instanceof Error
          ? googleError.message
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
          <AppBadge label="Comunidad Huddle" variant="leisure" />
          <Text style={[styles.title, { color: colors.text }]}>Crear cuenta</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Regístrate para unirte a quedadas y eventos cerca de ti.
          </Text>
        </View>

        <AppCard style={styles.card} accentColor={colors.secondary}>
          <View style={[styles.modeSelector, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: !isStoreMode }} onPress={() => setIsStoreMode(false)} style={[styles.modeOption, !isStoreMode && { backgroundColor: colors.primary }]}><Text style={[styles.modeText, { color: !isStoreMode ? colors.onPrimary : colors.textSecondary }]}>Jugador</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: isStoreMode }} onPress={() => setIsStoreMode(true)} style={[styles.modeOption, isStoreMode && { backgroundColor: colors.primary }]}><Text style={[styles.modeText, { color: isStoreMode ? colors.onPrimary : colors.textSecondary }]}>Registrarse como tienda</Text></Pressable>
          </View>
          {isStoreMode ? <View style={[styles.storeNotice, { backgroundColor: colors.warningLight, borderColor: colors.warningBorder }]}><Text style={[styles.storeNoticeTitle, { color: colors.warning }]}>Aprobación requerida</Text><Text style={[styles.storeNoticeText, { color: colors.textVariant }]}>Tu cuenta se creará inicialmente como usuario normal. Un administrador revisará y aprobará la solicitud de tienda.</Text></View> : null}
          <AppInput
            label={isStoreMode ? 'Nombre de la tienda' : 'Nombre'}
            placeholder={isStoreMode ? 'Nombre de tu tienda' : 'Tu nombre'}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoComplete="name"
          />
          <AppInput
            label="Correo electrónico"
            placeholder="tu@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          {isStoreMode ? <View style={styles.noteField}><Text style={[styles.noteLabel, { color: colors.textVariant }]}>Nota para el administrador (opcional)</Text><TextInput value={storeRequestNote} onChangeText={setStoreRequestNote} maxLength={500} multiline numberOfLines={4} textAlignVertical="top" placeholder="Cuéntanos sobre tu tienda" placeholderTextColor={colors.textSecondary} style={[styles.noteInput, { color: colors.text, borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]} /></View> : null}
          <AppInput
            label="Contraseña"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
          />
          <AppInput
            label="Repetir contraseña"
            placeholder="••••••••"
            value={passwordConfirmation}
            onChangeText={setPasswordConfirmation}
            secureTextEntry
            autoComplete="new-password"
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedTerms }}
            onPress={() => setAcceptedTerms((accepted) => !accepted)}
            style={styles.terms}
          >
            <View
              style={[
                styles.checkbox,
                { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt },
                acceptedTerms && { borderColor: colors.primary, backgroundColor: colors.primary },
              ]}
            >
              {acceptedTerms ? (
                <Text style={[styles.checkmark, { color: colors.onPrimary }]}>✓</Text>
              ) : null}
            </View>
            <Text style={[styles.termsLabel, { color: colors.textVariant }]}>
              Acepto los términos y condiciones
            </Text>
          </Pressable>
          {error ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: colors.dangerLight, borderColor: colors.dangerBorder },
              ]}
            >
              <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
                {error}
              </Text>
            </View>
          ) : null}
          <AppButton
            title={loading ? 'Creando cuenta…' : 'Registrarme'}
            onPress={() => void handleRegister()}
            loading={loading}
            disabled={loading}
          />
          {!isStoreMode ? <><View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textSecondary }]}>
              o continúa con
            </Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>
          <GoogleAuthButton
            mode="signup"
            loading={loading}
            disabled={loading}
            onToken={handleGoogleSignUp}
            onError={setError}
          /></> : null}
        </AppCard>

        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          ¿Ya tienes cuenta?{' '}
          <Link href="/login" style={[styles.link, { color: colors.primarySoft }]}>
            Inicia sesión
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
  card: { gap: 16 },
  modeSelector: { flexDirection: 'row', borderWidth: 1, borderRadius: radii.pill, padding: 4, gap: 4 },
  modeOption: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderRadius: radii.pill },
  modeText: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  storeNotice: { padding: 13, borderRadius: radii.md, borderWidth: 1, gap: 5 },
  storeNoticeTitle: { fontSize: 14, fontWeight: '800' },
  storeNoticeText: { fontSize: 13, lineHeight: 18 },
  noteField: { gap: 6 },
  noteLabel: { fontSize: 13, fontWeight: '600' },
  noteInput: { minHeight: 100, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  terms: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkbox: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.sm,
  },
  checkmark: { fontWeight: '700', fontSize: 13 },
  termsLabel: { flex: 1, fontSize: 13 },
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
