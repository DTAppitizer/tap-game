import { CameraView } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

export type SessionRecorderProps = {
  // Recording runs while this is true; switching it to false stops and saves the video.
  recording: boolean;
  onVideo: (uri: string) => void;
  onError: (reason: string) => void;
};

function reasonOf(error: unknown) {
  return error instanceof Error ? error.message : String(error ?? 'unknown error');
}

// Films the player with the front camera, without sound: recording the mic while the
// game speaks its prompts can interrupt the recording on iPhones. The camera view has
// to be on screen to record, so it's kept tiny and invisible; nothing is shown.
// See session-recorder.web.tsx for the browser version.
export default function SessionRecorder({ recording, onVideo, onError }: SessionRecorderProps) {
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    const cam = camera.current;
    if (!cam || !ready) return;
    if (recording && !started.current) {
      started.current = true;
      cam
        .recordAsync()
        .then((result) => (result?.uri ? onVideo(result.uri) : onError('no video was saved')))
        .catch((error: unknown) => onError(reasonOf(error)));
    } else if (!recording && started.current) {
      cam.stopRecording();
    }
  }, [recording, ready, onVideo, onError]);

  return (
    <View style={styles.hiddenCamera} pointerEvents="none">
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="front"
        mode="video"
        mute
        onCameraReady={() => setReady(true)}
        onMountError={(event) => onError(event.message)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenCamera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 64,
    height: 64,
    opacity: 0,
  },
});
