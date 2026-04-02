import { useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

import { AppButton } from '@/components/AppButton';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useEditorStore } from '@/store/useEditorStore';
import { useProjectStore } from '@/store/useProjectStore';
import { exportEditorProject } from '@/services/video/exportService';
import { saveVideoToGallery } from '@/services/video/mediaService';

export function ExportScreen() {
  const c = useThemeColors();
  const [busy, setBusy] = useState(false);
  const [lastUri, setLastUri] = useState<string | null>(null);

  const projectId = useEditorStore((s) => s.projectId);
  const projectName = useEditorStore((s) => s.projectName);
  const toPayload = useEditorStore((s) => s.toProjectPayload);
  const upsertProject = useProjectStore((s) => s.upsertProject);

  const runExport = async () => {
    if (!projectId) {
      Alert.alert('Export', 'Nothing to export yet.');
      return;
    }
    setBusy(true);
    try {
      const prev = useProjectStore.getState().getById(projectId);
      const payload = toPayload();
      const doc = {
        id: projectId,
        createdAt: prev?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
        ...payload,
        name: projectName,
      };
      const uri = await exportEditorProject(doc);
      setLastUri(uri);

      const info = await FileSystem.getInfoAsync(uri);
      const kb =
        info.exists && !info.isDirectory
          ? `${Math.round(info.size / 1024)} KB`
          : 'size unknown';
      Alert.alert('Export complete', `File ready (${kb}).`);

      upsertProject(doc);
    } catch (e) {
      Alert.alert(
        'Export failed',
        e instanceof Error ? e.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const shareFile = async () => {
    if (!lastUri) {
      Alert.alert('Share', 'Export first.');
      return;
    }
    const can = await Sharing.isAvailableAsync();
    if (can) await Sharing.shareAsync(lastUri);
    else await Share.share({ url: lastUri, message: projectName });
  };

  const saveGallery = async () => {
    if (!lastUri) {
      Alert.alert('Save', 'Export first.');
      return;
    }
    const ok = await saveVideoToGallery(lastUri);
    Alert.alert(ok ? 'Saved' : 'Permission denied', ok ? 'Video saved to library.' : 'Allow media access in settings.');
  };

  return (
    <Screen scroll>
      <LoadingOverlay visible={busy} message="Rendering with FFmpeg…" />
      <Text style={[styles.title, { color: c.text }]}>Export & share</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Renders trim, merge, color grade, and optional AI subtitles burned in (SRT →
        FFmpeg subtitles filter). Use a development build for full native FFmpeg.
      </Text>
      <View style={{ height: 20 }} />
      <AppButton title="Render MP4" onPress={runExport} />
      <View style={{ height: 12 }} />
      <AppButton variant="ghost" title="Share file" onPress={shareFile} />
      <View style={{ height: 12 }} />
      <AppButton variant="ghost" title="Save to photos" onPress={saveGallery} />
      {lastUri ? (
        <Text style={{ color: c.textMuted, marginTop: 16, fontSize: 12 }}>
          Last file: {lastUri}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
});
