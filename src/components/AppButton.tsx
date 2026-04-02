import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
}: Props) {
  const c = useThemeColors();
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';

  const bg = isPrimary
    ? c.accent
    : isDanger
      ? c.danger
      : 'transparent';
  const border = variant === 'ghost' ? c.border : 'transparent';
  const color =
    variant === 'ghost' ? c.text : isPrimary || isDanger ? '#fff' : c.text;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === 'ghost' ? 1 : 0,
          opacity: pressed ? 0.9 : disabled ? 0.45 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        {icon}
        {loading ? (
          <ActivityIndicator color={color} />
        ) : (
          <Text style={[styles.label, { color }]}>{title}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 16, fontWeight: '600' },
});
