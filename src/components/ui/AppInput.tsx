import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

interface AppInputProps extends TextInputProps {
  label: string;
  error?: string;
}

export function AppInput({
  label,
  error,
  secureTextEntry,
  style,
  onFocus,
  onBlur,
  ...props
}: AppInputProps) {
  const { colors } = useTheme();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const canTogglePassword = Boolean(secureTextEntry);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textVariant }]}>{label}</Text>
      <View
        style={[
          styles.inputContainer,
          {
            borderColor: error ? colors.danger : focused ? colors.primary : colors.borderStrong,
            backgroundColor: colors.surfaceAlt,
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={canTogglePassword && !passwordVisible}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...props}
          style={[styles.input, { color: colors.text }, style]}
        />
        {canTogglePassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setPasswordVisible((visible) => !visible)}
            hitSlop={8}
          >
            <Text style={[styles.toggleText, { color: colors.primarySoft }]}>
              {passwordVisible ? 'Ocultar' : 'Mostrar'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.25,
  },
  inputContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minHeight: 46, fontSize: 15 },
  error: { fontSize: 13, fontWeight: '500' },
  toggleText: { fontWeight: '700', fontSize: 13, padding: 6 },
});
