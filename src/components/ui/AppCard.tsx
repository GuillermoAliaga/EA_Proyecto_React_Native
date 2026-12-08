import { StyleSheet, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { radii } from '../../config/theme';
import { useTheme } from '../../context/ThemeContext';

interface AppCardProps extends ViewProps {
  accentColor?: string;
}

export function AppCard({ accentColor, style, children, ...props }: AppCardProps) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
          shadowColor: '#000000',
          shadowOpacity: isDark ? 0.34 : 0.08,
          shadowRadius: isDark ? 14 : 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: isDark ? 4 : 2,
        },
        style,
      ]}
      {...props}
    >
      {accentColor ? <View style={[styles.accentBar, { backgroundColor: accentColor }]} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    padding: 18,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
});
