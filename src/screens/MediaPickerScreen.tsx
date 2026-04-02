import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { EditorStackParamList } from '@/navigation/types';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/AppButton';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useEditorStore } from '@/store/useEditorStore';
import { useProjectStore } from '@/store/useProjectStore';
import { pickVideoFromLibrary } from '@/services/video/mediaService';
import { v4 as uuidv4 } from 'uuid';

export function MediaPickerScreen() {
  const c = useThemeColors();
  const navigation =
    useNavigation<NativeStackNavigationProp<EditorStackParamList>>();
  const addClip = useEditorStore((s) => s.addClip);
  const projectName = useEditorStore((s) => s.projectName);
  const upsertProject = useProjectStore((s) => s.upsertProject);
  const [busy, setBusy] = useState(false);

  const importVideo = async () => {
    setBusy(true);
    try {
      const picked = await pickVideoFromLibrary();
      if (!picked) return;

      const duration =
        picked.durationSec ??
        (() => {
          // ImagePicker may omit duration on some platforms — default span
          return 30;
        })();

      let projectId = useEditorStore.getState().projectId;
      if (!projectId) {
        projectId = uuidv4();
        useEditorStore.setState({ projectId });
      }

      addClip({
        uri: picked.uri,
        sourceDurationSec: duration,
        trimStartSec: 0,
        trimEndSec: duration,
        speed: 1,
        trackIndex: 0,
      });

      const payload = useEditorStore.getState().toProjectPayload();
      const prev = useProjectStore.getState().getById(projectId);
      upsertProject({
        id: projectId,
        createdAt: prev?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
        ...payload,
        name: projectName || 'Untitled',
      });

      navigation.navigate('ChatEditor', { projectId });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll>
      <LoadingOverlay visible={busy} message="Opening picker…" />
      <Text style={[styles.title, { color: c.text }]}>Import media</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Choose a video from your library. You can add more clips on the timeline
        screen.
      </Text>
      <View style={{ height: 20 }} />
      <AppButton
        title="Pick video"
        onPress={importVideo}
        icon={<Ionicons name="film-outline" size={20} color="#fff" />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
});
