import type { AiCaptionSegment, TimelineClip } from '@/types';
import { effectiveClipDuration } from '@/utils/time';

/**
 * Maps Whisper segments (times in **source file** seconds) onto the **exported**
 * timeline: cumulative offset for clips before the anchor + trim window on the anchor clip.
 */
export function mapWhisperSegmentsToExportTimeline(
  clips: TimelineClip[],
  anchorClipId: string,
  segments: AiCaptionSegment[],
): AiCaptionSegment[] {
  const idx = clips.findIndex((c) => c.id === anchorClipId);
  if (idx < 0 || segments.length === 0) return [];

  let cum = 0;
  for (let i = 0; i < idx; i++) {
    cum += effectiveClipDuration(clips[i]);
  }

  const anchor = clips[idx];
  const t0 = anchor.trimStartSec;
  const t1 = anchor.trimEndSec;

  const out: AiCaptionSegment[] = [];
  for (const seg of segments) {
    const s = Math.max(seg.startSec, t0);
    const e = Math.min(seg.endSec, t1);
    if (e - s < 0.05) continue;
    out.push({
      startSec: cum + (s - t0),
      endSec: cum + (e - t0),
      text: seg.text,
    });
  }
  return out;
}
