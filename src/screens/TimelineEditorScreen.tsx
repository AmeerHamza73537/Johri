import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { EditorStackParamList } from '@/navigation/types';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { v4 as uuidv4 } from 'uuid';

import { AppButton } from '@/components/AppButton';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { TimelineStrip } from '@/components/TimelineStrip';
import { VideoPreview } from '@/components/VideoPreview';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useEditorStore } from '@/store/useEditorStore';
import { useProjectStore } from '@/store/useProjectStore';
import { transcribeForSubtitles } from '@/services/ai/aiService';
import { isFfmpegAvailable } from '@/services/video/ffmpegService';
import { mapWhisperSegmentsToExportTimeline } from '@/utils/subtitleTimeline';
import type { EditorProject } from '@/types';

export function TimelineEditorScreen() {
  const c = useThemeColors();
  const navigation =
    useNavigation<NativeStackNavigationProp<EditorStackParamList>>();
  const route = useRoute();
  const params = route.params as { projectId?: string } | undefined;

  useEffect(() => {
    const pid = params?.projectId;
    if (!pid) return;
    const p = useProjectStore.getState().getById(pid);
    if (p) useEditorStore.getState().loadProject(p);
  }, [params?.projectId]);

  const clips = useEditorStore((s) => s.clips);
  const selectedId = useEditorStore((s) => s.selectedClipId);
  const filters = useEditorStore((s) => s.filters);
  const projectName = useEditorStore((s) => s.projectName);
  const projectId = useEditorStore((s) => s.projectId);
  const updateClip = useEditorStore((s) => s.updateClip);
  const splitAt = useEditorStore((s) => s.splitAt);
  const reorderClips = useEditorStore((s) => s.reorderClips);
  const setSelectedClip = useEditorStore((s) => s.setSelectedClip);
  const setFilters = useEditorStore((s) => s.setFilters);
  const setProjectMeta = useEditorStore((s) => s.setProjectMeta);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const toPayload = useEditorStore((s) => s.toProjectPayload);
  const upsertProject = useProjectStore((s) => s.upsertProject);
  const musicTrack = useEditorStore((s) => s.musicTrack);
  const setMusic = useEditorStore((s) => s.setMusic);
  const subtitleSegments = useEditorStore((s) => s.subtitleSegments);
  const burnInSubtitlesOnExport = useEditorStore((s) => s.burnInSubtitlesOnExport);
  const setSubtitleSegments = useEditorStore((s) => s.setSubtitleSegments);
  const setSubtitleAnchorClipId = useEditorStore((s) => s.setSubtitleAnchorClipId);
  const setBurnInSubtitlesOnExport = useEditorStore(
    (s) => s.setBurnInSubtitlesOnExport,
  );

  const [overlayText, setOverlayText] = useState('Your title');
  const [playhead, setPlayhead] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);

  const selected = useMemo(
    () => clips.find((x) => x.id === selectedId) ?? clips[0],
    [clips, selectedId],
  );

  const pickBackgroundMusic = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    setMusic({
      id: uuidv4(),
      uri: res.assets[0].uri,
      volume: 0.55,
      startSec: 0,
      trimStartSec: 0,
      trimEndSec: 300,
    });
  };

  const saveProject = useCallback(() => {
    if (!projectId) {
      Alert.alert('Save', 'Create a project by importing a video first.');
      return;
    }
    const payload = toPayload();
    const prev = useProjectStore.getState().getById(projectId);
    const doc: EditorProject = {
      id: projectId,
      createdAt: prev?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      ...payload,
      name: projectName,
    };
    upsertProject(doc);
    Alert.alert('Saved', 'Project stored on device.');
  }, [projectId, projectName, toPayload, upsertProject]);

  const onMove = (id: string, dir: -1 | 1) => {
    const order = clips.map((x) => x.id);
    const idx = order.indexOf(id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[idx], next[j]] = [next[j], next[idx]];
    reorderClips(next);
  };

  const trimMax = selected
    ? Math.max(0.5, selected.sourceDurationSec)
    : 1;

  const generateAiSubtitles = async () => {
    if (!selected) {
      Alert.alert('Subtitles', 'Select a clip first.');
      return;
    }
    setAiBusy(true);
    try {
      const dur = Math.max(1, selected.trimEndSec - selected.trimStartSec);
      const { result, meta } = await transcribeForSubtitles(selected.uri, dur);
      const mapped = mapWhisperSegmentsToExportTimeline(
        clips,
        selected.id,
        result.segments,
      );
      setSubtitleSegments(mapped);
      setSubtitleAnchorClipId(selected.id);
      Alert.alert(
        meta.usedMock ? 'Subtitles (mock)' : 'Subtitles ready',
        meta.usedMock
          ? 'Add EXPO_PUBLIC_OPENAI_API_KEY for real Whisper. Timelines are aligned for export.'
          : `Captured ${mapped.length} cue(s). Enable burn-in on export to bake into the MP4.`,
      );
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <Screen scroll edges={['top', 'left', 'right', 'bottom']}>
      <LoadingOverlay visible={aiBusy} message="Transcribing with Whisper…" />
      <ScrollView contentContainerStyle={styles.pad}>
        <View style={styles.toolbar}>
          <AppButton
            title="Undo"
            variant="ghost"
            onPress={undo}
            icon={<Ionicons name="arrow-undo" size={18} color={c.accent} />}
          />
          <AppButton
            title="Redo"
            variant="ghost"
            onPress={redo}
            icon={<Ionicons name="arrow-redo" size={18} color={c.accent} />}
          />
        </View>

        <TextInput
          value={projectName}
          onChangeText={setProjectMeta}
          placeholder="Project title"
          placeholderTextColor={c.textMuted}
          style={[
            styles.titleInput,
            { color: c.text, borderColor: c.border, backgroundColor: c.surface },
          ]}
        />

        <Text style={[styles.hint, { color: c.textMuted }]}>
          FFmpeg native: {isFfmpegAvailable() ? 'available' : 'fallback (dev client build recommended)'}
        </Text>

        {selected ? (
          <>
            <VideoPreview uri={selected.uri} height={220} />
            <Text style={[styles.caption, { color: c.textMuted }]}>
              Selected clip — trim & speed
            </Text>
            <Text style={{ color: c.text }}>
              Trim start: {selected.trimStartSec.toFixed(2)}s / end:{' '}
              {selected.trimEndSec.toFixed(2)}s
            </Text>
            <Text style={{ color: c.textMuted, marginBottom: 8 }}>
              Playhead (split): {playhead.toFixed(2)}s
            </Text>
            <Slider
              minimumValue={0}
              maximumValue={Math.max(0.1, selected.trimEndSec - 0.1)}
              value={playhead}
              onValueChange={setPlayhead}
              minimumTrackTintColor={c.accent}
              maximumTrackTintColor={c.border}
              thumbTintColor={c.accent}
            />
            <Text style={{ color: c.textMuted, marginTop: 8 }}>Trim start</Text>
            <Slider
              minimumValue={0}
              maximumValue={Math.min(selected.trimEndSec - 0.2, trimMax - 0.2)}
              value={selected.trimStartSec}
              onSlidingComplete={(v) =>
                updateClip(selected.id, {
                  trimStartSec: v,
                  trimEndSec: Math.max(v + 0.2, selected.trimEndSec),
                })
              }
              minimumTrackTintColor={c.accent}
              maximumTrackTintColor={c.border}
              thumbTintColor={c.accent}
            />
            <Text style={{ color: c.textMuted, marginTop: 8 }}>Trim end</Text>
            <Slider
              minimumValue={selected.trimStartSec + 0.2}
              maximumValue={trimMax}
              value={selected.trimEndSec}
              onSlidingComplete={(v) =>
                updateClip(selected.id, { trimEndSec: v })
              }
              minimumTrackTintColor={c.accent}
              maximumTrackTintColor={c.border}
              thumbTintColor={c.accent}
            />
            <Text style={{ color: c.textMuted, marginTop: 8 }}>Speed</Text>
            <View style={styles.speedRow}>
              {[0.5, 1, 1.5, 2].map((s) => (
                <AppButton
                  key={s}
                  variant={selected.speed === s ? 'primary' : 'ghost'}
                  title={`${s}x`}
                  onPress={() => updateClip(selected.id, { speed: s })}
                />
              ))}
            </View>
            <AppButton
              title="Split at playhead"
              variant="ghost"
              onPress={() => splitAt(selected.id, playhead)}
            />
          </>
        ) : (
          <Text style={{ color: c.textMuted }}>No clip — import from the previous tab.</Text>
        )}

        <View style={{ height: 20 }} />
        <Text style={[styles.section, { color: c.text }]}>AI subtitles</Text>
        <Text style={[styles.subHint, { color: c.textMuted }]}>
          Whisper transcribes the selected clip. Cues are mapped to the exported
          timeline (trim + clip order). Burn-in uses FFmpeg on a dev build.
        </Text>
        <AppButton
          title="Generate subtitles (Whisper)"
          variant="ghost"
          onPress={generateAiSubtitles}
          disabled={!selected || aiBusy}
        />
        <Text style={{ color: c.textMuted, marginTop: 8, fontSize: 13 }}>
          Cues: {subtitleSegments.length}
        </Text>
        <View style={styles.rowBetween}>
          <Text style={{ color: c.text, flex: 1 }}>
            Burn subtitles into exported MP4
          </Text>
          <Switch
            value={burnInSubtitlesOnExport}
            onValueChange={setBurnInSubtitlesOnExport}
            trackColor={{ false: c.border, true: c.accentMuted }}
            thumbColor={c.surface}
          />
        </View>
        <AppButton
          title="Clear subtitles"
          variant="ghost"
          onPress={() => {
            setSubtitleSegments([]);
            setSubtitleAnchorClipId(null);
          }}
        />

        <View style={{ height: 16 }} />
        <Text style={[styles.section, { color: c.text }]}>Background music</Text>
        <Text style={{ color: c.textMuted, marginBottom: 8, fontSize: 13 }}>
          {musicTrack
            ? `Loaded: ${musicTrack.uri.slice(-40)}`
            : 'Optional — muxed into export in a future FFmpeg pass.'}
        </Text>
        <AppButton
          title="Pick audio file"
          variant="ghost"
          onPress={pickBackgroundMusic}
        />
        <AppButton
          title="Clear music"
          variant="ghost"
          onPress={() => setMusic(null)}
        />

        <View style={{ height: 16 }} />
        <Text style={[styles.section, { color: c.text }]}>Transitions</Text>
        <Text style={{ color: c.textMuted, marginBottom: 8, fontSize: 13 }}>
          Default: fade between clips (extend `exportService` with xfade).
        </Text>

        <View style={{ height: 16 }} />
        <TimelineStrip
          clips={clips}
          selectedId={selectedId}
          onSelect={setSelectedClip}
          onMove={onMove}
        />

        <View style={{ height: 24 }} />
        <Text style={[styles.section, { color: c.text }]}>Color</Text>
        <Slider
          minimumValue={-1}
          maximumValue={1}
          value={filters.brightness}
          onSlidingComplete={(v) => setFilters({ brightness: v })}
          minimumTrackTintColor={c.accent}
          maximumTrackTintColor={c.border}
        />
        <Text style={{ color: c.textMuted }}>Brightness</Text>
        <Slider
          minimumValue={-1}
          maximumValue={1}
          value={filters.contrast}
          onSlidingComplete={(v) => setFilters({ contrast: v })}
          minimumTrackTintColor={c.accent}
          maximumTrackTintColor={c.border}
        />
        <Text style={{ color: c.textMuted }}>Contrast</Text>
        <Slider
          minimumValue={-1}
          maximumValue={1}
          value={filters.saturation}
          onSlidingComplete={(v) => setFilters({ saturation: v })}
          minimumTrackTintColor={c.accent}
          maximumTrackTintColor={c.border}
        />
        <Text style={{ color: c.textMuted }}>Saturation</Text>

        <View style={{ height: 16 }} />
        <Text style={[styles.section, { color: c.text }]}>Text overlay</Text>
        <TextInput
          value={overlayText}
          onChangeText={setOverlayText}
          style={[
            styles.input,
            { color: c.text, borderColor: c.border, backgroundColor: c.surface },
          ]}
        />
        <AppButton
          title="Add overlay (timeline)"
          variant="ghost"
          onPress={() => {
            if (!selected) return;
            useEditorStore.getState().addTextOverlay({
              text: overlayText,
              startSec: selected.trimStartSec,
              endSec: selected.trimEndSec,
              x: 0.1,
              y: 0.1,
              fontSize: 28,
              color: '#ffffff',
            });
            Alert.alert('Overlay', 'Stored for export pipeline (drawtext filter extension).');
          }}
        />

        <View style={{ height: 20 }} />
        <AppButton title="Save project" onPress={saveProject} />
        <View style={{ height: 12 }} />
        <AppButton
          title="Export"
          onPress={() => navigation.navigate('Export', {})}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16, paddingBottom: 40 },
  toolbar: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  titleInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  hint: { fontSize: 12, marginBottom: 12 },
  caption: { marginTop: 12, marginBottom: 4, fontSize: 13 },
  speedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    marginBottom: 8,
  },
  section: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  subHint: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
});
