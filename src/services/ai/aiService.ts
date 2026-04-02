import * as FileSystem from 'expo-file-system/legacy';

import { getExtra } from '@/services/config/env';
import { applyPresetFilter } from '@/services/video/ffmpegService';
import type {
  AiCaptionSegment,
  AiHighlightSegment,
  MusicSuggestion,
} from '@/types';

/** Base64 encode without Node `Buffer` (Hermes-safe). */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const sub = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...sub);
  }
  const btoaFn = globalThis.btoa as ((s: string) => string) | undefined;
  if (!btoaFn) {
    throw new Error('btoa not available in this runtime');
  }
  return btoaFn(binary);
}

/** Uses `EXPO_PUBLIC_OPENAI_API_BASE` or `https://api.openai.com/v1`. */
function openAiBase(): string {
  const b = getExtra().openaiApiBase || 'https://api.openai.com/v1';
  return b.replace(/\/$/, '');
}

export type TranscribeResult = {
  text: string;
  segments: AiCaptionSegment[];
};

/** When true, APIs are unavailable or failed — UI should show mock notice. */
export type AiRunMeta = { usedMock: boolean; message?: string };

function mockTranscribe(durationHintSec: number): TranscribeResult {
  const d = Math.max(8, durationHintSec);
  const segments: AiCaptionSegment[] = [
    { startSec: 0, endSec: d * 0.25, text: 'Welcome to your AI-assisted edit.' },
    { startSec: d * 0.25, endSec: d * 0.5, text: 'This caption is a local mock.' },
    { startSec: d * 0.5, endSec: d * 0.75, text: 'Add OPENAI key for Whisper + GPT features.' },
    { startSec: d * 0.75, endSec: d, text: 'Export uses FFmpeg on device builds.' },
  ];
  return {
    text: segments.map((s) => s.text).join(' '),
    segments,
  };
}

function mockHighlights(durationSec: number): AiHighlightSegment[] {
  const d = Math.max(10, durationSec);
  return [
    { startSec: 0, endSec: Math.min(4, d * 0.2), label: 'Hook' },
    { startSec: d * 0.35, endSec: d * 0.55, label: 'Main moment' },
    { startSec: d * 0.7, endSec: d, label: 'Outro' },
  ];
}

function mockScenes(durationSec: number): { startSec: number }[] {
  const d = Math.max(12, durationSec);
  return [
    { startSec: 0 },
    { startSec: d * 0.33 },
    { startSec: d * 0.66 },
  ];
}

function mockMusic(mood: string): MusicSuggestion[] {
  return [
    { id: 'm1', title: 'Neon Pulse', mood, previewUri: undefined },
    { id: 'm2', title: 'Soft Focus', mood, previewUri: undefined },
    { id: 'm3', title: 'Drive Section', mood, previewUri: undefined },
  ];
}

/**
 * Speech-to-text via OpenAI Whisper when `EXPO_PUBLIC_OPENAI_API_KEY` is set.
 * On RN, pass a file URI readable by multipart upload (local file).
 */
