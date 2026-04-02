import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  visible: boolean;
  message?: string;
};

export function LoadingOverlay({ visible, message }: Props) {
  const c = useThemeColors();
  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={[styles.backdrop, { backgroundColor: c.overlay }]}>
        <View style={[styles.card, { backgroundColor: c.surface }]}>
          <ActivityIndicator size="large" color={c.accent} />
          {message ? (
            <Text style={[styles.msg, { color: c.text }]}>{message}</Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    padding: 24,
    borderRadius: 16,
    minWidth: 220,
    alignItems: 'center',
    gap: 12,
  },
  msg: { textAlign: 'center', fontSize: 15 },
});
