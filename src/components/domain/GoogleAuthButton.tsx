import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { environment } from '../../config/environment';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

WebBrowser.maybeCompleteAuthSession();

export interface GoogleTokenPayload {
  credential?: string;
  accessToken?: string;
}

interface GoogleAuthButtonProps {
  mode?: 'signin' | 'signup';
  disabled?: boolean;
  loading?: boolean;
  onToken: (payload: GoogleTokenPayload) => void | Promise<void>;
  onError: (message: string) => void;
}

function getPlatformClientId(): string {
  if (Platform.OS === 'android') return environment.google.androidClientId;
  if (Platform.OS === 'ios') return environment.google.iosClientId;
  return environment.google.webClientId;
}

function getMissingEnvName(): string {
  if (Platform.OS === 'android') return 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID';
  if (Platform.OS === 'ios') return 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID';
  return 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID';
}

function GoogleAuthButtonConfigured({
  mode = 'signin',
  disabled = false,
  loading = false,
  onToken,
  onError,
}: GoogleAuthButtonProps) {
  const { colors } = useTheme();
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: environment.google.webClientId || undefined,
    androidClientId: environment.google.androidClientId || undefined,
    iosClientId: environment.google.iosClientId || undefined,
    selectAccount: true,
  });

  const handledResponseRef = useRef<typeof response>(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  onTokenRef.current = onToken;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!response || handledResponseRef.current === response) return;
    handledResponseRef.current = response;

    if (response.type === 'success') {
      const credential = response.authentication?.idToken ?? response.params?.id_token;
      const accessToken = response.authentication?.accessToken ?? response.params?.access_token;

      if (!credential && !accessToken) {
        onErrorRef.current('Google no devolvió un token válido.');
        return;
      }

      void onTokenRef.current({
        ...(credential ? { credential } : {}),
        ...(accessToken ? { accessToken } : {}),
      });
    } else if (response.type === 'error') {
      onErrorRef.current(
        response.error?.message || 'No se pudo completar el inicio de sesión con Google.',
      );
    }
  }, [response]);

  const isDisabled = disabled || loading || !request;
  const label = mode === 'signup' ? 'Registrarse con Google' : 'Continuar con Google';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={() => {
        void promptAsync().catch((error: unknown) => {
          onErrorRef.current(
            error instanceof Error ? error.message : 'No se pudo abrir el acceso con Google.',
          );
        });
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surfaceAlt,
          borderColor: colors.borderStrong,
        },
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} size="small" />
      ) : (
        <View style={styles.content}>
          <Ionicons name="logo-google" size={18} color={colors.primary} />
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function GoogleAuthButton(props: GoogleAuthButtonProps) {
  const { colors } = useTheme();
  const clientId = getPlatformClientId();

  if (!clientId) {
    return (
      <View
        style={[
          styles.button,
          styles.disabled,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        <View style={styles.content}>
          <Ionicons name="logo-google" size={18} color={colors.textSecondary} />
          <Text style={[styles.placeholderLabel, { color: colors.textSecondary }]}>
            Google (falta {getMissingEnvName()})
          </Text>
        </View>
      </View>
    );
  }

  return <GoogleAuthButtonConfigured {...props} />;
}

const styles = StyleSheet.create({
  button: {
    minHeight: 46,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  placeholderLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
});
