# Johri

Johri is an AI-assisted mobile video editing application built with React Native (Expo + TypeScript).  
It combines a modern editing workflow with conversational AI controls so users can import videos, preview changes, apply edits, and export final content from a single app.

## Overview

Johri is designed around three core goals:

- **Fast mobile editing** with trim, split, speed, filters, overlays, and project persistence.
- **AI-first interaction** through a chat-based editor that translates user prompts into edit actions.
- **Practical export pipeline** using FFmpeg-based processing (with safe runtime fallbacks where native processing is unavailable).

## Key Features

- Chat-driven edit planning (`trim`, `split`, `speed`, `filters`, subtitles intent).
- Import flow with device video listing and manual media picker fallback.
- Video preview support in editor workflows.
- Subtitle generation pipeline with timeline mapping and optional burn-in on export.
- Project save/load with local persistence (`zustand` + `AsyncStorage`).
- Export/share flow for generated outputs.

## Tech Stack

- React Native + Expo (TypeScript, strict mode)
- React Navigation
- Zustand state management
- Expo Media modules (Image Picker / Media Library / File System / Sharing)
- AI service layer (OpenAI-compatible + provider fallbacks)
- FFmpeg-oriented processing service abstraction

## Getting Started

### Prerequisites

- Node.js 20+
- npm
- Android Studio / Xcode (for native builds)

### Install

```bash
cd ai-video-editor
npm install
```

### Environment

```bash
copy .env.example .env
```

Configure only what you need. See `.env.example` for complete variables.

Common variables:

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_OPENAI_API_KEY` | AI chat planning, Whisper captions, TTS |
| `EXPO_PUBLIC_OPENAI_API_BASE` | Optional OpenAI-compatible base URL |
| `EXPO_PUBLIC_OPENAI_WHISPER_MODEL` | Whisper model ID (for STT) |
| `EXPO_PUBLIC_DEEPGRAM_API_KEY` | Optional alternate speech-to-text |
| `EXPO_PUBLIC_REPLICATE_API_TOKEN` | Optional model provider integrations |
| `EXPO_PUBLIC_AI_BACKEND_URL` | Optional backend endpoint for edit planning |
| `EXPO_PUBLIC_FFMPEG_VIDEO_PRESET` | FFmpeg encode preset |
| `EXPO_PUBLIC_FFMPEG_VIDEO_CRF` | FFmpeg quality factor |
| `EXPO_PUBLIC_FFMPEG_AUDIO_BITRATE` | FFmpeg audio bitrate |

> Note: `EXPO_PUBLIC_*` variables are bundled into the client app. For production security, route sensitive AI requests through your backend.

### Run

```bash
npx expo start --clear
```

## Native Build Notes

Some advanced video processing paths require native runtime support and may not fully work in Expo Go on all Android versions.

Use a development build for full native behavior:

```bash
npx expo prebuild
npx expo run:android
# or
npx expo run:ios
```

## Project Structure

- `src/screens` — Home, import, chat editor, export, projects
- `src/navigation` — tab + stack navigation
- `src/services/ai` — AI adapters and chat edit planning
- `src/services/video` — media import/export and processing helpers
- `src/store` — editor/project/theme state
- `src/components` — reusable UI primitives and preview components

## Current Scope and Roadmap

Current implementation focuses on mobile-first editing + AI orchestration.  
Recommended next phase for production:

- Backend job pipeline for heavy processing (render queue + storage + status updates)
- Secure server-side AI key handling
- Rich timeline UX (waveforms, transitions, multi-track controls)
- End-to-end tests and analytics instrumentation

## License

This project is currently private/internal. Add your preferred license before public distribution.
