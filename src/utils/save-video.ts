import { Asset, requestPermissionsAsync } from 'expo-media-library';

// Saves the session video to the phone's photo library. Returns a message to show, or
// throws with one. See save-video.web.ts for the browser version.
export async function saveVideo(uri: string): Promise<string | null> {
  const permission = await requestPermissionsAsync(true, ['video']);
  if (!permission.granted) {
    throw new Error('Allow Photos access for this app in Settings, then try again.');
  }
  await Asset.create(uri);
  return 'Saved to your Photos.';
}

// Only used on web; a no-op here.
export function rememberVideoFile(_uri: string, _blob: Blob) {}
