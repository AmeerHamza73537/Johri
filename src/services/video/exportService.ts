import * as FileSystem from 'expo-file-system/legacy';

import { buildSrt } from '@/services/ai/aiService';
import type { EditorProject } from '@/types';

import {
  applyColorFilters,
  burnInSubtitles,
  mergeVideos,
  trimVideo,
} from './ffmpegService';

/**
 * Exports the timeline: trim each clip span, merge in order, apply color grade,
 * optionally burn AI subtitles (SRT) into the video via FFmpeg.
 */
export async function exportEditorProject(project: EditorProject): Promise<string> {
  const { clips, filters } = project;
  if (clips.length === 0) {
    throw new Error('No clips to export');
  }

  const pieces: string[] = [];
  for (const clip of clips) {
    const span = Math.max(0.1, clip.trimEndSec - clip.trimStartSec);
    /** Real-time segment; speed is preview-only in this MVP (extend FFmpeg with `setpts`/`atempo`). */
    const trimmed = await trimVideo(clip.uri, clip.trimStartSec, span);
    pieces.push(trimmed);
  }

  const merged = await mergeVideos(pieces);
  let graded = await applyColorFilters(merged, filters);

  if (
    project.burnInSubtitlesOnExport &&
    project.subtitleSegments &&
    project.subtitleSegments.length > 0
  ) {
    const srt = buildSrt(project.subtitleSegments);
    const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
    const srtPath = `${base}export_subs_${Date.now()}.srt`;
    await FileSystem.writeAsStringAsync(srtPath, srt, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    graded = await burnInSubtitles(graded, srtPath);
  }

  return graded;
}
