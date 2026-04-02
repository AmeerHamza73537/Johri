/** Color grading (FFmpeg eq filter) applied on export. */
export type ColorFilters = {
  brightness: number;
  contrast: number;
  saturation: number;
};

export type TimelineClip = {
  id: string;
  uri: string;
  /** Full source duration in seconds (from metadata). */
  sourceDurationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  speed: number;
  trackIndex: number;
  label?: string;
};

export type TextOverlay = {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  x: number;
  y: number;
  fontSize: number;
  color: string;
};

export type TransitionBetween = {
  id: string;
  afterClipId: string;
  type: 'fade' | 'slide' | 'none';
  durationSec: number;
};

export type AudioTrack = {
  id: string;
  uri: string;
  volume: number;
  startSec: number;
  trimStartSec: number;
  trimEndSec: number;
};

export type EditorProject = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  clips: TimelineClip[];
  textOverlays: TextOverlay[];
  transitions: TransitionBetween[];
  musicTrack: AudioTrack | null;
  voiceTrack: AudioTrack | null;
  filters: ColorFilters;
  /** Timeline-aligned caption segments (seconds from start of exported video). */
  subtitleSegments: AiCaptionSegment[];
  /** Clip whose media was transcribed; used when regenerating after reorder. */
  subtitleAnchorClipId: string | null;
  /** When true, export burns subtitles into the MP4 via FFmpeg `subtitles` filter. */
  burnInSubtitlesOnExport: boolean;
};

export type AiCaptionSegment = {
  startSec: number;
  endSec: number;
  text: string;
};

export type AiHighlightSegment = {
  startSec: number;
  endSec: number;
  label: string;
};

export type MusicSuggestion = {
  id: string;
  title: string;
  mood: string;
  /** Optional demo URL; mock entries omit this. */
  previewUri?: string;
};
