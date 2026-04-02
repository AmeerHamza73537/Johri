import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { useThemeColors } from '@/hooks/useThemeColors';
import type { EditorStackParamList, MainTabParamList } from '@/navigation/types';
import { HomeScreen } from '@/screens/HomeScreen';
import { MediaPickerScreen } from '@/screens/MediaPickerScreen';
import { ImportProjectScreen } from '@/screens/ImportProjectScreen';
import { ChatEditorScreen } from '@/screens/ChatEditorScreen';
import { TimelineEditorScreen } from '@/screens/TimelineEditorScreen';
import { ExportScreen } from '@/screens/ExportScreen';
import { ProjectsScreen } from '@/screens/ProjectsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const EditorStack = createNativeStackNavigator<EditorStackParamList>();

function EditorStackNavigator() {
  const c = useThemeColors();
  return (
    <EditorStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <EditorStack.Screen
        name="ImportProject"
        component={ImportProjectScreen}
        options={{ title: 'Import Project' }}
      />
      <EditorStack.Screen
        name="MediaPicker"
        component={MediaPickerScreen}
        options={{ title: 'Import' }}
      />
      <EditorStack.Screen
        name="ChatEditor"
        component={ChatEditorScreen}
        options={{ title: 'AI Chat Editor' }}
      />
      <EditorStack.Screen
        name="Timeline"
        component={TimelineEditorScreen}
        options={{ title: 'Timeline' }}
      />
      <EditorStack.Screen
        name="Export"
        component={ExportScreen}
        options={{ title: 'Export' }}
      />
    </EditorStack.Navigator>
  );
}

export function AppNavigator() {
  const c = useThemeColors();
  const navTheme = c.isDark ? DarkTheme : DefaultTheme;
  const merged = {
    ...navTheme,
    colors: {
      ...navTheme.colors,
      background: c.bg,
      card: c.surface,
      text: c.text,
      border: c.border,
      primary: c.accent,
    },
  };

  return (
    <NavigationContainer theme={merged}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: c.surface,
            borderTopColor: c.border,
          },
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.textMuted,
          tabBarIcon: ({ color, size }) => {
            const map: Record<keyof MainTabParamList, keyof typeof Ionicons.glyphMap> = {
              Home: 'home-outline',
              Editor: 'cut-outline',
              Projects: 'albums-outline',
            };
            const name = map[route.name as keyof MainTabParamList];
            return <Ionicons name={name} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
        <Tab.Screen
          name="Editor"
          component={EditorStackNavigator}
          options={{
            title: 'Editor',
            // Hidden from tab bar; navigate programmatically from Home/Projects.
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none' },
          }}
        />
        <Tab.Screen name="Projects" component={ProjectsScreen} options={{ title: 'Projects' }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
