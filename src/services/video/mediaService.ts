import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';

/**
 * Requests library permission and opens the system video picker.
 * Returns a playable `uri` suitable for `expo-av` and FFmpeg (after copy if needed).
 */
export async function pickVideoFromLibrary(): Promise<{
  uri: string;
  durationSec: number | null;
} | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: false,
    quality: 1,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  return {
    uri: asset.uri,
    durationSec: asset.duration != null ? asset.duration / 1000 : null,
  };
}

export type DeviceVideoItem = {
  id: string;
  uri: string;
  filename: string;
  durationSec: number;
  createdAt: number;
};

/** Lists recent videos from device media library for in-app import UI. */
export async function listDeviceVideos(limit = 50): Promise<DeviceVideoItem[]> {
  let perm;
  try {
    perm = await MediaLibrary.requestPermissionsAsync();
  } catch {
    // Expo Go on newer Android can reject granular permission requests.
    return [];
  }
  if (!perm.granted) return [];

  let res;
  try {
    res = await MediaLibrary.getAssetsAsync({
      mediaType: 'video',
      first: limit,
      sortBy: [MediaLibrary.SortBy.creationTime],
    });
  } catch {
    return [];
  }

  return res.assets.map((a) => ({
    id: a.id,
    uri: a.uri,
    filename: a.filename ?? 'video.mp4',
    durationSec: (a.duration ?? 0),
    createdAt: a.creationTime ?? Date.now(),
  }));
}

/** Manual picker fallback that works in Expo Go when full listing is restricted. */
export async function pickVideoManually(): Promise<DeviceVideoItem | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: false,
    quality: 1,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  const a = result.assets[0];
  return {
    id: `manual_${Date.now()}`,
    uri: a.uri,
    filename: a.fileName ?? 'picked-video.mp4',
    durationSec: a.duration ? a.duration / 1000 : 0,
    createdAt: Date.now(),
  };
}

/** Saves a file into the user library (album). */
export async function saveVideoToGallery(localUri: string): Promise<boolean> {
  const perm = await MediaLibrary.requestPermissionsAsync();
  if (!perm.granted) return false;
  await MediaLibrary.saveToLibraryAsync(localUri);
  return true;
}
