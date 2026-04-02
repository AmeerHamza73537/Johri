import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { v4 as uuidv4 } from 'uuid';

import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { VideoPreview } from '@/components/VideoPreview';
import { AppButton } from '@/components/AppButton';
import { useThemeColors } from '@/hooks/useThemeColors';
import type { EditorStackParamList } from '@/navigation/types';
import {
  listDeviceVideos,
  pickVideoManually,
  type DeviceVideoItem,
} from '@/services/video/mediaService';
import { useEditorStore } from '@/store/useEditorStore';
import { useProjectStore } from '@/store/useProjectStore';

export function ImportProjectScreen() {
  const c = useThemeColors();
  const nav = useNavigation<NativeStackNavigationProp<EditorStackParamList>>();
  const [busy, setBusy] = useState(false);
  const [videos, setVideos] = useState<DeviceVideoItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<DeviceVideoItem | null>(null);
  const projectName = useEditorStore((s) => s.projectName);
  const addClip = useEditorStore((s) => s.addClip);
  const upsertProject = useProjectStore((s) => s.upsertProject);

  const load = async () => {
    setBusy(true);
    try {
      const items = await listDeviceVideos(80);
      setVideos(items);
      setSelectedVideo(items[0] ?? null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const importFromDevice = (v: DeviceVideoItem) => {
    useEditorStore.getState().resetSession();
    const pid = uuidv4();
    useEditorStore.setState({ projectId: pid });
    addClip({
      uri: v.uri,
      sourceDurationSec: v.durationSec || 30,
      trimStartSec: 0,
      trimEndSec: Math.max(1, v.durationSec || 30),
      speed: 1,
      trackIndex: 0,
      label: v.filename,
    });
    const payload = useEditorStore.getState().toProjectPayload();
    upsertProject({
      id: pid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...payload,
      name: projectName === 'Untitled' ? v.filename : projectName,
    });
    nav.navigate('ChatEditor', { projectId: pid });
  };

  const importUsingPicker = async () => {
    const picked = await pickVideoManually();
    if (!picked) return;
    setSelectedVideo(picked);
    importFromDevice(picked);
  };

  return (
    <Screen scroll>
      <LoadingOverlay visible={busy} message="Reading videos from device..." />
      <Text style={[styles.title, { color: c.text }]}>Import Project</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Select a video from your device library to open the AI chat editor.
      </Text>
      <View style={{ height: 10 }} />
      <AppButton
        title="Pick video manually"
        variant="ghost"
        onPress={importUsingPicker}
      />
      <Text style={{ color: c.textMuted, marginTop: 8, fontSize: 12 }}>
        If list access is restricted in Expo Go, use manual picker.
      </Text>
      {selectedVideo ? (
        <View style={styles.previewWrap}>
          <VideoPreview uri={selectedVideo.uri} height={190} />
          <Text style={{ color: c.text, marginTop: 8, fontWeight: '700' }}>
            {selectedVideo.filename}
          </Text>
          <Text style={{ color: c.textMuted, marginBottom: 8 }}>
            Duration: {Math.round(selectedVideo.durationSec)}s
          </Text>
          <AppButton
            title="Open in AI chat editor"
            onPress={() => importFromDevice(selectedVideo)}
          />
        </View>
      ) : null}
      <View style={{ height: 14 }} />
      <FlatList
        data={videos}
        keyExtractor={(x) => x.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedVideo(item)}
            style={[
              styles.row,
              {
                borderColor:
                  selectedVideo?.id === item.id ? c.accent : c.border,
                backgroundColor: c.surface,
              },
            ]}
          >
            <Text numberOfLines={1} style={{ color: c.text, fontWeight: '700' }}>
              {item.filename}
            </Text>
            <Text style={{ color: c.textMuted, marginTop: 4, fontSize: 12 }}>
              {Math.round(item.durationSec)}s
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={{ color: c.textMuted }}>
            No videos found or media permission not granted.
          </Text>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
  row: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  previewWrap: { marginTop: 12 },
});

