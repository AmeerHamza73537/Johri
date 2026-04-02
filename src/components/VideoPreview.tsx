import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as VideoThumbnails from 'expo-video-thumbnails';

import { useThemeColors } from '@/hooks/useThemeColors';

type Props = {
  uri: string;
  height?: number;
  onDuration?: (sec: number) => void;
};

/** Preview surface for the active timeline clip. */
export function VideoPreview({
  uri,
  height = 220,
  onDuration,
}: Props) {
  void onDuration;
  const [thumbUri, setThumbUri] = useState<string | null>(null);
  const c = useThemeColors();

  useEffect(() => {
    let alive = true;
    setThumbUri(null);
    (async () => {
      try {
        const { uri: t } = await VideoThumbnails.getThumbnailAsync(uri, {
          time: 800,
          quality: 0.6,
        });
        if (alive) setThumbUri(t);
      } catch {
        if (alive) setThumbUri(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [uri]);

  return (
    <View style={[styles.wrap, { height, borderColor: c.border }]}>
      {thumbUri ? (
        <Image source={{ uri: thumbUri }} style={styles.video} />
      ) : (
        <Text style={{ color: c.textMuted, padding: 14, textAlign: 'center' }}>
          Preview unavailable for this file.
        </Text>
      )}
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Preview</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: '#000',
  },
  video: { flex: 1 },
  badge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
