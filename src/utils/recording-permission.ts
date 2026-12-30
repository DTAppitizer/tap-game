import { Camera } from 'expo-camera';

// Asks for the camera so the session can be filmed (video only, no microphone).
// See recording-permission.web.ts for the browser version.
export async function requestRecordingPermission(): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync();
  return camera.granted;
}
