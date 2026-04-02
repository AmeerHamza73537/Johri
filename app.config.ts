import type { ExpoConfig } from 'expo/config';

/**
 * Expo app config. `EXPO_PUBLIC_*` vars from `.env` are embedded at build time.
 * Never commit real API keys; use `.env` locally and EAS secrets in CI.
 */
const appConfig: ExpoConfig = {
  name: 'AI Video Editor',
  slug: 'ai-video-editor',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0b0b0f',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.aivideoeditor.app',
    infoPlist: {
      NSPhotoLibraryUsageDescription:
        'Allow AI Video Editor to access your library to import and export videos.',
      NSMicrophoneUsageDescription:
        'Allow AI Video Editor to record audio for voiceover when you choose to.',
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#0b0b0f',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    package: 'com.aivideoeditor.app',
    permissions: [
      'READ_MEDIA_VIDEO',
      'READ_MEDIA_IMAGES',
      'READ_EXTERNAL_STORAGE',
      'WRITE_EXTERNAL_STORAGE',
      'RECORD_AUDIO',
    ],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-dev-client',
    [
      'expo-image-picker',
      {
        photosPermission:
          'Allow AI Video Editor to access your photos to import videos.',
        cameraPermission:
          'Allow AI Video Editor to use the camera to record videos.',
      },
    ],
    [
      'expo-media-library',
      {
        photosPermission:
          'Allow AI Video Editor to save exported videos to your library.',
        savePhotosPermission:
          'Allow AI Video Editor to save exported videos to your library.',
        isAccessMediaLocationEnabled: true,
      },
    ],
  ],
  extra: {
    // OpenAI (Whisper / GPT / TTS)
    openaiApiKey: process.env.EXPO_PUBLIC_OPENAI_API_KEY ?? '',
    openaiApiBase: process.env.EXPO_PUBLIC_OPENAI_API_BASE ?? '',
    whisperModel: process.env.EXPO_PUBLIC_OPENAI_WHISPER_MODEL ?? '',
    replicateApiToken: process.env.EXPO_PUBLIC_REPLICATE_API_TOKEN ?? '',
    // Optional STT providers (names only — implement fetch in aiService if you use them)
    assemblyAiApiKey: process.env.EXPO_PUBLIC_ASSEMBLYAI_API_KEY ?? '',
    deepgramApiKey: process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY ?? '',
    // FFmpeg encode defaults (no secret; tuning only)
    ffmpegVideoPreset: process.env.EXPO_PUBLIC_FFMPEG_VIDEO_PRESET ?? '',
    ffmpegVideoCrf: process.env.EXPO_PUBLIC_FFMPEG_VIDEO_CRF ?? '',
    ffmpegAudioBitrate: process.env.EXPO_PUBLIC_FFMPEG_AUDIO_BITRATE ?? '',
  },
};

export default appConfig;
