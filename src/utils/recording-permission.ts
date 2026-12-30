import { Camera } from 'expo-camera';

// Asks for the camera and microphone so the session can be filmed. Returns true when
// both are allowed. See recording-permission.web.ts for the browser version.
export async function requestRecordingPermission(): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync();
  if (!camera.granted) return false;
  const mic = await Camera.requestMicrophonePermissionsAsync();
  return mic.granted;
}
