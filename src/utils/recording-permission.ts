import { Camera } from 'expo-camera';

// Asks for the camera (and the microphone, when filming with sound) so the session can be
// filmed. Returns true when everything needed is allowed.
// See recording-permission.web.ts for the browser version.
export async function requestRecordingPermission(withSound: boolean): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync();
  if (!camera.granted) return false;
  if (!withSound) return true;
  const mic = await Camera.requestMicrophonePermissionsAsync();
  return mic.granted;
}
