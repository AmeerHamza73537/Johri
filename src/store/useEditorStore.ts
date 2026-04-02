import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';

import type {
  AiCaptionSegment,
  AudioTrack,
  ColorFilters,
  EditorProject,
  TextOverlay,
  TimelineClip,
  TransitionBetween,
} from '@/types';

const defaultFilters: ColorFilters = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
};

type Snapshot = {
  clips: TimelineClip[];
  textOverlays: TextOverlay[];
  transitions: TransitionBetween[];
  musicTrack: AudioTrack | null;
  voiceTrack: AudioTrack | null;
  filters: ColorFilters;
  subtitleSegments: AiCaptionSegment[];
  subtitleAnchorClipId: string | null;
  burnInSubtitlesOnExport: boolean;
};

type EditorState = {
  projectId: string | null;
  projectName: string;
  clips: TimelineClip[];
  textOverlays: TextOverlay[];
  transitions: TransitionBetween[];
  musicTrack: AudioTrack | null;
  voiceTrack: AudioTrack | null;
  filters: ColorFilters;
  subtitleSegments: AiCaptionSegment[];
  subtitleAnchorClipId: string | null;
  burnInSubtitlesOnExport: boolean;
  playheadSec: number;
  selectedClipId: string | null;
  historyPast: Snapshot[];
  historyFuture: Snapshot[];
  loadProject: (p: EditorProject) => void;
  resetSession: () => void;
  setProjectMeta: (name: string) => void;
  setPlayhead: (sec: number) => void;
  setSelectedClip: (id: string | null) => void;
  addClip: (clip: Omit<TimelineClip, 'id'>) => void;
  updateClip: (id: string, patch: Partial<TimelineClip>) => void;
  removeClip: (id: string) => void;
  reorderClips: (orderedIds: string[]) => void;
  splitAt: (clipId: string, atSec: number) => void;
  addTextOverlay: (o: Omit<TextOverlay, 'id'>) => void;
  setMusic: (track: AudioTrack | null) => void;
  setVoice: (track: AudioTrack | null) => void;
  setFilters: (f: Partial<ColorFilters>) => void;
  setTransitions: (t: TransitionBetween[]) => void;
  setSubtitleSegments: (segments: AiCaptionSegment[]) => void;
  setSubtitleAnchorClipId: (id: string | null) => void;
  setBurnInSubtitlesOnExport: (on: boolean) => void;
  undo: () => void;
  redo: () => void;
  toProjectPayload: () => Omit<EditorProject, 'id' | 'createdAt' | 'updatedAt'>;
};

const MAX_HISTORY = 40;

function snapshotFromState(s: EditorState): Snapshot {
  return {
    clips: s.clips.map((c) => ({ ...c })),
    textOverlays: s.textOverlays.map((t) => ({ ...t })),
    transitions: s.transitions.map((t) => ({ ...t })),
    musicTrack: s.musicTrack ? { ...s.musicTrack } : null,
    voiceTrack: s.voiceTrack ? { ...s.voiceTrack } : null,
    filters: { ...s.filters },
    subtitleSegments: s.subtitleSegments.map((x) => ({ ...x })),
    subtitleAnchorClipId: s.subtitleAnchorClipId,
    burnInSubtitlesOnExport: s.burnInSubtitlesOnExport,
  };
}

