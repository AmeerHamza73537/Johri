import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { EditorProject } from '@/types';

type ProjectState = {
  projects: EditorProject[];
  upsertProject: (p: EditorProject) => void;
  removeProject: (id: string) => void;
  getById: (id: string) => EditorProject | undefined;
};

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: [],
      upsertProject: (p) =>
        set((state) => {
          const idx = state.projects.findIndex((x) => x.id === p.id);
          const next = [...state.projects];
          if (idx >= 0) next[idx] = p;
          else next.unshift(p);
          return { projects: next };
        }),
      removeProject: (id) =>
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
        })),
      getById: (id) => get().projects.find((p) => p.id === id),
    }),
    {
      name: 'ai-video-editor-projects',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
