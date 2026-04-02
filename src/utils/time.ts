/** Formats seconds as mm:ss.cc for timeline UI. */
export function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.00';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

/** Effective duration of a clip after trim and speed. */
export function effectiveClipDuration(clip: {
  trimStartSec: number;
  trimEndSec: number;
  speed: number;
}): number {
  const span = Math.max(0, clip.trimEndSec - clip.trimStartSec);
  if (clip.speed <= 0) return span;
  return span / clip.speed;
}