function applySnapshot(set: (fn: (state: EditorState) => Partial<EditorState>) => void, snap: Snapshot) {
  set(() => ({
    clips: snap.clips,
    textOverlays: snap.textOverlays,
    transitions: snap.transitions,
    musicTrack: snap.musicTrack,
    voiceTrack: snap.voiceTrack,
    filters: snap.filters,
    subtitleSegments: snap.subtitleSegments,
    subtitleAnchorClipId: snap.subtitleAnchorClipId,
    burnInSubtitlesOnExport: snap.burnInSubtitlesOnExport,
  }));
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  projectName: 'Untitled',
  clips: [],
  textOverlays: [],
  transitions: [],
  musicTrack: null,
  voiceTrack: null,
  filters: { ...defaultFilters },
  subtitleSegments: [],
  subtitleAnchorClipId: null,
  burnInSubtitlesOnExport: false,
  playheadSec: 0,
  selectedClipId: null,
  historyPast: [],
  historyFuture: [],

  loadProject: (p) =>
    set({
      projectId: p.id,
      projectName: p.name,
      clips: p.clips.map((c) => ({ ...c })),
      textOverlays: p.textOverlays.map((t) => ({ ...t })),
      transitions: p.transitions.map((t) => ({ ...t })),
      musicTrack: p.musicTrack ? { ...p.musicTrack } : null,
      voiceTrack: p.voiceTrack ? { ...p.voiceTrack } : null,
      filters: { ...p.filters },
      subtitleSegments: p.subtitleSegments?.map((s) => ({ ...s })) ?? [],
      subtitleAnchorClipId: p.subtitleAnchorClipId ?? null,
      burnInSubtitlesOnExport: p.burnInSubtitlesOnExport ?? false,
      playheadSec: 0,
      selectedClipId: p.clips[0]?.id ?? null,
      historyPast: [],
      historyFuture: [],
    }),

  resetSession: () =>
    set({
      projectId: null,
      projectName: 'Untitled',
      clips: [],
      textOverlays: [],
      transitions: [],
      musicTrack: null,
      voiceTrack: null,
      filters: { ...defaultFilters },
      subtitleSegments: [],
      subtitleAnchorClipId: null,
      burnInSubtitlesOnExport: false,
      playheadSec: 0,
      selectedClipId: null,
      historyPast: [],
      historyFuture: [],
    }),

  setProjectMeta: (name) => set({ projectName: name }),

  setPlayhead: (sec) => set({ playheadSec: Math.max(0, sec) }),

  setSelectedClip: (id) => set({ selectedClipId: id }),

  addClip: (clip) => {
    const before = snapshotFromState(get());
    const id = uuidv4();
    set((state) => ({
      clips: [
        ...state.clips,
        { ...clip, id, trackIndex: clip.trackIndex ?? 0 },
      ],
      selectedClipId: id,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  updateClip: (id, patch) => {
    const before = snapshotFromState(get());
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  removeClip: (id) => {
    const before = snapshotFromState(get());
    set((state) => ({
      clips: state.clips.filter((c) => c.id !== id),
      selectedClipId: state.selectedClipId === id ? null : state.selectedClipId,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  reorderClips: (orderedIds) => {
    const before = snapshotFromState(get());
    set((state) => {
      const map = new Map(state.clips.map((c) => [c.id, c] as const));
      const next = orderedIds
        .map((id) => map.get(id))
        .filter(Boolean) as TimelineClip[];
      return {
        clips: next,
        historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
        historyFuture: [],
      };
    });
  },

  splitAt: (clipId, atSec) => {
    const before = snapshotFromState(get());
    const clip = get().clips.find((c) => c.id === clipId);
    if (!clip) return;
    const rel = atSec - clip.trimStartSec;
    if (rel <= 0.05 || rel >= clip.trimEndSec - clip.trimStartSec - 0.05) return;
    const first: TimelineClip = {
      ...clip,
      trimEndSec: clip.trimStartSec + rel,
    };
    const second: TimelineClip = {
      ...clip,
      id: uuidv4(),
      trimStartSec: clip.trimStartSec + rel,
    };
    set((state) => ({
      clips: state.clips.flatMap((c) =>
        c.id === clipId ? [first, second] : [c],
      ),
      selectedClipId: second.id,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  addTextOverlay: (o) => {
    const before = snapshotFromState(get());
    set((state) => ({
      textOverlays: [...state.textOverlays, { ...o, id: uuidv4() }],
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setMusic: (track) => {
    const before = snapshotFromState(get());
    set((state) => ({
      musicTrack: track,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setVoice: (track) => {
    const before = snapshotFromState(get());
    set((state) => ({
      voiceTrack: track,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setFilters: (f) => {
    const before = snapshotFromState(get());
    set((state) => ({
      filters: { ...state.filters, ...f },
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setTransitions: (t) => {
    const before = snapshotFromState(get());
    set((state) => ({
      transitions: t,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setSubtitleSegments: (segments) => {
    const before = snapshotFromState(get());
    set((state) => ({
      subtitleSegments: segments.map((s) => ({ ...s })),
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setSubtitleAnchorClipId: (id) => {
    const before = snapshotFromState(get());
    set((state) => ({
      subtitleAnchorClipId: id,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  setBurnInSubtitlesOnExport: (on) => {
    const before = snapshotFromState(get());
    set((state) => ({
      burnInSubtitlesOnExport: on,
      historyPast: [...state.historyPast, before].slice(-MAX_HISTORY),
      historyFuture: [],
    }));
  },

  undo: () => {
    const { historyPast, historyFuture } = get();
    if (historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    const current = snapshotFromState(get());
    applySnapshot(set, prev);
    set({
      historyPast: historyPast.slice(0, -1),
      historyFuture: [current, ...historyFuture],
    });
  },

  redo: () => {
    const { historyPast, historyFuture } = get();
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    const current = snapshotFromState(get());
    applySnapshot(set, next);
    set({
      historyPast: [...historyPast, current],
      historyFuture: historyFuture.slice(1),
    });
  },

  toProjectPayload: () => {
    const s = get();
    return {
      name: s.projectName,
      clips: s.clips.map((c) => ({ ...c })),
      textOverlays: s.textOverlays.map((t) => ({ ...t })),
      transitions: s.transitions.map((t) => ({ ...t })),
      musicTrack: s.musicTrack ? { ...s.musicTrack } : null,
      voiceTrack: s.voiceTrack ? { ...s.voiceTrack } : null,
      filters: { ...s.filters },
      subtitleSegments: s.subtitleSegments.map((x) => ({ ...x })),
      subtitleAnchorClipId: s.subtitleAnchorClipId,
      burnInSubtitlesOnExport: s.burnInSubtitlesOnExport,
    };
  },
}));
