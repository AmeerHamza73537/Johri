import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppNavigator } from '@/navigation/AppNavigator';
import { useThemeColors } from '@/hooks/useThemeColors';
import { ErrorBoundary } from '@/components/ErrorBoundary';

function ThemedApp() {
  const c = useThemeColors();
  return (
    <>
      <StatusBar style={c.isDark ? 'light' : 'dark'} />
      <ErrorBoundary>
        <AppNavigator />
      </ErrorBoundary>
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemedApp />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
