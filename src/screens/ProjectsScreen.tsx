import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import type { MainTabParamList } from '@/navigation/types';

import { Screen } from '@/components/Screen';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useProjectStore } from '@/store/useProjectStore';
import { useEditorStore } from '@/store/useEditorStore';
import type { EditorProject } from '@/types';
import { formatTimecode } from '@/utils/time';

export function ProjectsScreen() {
  const c = useThemeColors();
  const navigation =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const projects = useProjectStore((s) => s.projects);
  const removeProject = useProjectStore((s) => s.removeProject);
  const loadProject = useEditorStore((s) => s.loadProject);

  const open = (p: EditorProject) => {
    loadProject(p);
    navigation.navigate('Editor', {
      screen: 'ChatEditor',
      params: { projectId: p.id },
    });
  };

  return (
    <Screen scroll>
      <Text style={[styles.title, { color: c.text }]}>Projects</Text>
      <Text style={[styles.sub, { color: c.textMuted }]}>
        All saved edits on this device.
      </Text>
      <FlatList
        data={projects}
        keyExtractor={(x) => x.id}
        scrollEnabled={false}
        contentContainerStyle={{ paddingTop: 16 }}
        ListEmptyComponent={
          <Text style={{ color: c.textMuted }}>No saved projects.</Text>
        }
        renderItem={({ item }) => (
          <View
            style={[styles.row, { borderColor: c.border, backgroundColor: c.surface }]}
          >
            <Pressable style={{ flex: 1 }} onPress={() => open(item)}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>
                {item.name}
              </Text>
              <Text style={{ color: c.textMuted, marginTop: 4 }}>
                {item.clips.length} clip(s) ·{' '}
                {formatTimecode(
                  item.clips.reduce(
                    (acc, cl) =>
                      acc +
                      Math.max(0, cl.trimEndSec - cl.trimStartSec) /
                        Math.max(0.25, cl.speed),
                    0,
                  ),
                )}
              </Text>
            </Pressable>
            <Pressable onPress={() => removeProject(item.id)}>
              <Text style={{ color: '#f87171' }}>Remove</Text>
            </Pressable>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800' },
  sub: { marginTop: 6, fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
});
