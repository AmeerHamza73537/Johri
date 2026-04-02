import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppButton } from '@/components/AppButton';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { VideoPreview } from '@/components/VideoPreview';
import type { EditorStackParamList } from '@/navigation/types';
import { planEditActionsFromChat } from '@/services/ai/chatEditService';
import { transcribeForSubtitles } from '@/services/ai/aiService';
import { useEditorStore } from '@/store/useEditorStore';
import { useProjectStore } from '@/store/useProjectStore';
import type { EditorProject } from '@/types';
import { mapWhisperSegmentsToExportTimeline } from '@/utils/subtitleTimeline';

type ChatMsg = { id: string; role: 'user' | 'assistant'; text: string };

export function ChatEditorScreen() {
  const nav = useNavigation<NativeStackNavigationProp<EditorStackParamList>>();
  const route = useRoute();
  const params = route.params as { projectId?: string } | undefined;
  const clips = useEditorStore((s) => s.clips);
  const projectId = useEditorStore((s) => s.projectId);
  const projectName = useEditorStore((s) => s.projectName);
  const updateClip = useEditorStore((s) => s.updateClip);
  const splitAt = useEditorStore((s) => s.splitAt);
  const setFilters = useEditorStore((s) => s.setFilters);
  const setSubtitleSegments = useEditorStore((s) => s.setSubtitleSegments);
  const setSubtitleAnchorClipId = useEditorStore((s) => s.setSubtitleAnchorClipId);
  const setBurn = useEditorStore((s) => s.setBurnInSubtitlesOnExport);
  const toPayload = useEditorStore((s) => s.toProjectPayload);
  const upsertProject = useProjectStore((s) => s.upsertProject);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      id: 'm0',
      role: 'assistant',
      text:
        'Tell me edits like: "trim clip 1 from 2 to 14", "speed clip 1 to 1.5x", "brightness -0.1 contrast 0.2", "add subtitles and burn".',
    },
  ]);

  useEffect(() => {
    const pid = params?.projectId;
    if (!pid) return;
    const p = useProjectStore.getState().getById(pid);
    if (p) useEditorStore.getState().loadProject(p);
  }, [params?.projectId]);

  const firstClip = useMemo(() => clips[0], [clips]);

  const saveProject = () => {
    if (!projectId) return;
    const prev = useProjectStore.getState().getById(projectId);
    const payload = toPayload();
    const doc: EditorProject = {
      id: projectId,
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      ...payload,
      name: projectName,
    };
    upsertProject(doc);
    Alert.alert('Saved', 'Project saved.');
  };

  const send = async () => {
    if (!text.trim()) return;
    const prompt = text.trim();
    setText('');
    setMsgs((m) => [...m, { id: `${Date.now()}u`, role: 'user', text: prompt }]);
    setBusy(true);
    try {
      const plan = await planEditActionsFromChat(prompt);
      const notes: string[] = [];
      for (const a of plan.actions) {
        if (a.type === 'trim') {
          const clip = clips[a.clipIndex];
          if (!clip) continue;
          updateClip(clip.id, {
            trimStartSec: Math.max(0, a.startSec),
            trimEndSec: Math.min(clip.sourceDurationSec, Math.max(a.startSec + 0.1, a.endSec)),
          });
          notes.push(`trim clip ${a.clipIndex + 1}`);
        } else if (a.type === 'speed') {
          const clip = clips[a.clipIndex];
          if (!clip) continue;
          updateClip(clip.id, { speed: Math.max(0.25, Math.min(2, a.speed)) });
          notes.push(`speed clip ${a.clipIndex + 1} -> ${a.speed}x`);
        } else if (a.type === 'split') {
          const clip = clips[a.clipIndex];
          if (!clip) continue;
          splitAt(clip.id, a.atSec);
          notes.push(`split clip ${a.clipIndex + 1}`);
        } else if (a.type === 'filter') {
          setFilters({
            brightness: a.brightness,
            contrast: a.contrast,
            saturation: a.saturation,
          });
          notes.push('updated filters');
        } else if (a.type === 'subtitles') {
          if (a.generate && firstClip) {
            const dur = Math.max(1, firstClip.trimEndSec - firstClip.trimStartSec);
            const { result } = await transcribeForSubtitles(firstClip.uri, dur);
            const mapped = mapWhisperSegmentsToExportTimeline(
              useEditorStore.getState().clips,
              firstClip.id,
              result.segments,
            );
            setSubtitleSegments(mapped);
            setSubtitleAnchorClipId(firstClip.id);
            notes.push(`generated ${mapped.length} subtitles`);
          }
          if (typeof a.burnIn === 'boolean') {
            setBurn(a.burnIn);
            notes.push(a.burnIn ? 'subtitle burn-in ON' : 'subtitle burn-in OFF');
          }
        }
      }
      saveProject();
      setMsgs((m) => [
        ...m,
        {
          id: `${Date.now()}a`,
          role: 'assistant',
          text: notes.length
            ? `Done: ${notes.join(', ')}.${plan.usedMock ? ' (fallback parser)' : ''}`
            : 'I could not map that command yet. Try a clearer instruction.',
        },
      ]);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        {
          id: `${Date.now()}e`,
          role: 'assistant',
          text: e instanceof Error ? e.message : 'Failed to apply edits.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll edges={['top', 'left', 'right', 'bottom']}>
      <LoadingOverlay visible={busy} message="Applying edit..." />
      <View style={styles.top}>
        <AppButton title="Save" variant="ghost" onPress={saveProject} />
        <AppButton title="Export" onPress={() => nav.navigate('Export', {})} />
      </View>
      {firstClip ? <VideoPreview uri={firstClip.uri} height={200} /> : null}
      <FlatList
        data={msgs}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.user : styles.assistant]}>
            <Text>{item.text}</Text>
          </View>
        )}
        scrollEnabled={false}
        contentContainerStyle={{ paddingVertical: 12, gap: 8 }}
      />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Tell AI what edits to apply..."
        style={styles.input}
        multiline
      />
      <AppButton title="Send" onPress={send} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  bubble: { padding: 10, borderRadius: 12, maxWidth: '90%' },
  user: { alignSelf: 'flex-end', backgroundColor: '#ddd' },
  assistant: { alignSelf: 'flex-start', backgroundColor: '#efefef' },
  input: {
    borderWidth: 1,
    borderColor: '#888',
    borderRadius: 12,
    padding: 10,
    minHeight: 70,
    marginBottom: 10,
  },
});

