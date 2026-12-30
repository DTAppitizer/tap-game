import { CameraView } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { previewStyles, RecBadge } from './rec-badge';

export type SessionRecorderProps = {
  // Recording runs while this is true; switching it to false stops and saves the video.
  recording: boolean;
  // Show the small camera preview (only while the game is being played).
  showPreview: boolean;
  onVideo: (uri: string) => void;
  onError: () => void;
};

// Films the player with the front camera. See session-recorder.web.tsx for the browser version.
export default function SessionRecorder({ recording, showPreview, onVideo, onError }: SessionRecorderProps) {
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
        .then((result) => (result?.uri ? onVideo(result.uri) : onError()))
        .catch(onError);
    } else if (!recording && started.current) {
      cam.stopRecording();
    }
  }, [recording, ready, onVideo, onError]);

  return (
    <View style={[previewStyles.preview, !showPreview && previewStyles.hidden]} pointerEvents="none">
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="front"
        mode="video"
        onCameraReady={() => setReady(true)}
        onMountError={onError}
      />
      <RecBadge />
    </View>
  );
}
