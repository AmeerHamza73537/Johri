import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import type { MainTabParamList } from '@/navigation/types';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useProjectStore } from '@/store/useProjectStore';
import { useEditorStore } from '@/store/useEditorStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { EditorProject } from '@/types';
import { formatTimecode } from '@/utils/time';

export function HomeScreen() {
  const c = useThemeColors();
  const navigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const projects = useProjectStore((s) => s.projects);
  const loadProject = useEditorStore((s) => s.loadProject);
  const themePref = useThemeStore((s) => s.preference);
  const setThemePref = useThemeStore((s) => s.setPreference);

  const openProject = (p: EditorProject) => {
    loadProject(p);
    navigation.navigate('Editor', {
      screen: 'ChatEditor',
      params: { projectId: p.id },
    });
  };

  const startNew = () => {
    useEditorStore.getState().resetSession();
    navigation.navigate('Editor', { screen: 'ImportProject' });
  };

  return (
    <Screen scroll>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: c.text }]}>AI Video Editor</Text>
          <Text style={[styles.sub, { color: c.textMuted }]}>
            Recent projects
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => {
              const order: ('light' | 'dark' | 'system')[] = [
                'system',
                'dark',
                'light',
              ];
              const i = (order.indexOf(themePref) + 1) % order.length;
              setThemePref(order[i]);
            }}
            style={[styles.iconBtn, { borderColor: c.border }]}
          >
            <Ionicons
              name={c.isDark ? 'moon' : 'sunny-outline'}
              size={22}
              color={c.text}
            />
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('Projects')}
            style={[styles.iconBtn, { borderColor: c.border }]}
          >
            <Ionicons name="folder-open-outline" size={22} color={c.text} />
          </Pressable>
        </View>
      </View>

      <AppButton title="Import project" onPress={startNew} icon={<Ionicons name="add" size={20} color="#fff" />} />

      <View style={{ height: 16 }} />

      <FlatList
        data={projects}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        ListEmptyComponent={
          <Text style={{ color: c.textMuted, marginTop: 12 }}>
            No projects yet. Import a video to begin.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => openProject(item)}
            style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>
                {item.name}
              </Text>
              <Text style={{ color: c.textMuted, marginTop: 4 }}>
                {item.clips.length} clip(s) ·{' '}
                {formatTimecode(
                  item.clips.reduce(
                    (acc, cl) =>
                      acc +
                      Math.max(0, cl.trimEndSec - cl.trimStartSec) / Math.max(0.25, cl.speed),
                    0,
                  ),
                )}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 28, fontWeight: '800' },
  sub: { marginTop: 4, fontSize: 15 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
});