export async function transcribeWithWhisper(
  audioOrVideoUri: string,
  durationHintSec: number,
): Promise<{ result: TranscribeResult; meta: AiRunMeta }> {
  const { openaiApiKey } = getExtra();
  if (!openaiApiKey) {
    return { result: mockTranscribe(durationHintSec), meta: { usedMock: true } };
  }

  try {
    const fileName = audioOrVideoUri.split('/').pop() ?? 'clip.m4a';
    const form = new FormData();
    form.append('model', getExtra().whisperModel || 'whisper-1');
    form.append('response_format', 'verbose_json');
    form.append('file', {
      uri: audioOrVideoUri,
      name: fileName,
      type: 'audio/mp4',
    } as unknown as Blob);

    const res = await fetch(`${openAiBase()}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        result: mockTranscribe(durationHintSec),
        meta: {
          usedMock: true,
          message: `Whisper failed (${res.status}): ${errText.slice(0, 120)}`,
        },
      };
    }

    const data = (await res.json()) as {
      text?: string;
      segments?: { start: number; end: number; text: string }[];
    };

    const segments: AiCaptionSegment[] = (data.segments ?? []).map((s) => ({
      startSec: s.start,
      endSec: s.end,
      text: s.text.trim(),
    }));

    return {
      result: {
        text: data.text ?? '',
        segments: segments.length
          ? segments
          : mockTranscribe(durationHintSec).segments,
      },
      meta: { usedMock: false },
    };
  } catch (e) {
    return {
      result: mockTranscribe(durationHintSec),
      meta: {
        usedMock: true,
        message: e instanceof Error ? e.message : 'Whisper request error',
      },
    };
  }
}

/** Deepgram pre-recorded (Nova); needs `EXPO_PUBLIC_DEEPGRAM_API_KEY`. */
async function transcribeWithDeepgram(
  mediaUri: string,
  durationHintSec: number,
): Promise<{ result: TranscribeResult; meta: AiRunMeta }> {
  const key = getExtra().deepgramApiKey;
  if (!key) {
    return { result: mockTranscribe(durationHintSec), meta: { usedMock: true } };
  }

  try {
    const name = mediaUri.split('/').pop() ?? 'clip.mp4';
    const form = new FormData();
    form.append('file', {
      uri: mediaUri,
      name,
      type: 'video/mp4',
    } as unknown as Blob);

    const q =
      'model=nova-2&smart_format=true&punctuate=true&utterances=true&language=en';
    const res = await fetch(`https://api.deepgram.com/v1/listen?${q}`, {
      method: 'POST',
      headers: { Authorization: `Token ${key}` },
      body: form,
    });

    if (!res.ok) {
      const t = await res.text();
      return {
        result: mockTranscribe(durationHintSec),
        meta: { usedMock: true, message: `Deepgram ${res.status}: ${t.slice(0, 160)}` },
      };
    }

    const json = (await res.json()) as {
      results?: {
        utterances?: { start: number; end: number; transcript: string }[];
        channels?: {
          alternatives?: {
            words?: { word: string; start: number; end: number }[];
            transcript?: string;
          }[];
        }[];
      };
    };

    let segments: AiCaptionSegment[] = [];
    const utterances = json.results?.utterances;
    if (utterances?.length) {
      segments = utterances.map((u) => ({
        startSec: u.start,
        endSec: u.end,
        text: u.transcript.trim(),
      }));
    } else {
      const words = json.results?.channels?.[0]?.alternatives?.[0]?.words ?? [];
      const buf: string[] = [];
      let t0 = words[0]?.start ?? 0;
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (!buf.length) t0 = w.start;
        buf.push(w.word);
        const span = w.end - t0;
        if (span >= 4 || buf.length >= 12 || i === words.length - 1) {
          segments.push({
            startSec: t0,
            endSec: w.end,
            text: buf.join(' ').trim(),
          });
          buf.length = 0;
        }
      }
    }

    const text =
      json.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ??
      segments.map((s) => s.text).join(' ');

    return {
      result: {
        text,
        segments: segments.length ? segments : mockTranscribe(durationHintSec).segments,
      },
      meta: { usedMock: false },
    };
  } catch (e) {
    return {
      result: mockTranscribe(durationHintSec),
      meta: {
        usedMock: true,
        message: e instanceof Error ? e.message : 'Deepgram error',
      },
    };
  }
}

/**
 * AssemblyAI — placeholder: upload + poll should run server-side or via Blob.
 * Set key and extend here, or proxy through your backend.
 */
async function transcribeWithAssemblyAiPlaceholder(
  durationHintSec: number,
): Promise<{ result: TranscribeResult; meta: AiRunMeta }> {
  return {
    result: mockTranscribe(durationHintSec),
    meta: {
      usedMock: true,
      message:
        'AssemblyAI key set — implement v2/upload + transcript poll in aiService, or use a backend.',
    },
  };
}

/**
 * Subtitle transcription: tries **OpenAI Whisper**, then **Deepgram**, then AssemblyAI stub.
 * Timeline UI should call this (not `transcribeWithWhisper` directly) so all keys are honored.
 */
export async function transcribeForSubtitles(
  mediaUri: string,
  durationHintSec: number,
): Promise<{ result: TranscribeResult; meta: AiRunMeta }> {
  const ex = getExtra();
  if (ex.openaiApiKey) {
    return transcribeWithWhisper(mediaUri, durationHintSec);
  }
  if (ex.deepgramApiKey) {
    return transcribeWithDeepgram(mediaUri, durationHintSec);
  }
  if (ex.assemblyAiApiKey) {
    return transcribeWithAssemblyAiPlaceholder(durationHintSec);
  }
  return {
    result: mockTranscribe(durationHintSec),
    meta: {
      usedMock: true,
      message:
        'No STT key: set EXPO_PUBLIC_OPENAI_API_KEY, EXPO_PUBLIC_DEEPGRAM_API_KEY, or wire EXPO_PUBLIC_ASSEMBLYAI_API_KEY.',
    },
  };
}

