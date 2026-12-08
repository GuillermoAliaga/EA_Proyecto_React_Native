import { StyleSheet, Text, View } from 'react-native';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

export type BadgeVariant = 'default' | 'sport' | 'leisure' | 'mint' | 'danger' | 'warning';

interface AppBadgeProps {
  label: string;
  variant?: BadgeVariant;
  dot?: boolean;
}

export function AppBadge({ label, variant = 'default', dot = false }: AppBadgeProps) {
  const { colors } = useTheme();

  const palette = {
    default: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      color: colors.textVariant,
      dotColor: colors.textSecondary,
    },
    sport: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primaryBorder,
      color: colors.primarySoft,
      dotColor: colors.primary,
    },
    leisure: {
      backgroundColor: colors.secondaryLight,
      borderColor: colors.secondaryBorder,
      color: colors.secondarySoft,
      dotColor: colors.secondary,
    },
    mint: {
      backgroundColor: colors.tertiaryLight,
      borderColor: colors.tertiaryBorder,
      color: colors.tertiary,
      dotColor: colors.tertiary,
    },
    danger: {
      backgroundColor: colors.dangerLight,
      borderColor: colors.dangerBorder,
      color: colors.danger,
      dotColor: colors.danger,
    },
    warning: {
      backgroundColor: colors.warningLight,
      borderColor: colors.warningBorder,
      color: colors.warning,
      dotColor: colors.warning,
    },
  }[variant];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: palette.dotColor }]} /> : null}
      <Text style={[styles.label, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.45,
    textTransform: 'uppercase',
  },
});
