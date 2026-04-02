import * as FileSystem from 'expo-file-system/legacy';

import { getExtra } from '@/services/config/env';
import type { ColorFilters } from '@/types';

/** Video encode tuning from `EXPO_PUBLIC_FFMPEG_*` (see `.env.example`). */
export function getFfmpegEncodeParams(): {
  preset: string;
  crf: string;
  audioBitrate: string;
} {
  const e = getExtra();
  return {
    preset: e.ffmpegVideoPreset || 'veryfast',
    crf: e.ffmpegVideoCrf || '23',
    audioBitrate: e.ffmpegAudioBitrate || '128k',
  };
}

/** FFmpeg `subtitles=` filter path escaping (forward slashes + `\\:` for drive letters). */
function subtitlesFilterArg(fsPath: string): string {
  const unix = toFsPath(fsPath).replace(/\\/g, '/');
  return unix.replace(/:/g, '\\:');
}

type FFmpegModule = {
  FFmpegKit: {
    executeAsync: (cmd: string) => Promise<{
      getReturnCode: () => Promise<unknown>;
      getLogsAsString: () => Promise<string>;
    }>;
  };
  ReturnCode: {
    isSuccess: (code: unknown) => boolean;
  };
};

let cached: FFmpegModule | null | undefined;

/** Lazy-load native module so Expo Go / web do not crash. */
function getFFmpeg(): FFmpegModule | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('ffmpeg-kit-react-native') as FFmpegModule;
  } catch {
    cached = null;
  }
  return cached;
}

function escapePath(p: string): string {
  return p.replace(/'/g, "'\\''");
}

/** FFmpeg expects a plain filesystem path on native targets. */
function toFsPath(uri: string): string {
  return uri.startsWith('file://') ? uri.replace('file://', '') : uri;
}

async function ensureLocalPath(uri: string): Promise<string> {
  if (uri.startsWith('content://') || uri.startsWith('ph://')) {
    const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
    const target = `${base}ffmpeg_in_${Date.now()}.mp4`;
    await FileSystem.copyAsync({ from: uri, to: target });
    return toFsPath(target);
  }
  return toFsPath(uri);
}

export type FfmpegProgress = { ratio: number };

/**
 * Runs FFmpeg; on failure or when native module is missing, copies input to output path (preview fallback).
 */
export async function runFfmpeg(
  command: string,
  inputUri: string,
): Promise<string> {
  const mod = getFFmpeg();
  const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const outPath = `${base}ffmpeg_out_${Date.now()}.mp4`;
  const out = escapePath(toFsPath(outPath));

  if (!mod) {
    await FileSystem.copyAsync({ from: inputUri, to: outPath });
    return outPath;
  }

  const { FFmpegKit, ReturnCode } = mod;
  const localIn = await ensureLocalPath(inputUri);
  const full = command
    .replace(/\$IN/g, escapePath(localIn))
    .replace(/\$OUT/g, out);

  const session = await FFmpegKit.executeAsync(full);
  const code = await session.getReturnCode();
  if (ReturnCode.isSuccess(code)) {
    return outPath;
  }
  const logs = await session.getLogsAsString();
  console.warn('[ffmpeg]', logs);
  await FileSystem.copyAsync({ from: inputUri, to: outPath });
  return outPath;
}

/** Trims one clip (re-encode for broad device support). */
export async function trimVideo(
  inputUri: string,
  startSec: number,
  durationSec: number,
): Promise<string> {
  const { preset, crf, audioBitrate } = getFfmpegEncodeParams();
  const cmd = `-y -ss ${startSec.toFixed(3)} -i $IN -t ${durationSec.toFixed(3)} -c:v libx264 -preset ${preset} -crf ${crf} -c:a aac -b:a ${audioBitrate} $OUT`;
  return runFfmpeg(cmd, inputUri);
}

/** Concatenate multiple videos (re-encode if copy fails). */
export async function mergeVideos(uris: string[]): Promise<string> {
  if (uris.length === 0) throw new Error('No inputs');
  if (uris.length === 1) return uris[0];

  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const outPath = `${baseDir}merged_${Date.now()}.mp4`;
  const mod = getFFmpeg();
  if (!mod) {
    return uris[0];
  }

  const listPath = `${baseDir}concat_${Date.now()}.txt`;
  const normalized = await Promise.all(uris.map((u) => ensureLocalPath(u)));
  const lines = normalized.map((u) => `file '${escapePath(u)}'`).join('\n');
  await FileSystem.writeAsStringAsync(listPath, lines);

  const { preset, crf, audioBitrate } = getFfmpegEncodeParams();
  const { FFmpegKit, ReturnCode } = mod;
  const cmd = `-y -f concat -safe 0 -i ${escapePath(toFsPath(listPath))} -c:v libx264 -preset ${preset} -crf ${crf} -c:a aac -b:a ${audioBitrate} ${escapePath(toFsPath(outPath))}`;
  const session = await FFmpegKit.executeAsync(cmd);
  const code = await session.getReturnCode();
  if (ReturnCode.isSuccess(code)) return outPath;
  return uris[0];
}

/** Applies eq + hue filters from editor color grading. */
export async function applyColorFilters(
  inputUri: string,
  f: ColorFilters,
): Promise<string> {
  const b = (f.brightness * 0.08).toFixed(3);
  const c = (1 + f.contrast * 0.25).toFixed(3);
  const s = (1 + f.saturation * 0.4).toFixed(3);
  const vf = `eq=brightness=${b}:contrast=${c},hue=s=${s}`;
  const cmd = `-y -i $IN -vf ${vf} -c:a copy $OUT`;
  return runFfmpeg(cmd, inputUri);
}

/** Preset looks — FFmpeg adjustments as a practical stand-in for heavy ML models. */
export async function applyPresetFilter(
  inputUri: string,
  preset: 'enhance' | 'film' | 'anime',
): Promise<string> {
  const vf =
    preset === 'enhance'
      ? 'eq=brightness=0.03:contrast=1.08:saturation=1.05'
      : preset === 'film'
        ? 'eq=saturation=0.88:contrast=1.1'
        : 'eq=saturation=1.18:contrast=1.06,hue=h=8';
  const cmd = `-y -i $IN -vf ${vf} -c:a copy $OUT`;
  return runFfmpeg(cmd, inputUri);
}

export function isFfmpegAvailable(): boolean {
  return getFFmpeg() !== null;
}

/**
 * Burns an SRT file into the video (requires libass in FFmpeg build — standard in ffmpeg-kit).
 * `srtLocalPath` must be a readable `file://` path on device.
 */
export async function burnInSubtitles(videoUri: string, srtLocalPath: string): Promise<string> {
  const { preset, crf, audioBitrate } = getFfmpegEncodeParams();
  const sub = subtitlesFilterArg(srtLocalPath);
  const vf = `subtitles='${sub}'`;
  const cmd = `-y -i $IN -vf ${vf} -c:v libx264 -preset ${preset} -crf ${crf} -c:a aac -b:a ${audioBitrate} $OUT`;
  return runFfmpeg(cmd, videoUri);
}
