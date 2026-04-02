import { useState, type ReactNode } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';

import { AppButton } from '@/components/AppButton';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { Screen } from '@/components/Screen';
import { useThemeColors } from '@/hooks/useThemeColors';
import { useEditorStore } from '@/store/useEditorStore';
import {
  aiStylePreview,
  buildSrt,
  detectScenes,
  suggestMusic,
  summarizeHighlights,
  synthesizeVoiceover,
  transcribeWithWhisper,
} from '@/services/ai/aiService';

export function AIToolsScreen() {
  const c = useThemeColors();
  const clips = useEditorStore((s) => s.clips);
  const firstUri = clips[0]?.uri;
  const duration = clips[0]
    ? Math.max(1, clips[0].trimEndSec - clips[0].trimStartSec)
    : 60;

  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState('');
  const [mood, setMood] = useState('energetic');

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setLog('');
    try {
      await fn();
    } catch (e) {
      Alert.alert(label, e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll>
      <LoadingOverlay visible={busy} message="Running AI pipeline…" />
      <Text style={[styles.title, { color: c.text }]}>AI tools</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>
        Uses OpenAI when `EXPO_PUBLIC_OPENAI_API_KEY` is set; otherwise returns
        deterministic mocks so the UI always works offline.
      </Text>

      <View style={{ height: 16 }} />
      <ToolCard title="Speech → captions" c={c}>
        <AppButton
          title="Transcribe first clip"
          onPress={() =>
            run('Captions', async () => {
              if (!firstUri) {
                Alert.alert('Import a video on the Editor tab first.');
                return;
              }
              const { result, meta } = await transcribeWithWhisper(
                firstUri,
                duration,
              );
              const srt = buildSrt(result.segments);
              setLog(
                `${meta.usedMock ? '[mock] ' : ''}${meta.message ?? ''}\n\n${srt}`,
              );
            })
          }
        />
      </ToolCard>

      <ToolCard title="Highlight summary" c={c}>
        <AppButton
          title="Summarize transcript"
          onPress={() =>
            run('Highlights', async () => {
              const { highlights, meta } = await summarizeHighlights(
                log || 'Sample transcript for demo purposes.',
                duration,
              );
              setLog(
                `${meta.usedMock ? '[mock] ' : ''}${JSON.stringify(highlights, null, 2)}`,
              );
            })
          }
        />
      </ToolCard>

      <ToolCard title="Scene detection" c={c}>
        <AppButton
          title="Detect scenes"
          onPress={() =>
            run('Scenes', async () => {
              const { scenes, meta } = await detectScenes(duration);
              setLog(
                `${meta.usedMock ? '[mock] ' : ''}${JSON.stringify(scenes, null, 2)}`,
              );
            })
          }
        />
      </ToolCard>

      <ToolCard title="Smart music" c={c}>
        <TextInput
          value={mood}
          onChangeText={setMood}
          style={[
            styles.input,
            { color: c.text, borderColor: c.border, backgroundColor: c.surface },
          ]}
        />
        <AppButton
          title="Suggest tracks"
          onPress={() =>
            run('Music', async () => {
              const { suggestions, meta } = await suggestMusic(mood);
              setLog(
                `${meta.usedMock ? '[mock] ' : ''}${JSON.stringify(suggestions, null, 2)}`,
              );
            })
          }
        />
      </ToolCard>

      <ToolCard title="Voiceover (TTS)" c={c}>
        <AppButton
          title="Synthesize line"
          onPress={() =>
            run('TTS', async () => {
              const { uri, meta } = await synthesizeVoiceover(
                'This is an AI voiceover line for your edit.',
              );
              if (uri) {
                setLog(`Audio: ${uri}`);
              } else {
                Speech.speak('This is an AI voiceover line for your edit.');
                setLog(
                  meta.usedMock
                    ? 'Used Expo Speech (no OpenAI TTS key).'
                    : meta.message ?? '',
                );
              }
            })
          }
        />
      </ToolCard>

      <ToolCard title="AI-style filter (FFmpeg preset)" c={c}>
        <AppButton
          title="Apply “enhance” preset"
          onPress={() =>
            run('Filter', async () => {
              if (!firstUri) {
                Alert.alert('Import a video first.');
                return;
              }
              const { outputUri, meta } = await aiStylePreview(firstUri, 'enhance');
              setLog(`${meta.message ?? ''}\n${outputUri}`);
            })
          }
        />
      </ToolCard>

      <View style={{ height: 12 }} />
      <AppButton
        variant="ghost"
        title="Copy output to clipboard"
        onPress={async () => {
          await Clipboard.setStringAsync(log);
          Alert.alert('Copied');
        }}
      />

      {log ? (
        <ScrollView style={{ maxHeight: 220, marginTop: 16 }}>
          <Text style={{ color: c.textMuted, fontSize: 12 }}>{log}</Text>
        </ScrollView>
      ) : null}
    </Screen>
  );
}

function ToolCard({
  title,
  children,
  c,
}: {
  title: string;
  children: ReactNode;
  c: ReturnType<typeof useThemeColors>;
}) {
  return (
    <View
      style={[
        styles.card,
        { borderColor: c.border, backgroundColor: c.surface },
      ]}
    >
      <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    gap: 10,
  },
  cardTitle: { fontWeight: '700', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
});
