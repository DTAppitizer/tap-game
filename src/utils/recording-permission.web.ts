// Browser: opening the front camera (and mic) once makes the browser ask for permission.
// The stream is closed straight away; the game opens its own when it starts.
export async function requestRecordingPermission(withSound: boolean): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false;
  if (typeof MediaRecorder === 'undefined') return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: withSound });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}