/** Summarizes transcript into highlight windows (GPT) or heuristic mock. */
export async function summarizeHighlights(
  transcript: string,
  durationSec: number,
): Promise<{ highlights: AiHighlightSegment[]; meta: AiRunMeta }> {
  const { openaiApiKey } = getExtra();
  if (!openaiApiKey || transcript.trim().length < 8) {
    return {
      highlights: mockHighlights(durationSec),
      meta: { usedMock: true },
    };
  }

  try {
    const res = await fetch(`${openAiBase()}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Return JSON: { "clips": [ { "startSec": number, "endSec": number, "label": string } ] } with 3–6 clips inside 0..duration.',
          },
          {
            role: 'user',
            content: `durationSec=${durationSec}\nTranscript:\n${transcript}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      return {
        highlights: mockHighlights(durationSec),
        meta: { usedMock: true, message: await res.text() },
      };
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(raw) as {
      clips?: { startSec: number; endSec: number; label: string }[];
    };
    const clips = parsed.clips ?? [];
    return {
      highlights: clips.map((c) => ({
        startSec: c.startSec,
        endSec: c.endSec,
        label: c.label,
      })),
      meta: { usedMock: false },
    };
  } catch (e) {
    return {
      highlights: mockHighlights(durationSec),
      meta: {
        usedMock: true,
        message: e instanceof Error ? e.message : 'GPT error',
      },
    };
  }
}

/** Scene cuts — heuristic mock (real scene detection needs native CV or Replicate). */
export async function detectScenes(
  durationSec: number,
): Promise<{ scenes: { startSec: number }[]; meta: AiRunMeta }> {
  return {
    scenes: mockScenes(durationSec),
    meta: { usedMock: true, message: 'Heuristic mock — plug Replicate scene model here.' },
  };
}

/** Builds SRT from caption segments. */
export function buildSrt(segments: AiCaptionSegment[]): string {
  let out = '';
  segments.forEach((seg, i) => {
    const start = formatSrtTime(seg.startSec);
    const end = formatSrtTime(seg.endSec);
    out += `${i + 1}\n${start} --> ${end}\n${seg.text}\n\n`;
  });
  return out;
}

function formatSrtTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const ms = Math.floor((s % 1) * 1000);
  const pad = (n: number, w: number) => n.toString().padStart(w, '0');
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(Math.floor(s), 2)},${pad(ms, 3)}`;
}

/** OpenAI TTS: writes MP3 to cache; falls back to expo-speech at call site. */
export async function synthesizeVoiceover(
  text: string,
): Promise<{ uri: string | null; meta: AiRunMeta }> {
  const { openaiApiKey } = getExtra();
  if (!openaiApiKey) {
    return { uri: null, meta: { usedMock: true } };
  }
  try {
    const res = await fetch(`${openAiBase()}/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice: 'alloy',
        input: text,
        format: 'mp3',
      }),
    });
    if (!res.ok) {
      return { uri: null, meta: { usedMock: true, message: await res.text() } };
    }
    const buf = await res.arrayBuffer();
    const b64 = arrayBufferToBase64(buf);
    const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
    const path = `${base}tts_${Date.now()}.mp3`;
    await FileSystem.writeAsStringAsync(path, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return { uri: path, meta: { usedMock: false } };
  } catch (e) {
    return {
      uri: null,
      meta: {
        usedMock: true,
        message: e instanceof Error ? e.message : 'TTS error',
      },
    };
  }
}

/**
 * "AI filter" — real style transfer needs server GPU; we apply FFmpeg `eq` + `hue` as a stand-in.
 * Returns same URI with note when no server path is configured.
 */
export async function aiStylePreview(
  inputUri: string,
  preset: 'enhance' | 'film' | 'anime',
): Promise<{ outputUri: string; meta: AiRunMeta }> {
  const { replicateApiToken } = getExtra();
  if (replicateApiToken) {
    return {
      outputUri: inputUri,
      meta: {
        usedMock: true,
        message:
          'Replicate token set — wire a style-transfer model URL in aiService.aiStylePreview.',
      },
    };
  }

  const out = await applyPresetFilter(inputUri, preset);
  return { outputUri: out, meta: { usedMock: true } };
}

export async function suggestMusic(
  mood: string,
): Promise<{ suggestions: MusicSuggestion[]; meta: AiRunMeta }> {
  const { openaiApiKey } = getExtra();
  if (!openaiApiKey) {
    return { suggestions: mockMusic(mood), meta: { usedMock: true } };
  }

  try {
    const res = await fetch(`${openAiBase()}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Return JSON { "tracks": [ { "id": string, "title": string, "mood": string } ] } with 5 items.',
          },
          { role: 'user', content: `Suggest royalty-free style track names for mood: ${mood}` },
        ],
      }),
    });
    if (!res.ok) {
      return { suggestions: mockMusic(mood), meta: { usedMock: true } };
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(raw) as {
      tracks?: { id: string; title: string; mood: string }[];
    };
    const tracks = parsed.tracks ?? [];
    return {
      suggestions: tracks.map((t) => ({
        id: t.id,
        title: t.title,
        mood: t.mood,
      })),
      meta: { usedMock: false },
    };
  } catch {
    return { suggestions: mockMusic(mood), meta: { usedMock: true } };
  }
}
