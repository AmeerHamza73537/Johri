import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useThemeColors } from '@/hooks/useThemeColors';
import type { TimelineClip } from '@/types';
import { effectiveClipDuration, formatTimecode } from '@/utils/time';

type Props = {
  clips: TimelineClip[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
};

/** Horizontal strip of clip chips with simple reorder (no native drag dependency). */
export function TimelineStrip({
  clips,
  selectedId,
  onSelect,
  onMove,
}: Props) {
  const c = useThemeColors();
  return (
    <View style={styles.outer}>
      <Text style={[styles.caption, { color: c.textMuted }]}>
        Timeline — tap a clip, arrows reorder
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {clips.map((clip, index) => {
            const active = clip.id === selectedId;
            const dur = effectiveClipDuration(clip);
            return (
              <View
                key={clip.id}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? c.accent : c.border,
                    backgroundColor: active ? c.surface2 : c.surface,
                  },
                ]}
              >
                <Pressable onPress={() => onSelect(clip.id)}>
                  <Text style={{ color: c.text, fontWeight: '600' }}>
                    Clip {index + 1}
                  </Text>
                  <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 4 }}>
                    {formatTimecode(dur)}
                  </Text>
                </Pressable>
                <View style={styles.arrows}>
                  <Pressable
                    onPress={() => onMove(clip.id, -1)}
                    disabled={index === 0}
                  >
                    <Text style={{ color: c.accent }}>◀</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onMove(clip.id, 1)}
                    disabled={index === clips.length - 1}
                  >
                    <Text style={{ color: c.accent }}>▶</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { gap: 8 },
  caption: { fontSize: 13 },
  row: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  chip: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    minWidth: 120,
  },
  arrows: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
});
