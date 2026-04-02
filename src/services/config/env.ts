import Constants from 'expo-constants';

/**
 * **Where to put keys:** create `ai-video-editor/.env` (copy `.env.example`) with `EXPO_PUBLIC_*` vars.
 * They load from `process.env` in `app.config.ts` → `extra`, then here via `Constants.expoConfig.extra`.
 * Restart Metro after editing `.env`.
 */
export type AppExtra = {
  openaiApiKey: string;
  openaiApiBase: string;
  whisperModel: string;
  replicateApiToken: string;
  /** Optional alternate speech-to-text (wire in aiService when needed). */
  assemblyAiApiKey: string;
  deepgramApiKey: string;
  /** FFmpeg tuning (used in ffmpegService for encode + burn-in). */
  ffmpegVideoPreset: string;
  ffmpegVideoCrf: string;
  ffmpegAudioBitrate: string;
};

/** Typed access to `app.config` extra + public env keys. */
export function getExtra(): AppExtra {
  const extra = Constants.expoConfig?.extra as Partial<AppExtra> | undefined;
  return {
    openaiApiKey: extra?.openaiApiKey?.trim() ?? '',
    openaiApiBase:
      extra?.openaiApiBase?.trim() || 'https://api.openai.com/v1',
    whisperModel: extra?.whisperModel?.trim() || 'whisper-1',
    replicateApiToken: extra?.replicateApiToken?.trim() ?? '',
    assemblyAiApiKey: extra?.assemblyAiApiKey?.trim() ?? '',
    deepgramApiKey: extra?.deepgramApiKey?.trim() ?? '',
    ffmpegVideoPreset: extra?.ffmpegVideoPreset?.trim() || 'veryfast',
    ffmpegVideoCrf: extra?.ffmpegVideoCrf?.trim() || '23',
    ffmpegAudioBitrate: extra?.ffmpegAudioBitrate?.trim() || '128k',
  };
}
