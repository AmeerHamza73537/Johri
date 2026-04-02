# AI Video Editor

Production-oriented React Native (Expo) app: timeline editing, FFmpeg-based export, modular AI services (OpenAI when configured, deterministic mocks offline), Zustand persistence, and a CapCut-style dark UI.

## Requirements

- Node.js 20+
- For **Expo Go**: UI, persistence, and AI mocks work; **FFmpeg native code is not in Expo Go** — export falls back to copying files so you can still test flows.
- For **full video processing**: create a **development build** (`expo-dev-client` is included).

## Setup

```bash
cd ai-video-editor
npm install
```

Copy environment template and add keys (optional):

```bash
copy .env.example .env
```

See `.env.example` for all variables. Common ones:

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_OPENAI_API_KEY` | Whisper captions, GPT, TTS |
| `EXPO_PUBLIC_OPENAI_API_BASE` | Optional API base (default `https://api.openai.com/v1`) |
| `EXPO_PUBLIC_OPENAI_WHISPER_MODEL` | e.g. `whisper-1` |
| `EXPO_PUBLIC_REPLICATE_API_TOKEN` | Optional GPU models |
| `EXPO_PUBLIC_ASSEMBLYAI_API_KEY` | Placeholder for alternate STT (wire in `aiService`) |
| `EXPO_PUBLIC_DEEPGRAM_API_KEY` | Placeholder for alternate STT |
| `EXPO_PUBLIC_FFMPEG_VIDEO_PRESET` | libx264 preset (e.g. `veryfast`) |
| `EXPO_PUBLIC_FFMPEG_VIDEO_CRF` | Quality (e.g. `23`) |
| `EXPO_PUBLIC_FFMPEG_AUDIO_BITRATE` | AAC bitrate (e.g. `128k`) |

Keys are embedded in the client bundle — for production, proxy through your backend.

Start Metro:

```bash
npx expo start
```

Then press `i` / `a` for simulator or scan the QR code with Expo Go.

## Native build (FFmpeg Kit)

`ffmpeg-kit-react-native` requires native code. After installing dependencies:

```bash
npx expo prebuild
npx expo run:android
# or
npx expo run:ios
```

Use a physical device or emulator with enough storage for temp transcodes.

## Project layout

- `src/screens` — Home, Editor stack (Import, Timeline, Export), AI Tools, Projects
- `src/store` — `useEditorStore` (timeline + undo/redo), `useProjectStore` + `useThemeStore` (AsyncStorage)
- `src/services/ai` — OpenAI + mocks (`aiService.ts`)
- `src/services/video` — FFmpeg helpers + export pipeline (`ffmpegService.ts`, `exportService.ts`)
- `src/navigation` — Bottom tabs + editor stack

## Feature notes

- **Trim + AI subtitles**: Timeline trims clips per clip; **Generate subtitles (Whisper)** maps cues onto the export timeline; enable **Burn subtitles into exported MP4** to bake them with FFmpeg.
- **Speed / music in export**: Timeline supports speed UI and music metadata; the export pipeline currently concatenates trimmed clips and applies color grade. Extend `exportService.ts` with `atempo` / audio mux when you need broadcast parity.
- **ffmpeg-kit** npm package is deprecated upstream; plan migration to maintained builds or host heavy processing server-side.

## Suggested improvements

- Server-side API for secrets and GPU style transfer; keep only session tokens on device.
- Waveform thumbnails, magnetic timeline, and `react-native-reanimated` drag reorder for clips.
- SQLite (e.g. WatermelonDB) for large libraries; background export task with progress notifications.
- E2E tests (Detox) for import → export paths.

## Monetization ideas

- **Subscriptions**: “Pro” tier for 4K export, cloud project sync, premium AI models, stock music.
- **Credits**: Pay-per-minute for Whisper / GPT / Replicate to limit API abuse.
- **Templates & packs**: One-time purchases for transitions, LUTs, and motion titles.
