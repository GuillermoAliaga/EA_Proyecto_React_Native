import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'leisure'
  | 'mint'
  | 'danger'
  | 'dangerSolid'
  | 'ghost';

interface AppButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AppButton({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  style,
  ...props
}: AppButtonProps) {
  const { colors, isDark } = useTheme();

  const variantStyle = {
    primary: {
      backgroundColor: colors.primary,
      borderColor: 'rgba(255, 255, 255, 0.18)',
      color: colors.onPrimary,
      glowColor: colors.primary,
      hasGlow: true,
    },
    secondary: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.borderStrong,
      color: colors.text,
      glowColor: 'transparent',
      hasGlow: false,
    },
    leisure: {
      backgroundColor: colors.secondary,
      borderColor: 'rgba(255, 255, 255, 0.20)',
      color: colors.onSecondary,
      glowColor: colors.secondary,
      hasGlow: true,
    },
    mint: {
      backgroundColor: colors.tertiaryLight,
      borderColor: colors.tertiaryBorder,
      color: colors.tertiary,
      glowColor: 'transparent',
      hasGlow: false,
    },
    danger: {
      backgroundColor: colors.dangerLight,
      borderColor: colors.dangerBorder,
      color: colors.danger,
      glowColor: 'transparent',
      hasGlow: false,
    },
    dangerSolid: {
      backgroundColor: colors.dangerStrong,
      borderColor: 'rgba(255, 255, 255, 0.16)',
      color: colors.onDanger,
      glowColor: colors.dangerStrong,
      hasGlow: true,
    },
    ghost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: colors.primarySoft,
      glowColor: 'transparent',
      hasGlow: false,
    },
  }[variant];

  const isDisabled = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.buttonSm,
        {
          backgroundColor: variantStyle.backgroundColor,
          borderColor: variantStyle.borderColor,
        },
        variantStyle.hasGlow &&
          !isDisabled && {
            shadowColor: variantStyle.glowColor,
            shadowOpacity: isDark ? 0.36 : 0.28,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
          },
        pressed && !loading && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={variantStyle.color} size="small" />
      ) : (
        <Text
          style={[
            styles.label,
            size === 'sm' && styles.labelSm,
            { color: variantStyle.color },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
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
  buttonSm: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  labelSm: {
    fontSize: 13,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.48,
    elevation: 0,
    shadowOpacity: 0,
  },
});
