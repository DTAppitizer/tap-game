import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { previewStyles, RecBadge } from './rec-badge';
import type { SessionRecorderProps } from './session-recorder';

// Browser version: films the player with the front camera using getUserMedia + MediaRecorder.
// The finished video is handed over as a blob: URL that only exists in this browser tab.
export default function SessionRecorder({ recording, showPreview, onVideo, onError }: SessionRecorderProps) {
  const videoEl = useRef<HTMLVideoElement>(null);
  // Kept in refs so the effect below only restarts when `recording` changes.
  const callbacks = useRef({ onVideo, onError });
  useEffect(() => {
    callbacks.current = { onVideo, onError };
  }, [onVideo, onError]);

  useEffect(() => {
    if (!recording) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: true })
      .then((s) => {
        stream = s;
        if (cancelled) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        if (videoEl.current) videoEl.current.srcObject = s;
        const rec = new MediaRecorder(s);
        recorder = rec;
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onstop = () => {
          s.getTracks().forEach((track) => track.stop());
          if (chunks.length === 0) return callbacks.current.onError();
          const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
          callbacks.current.onVideo(URL.createObjectURL(blob));
        };
        // Collect data every second so a long session doesn't sit in one huge chunk.
        rec.start(1000);
      })
      .catch(() => callbacks.current.onError());

    return () => {
      cancelled = true;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      else stream?.getTracks().forEach((track) => track.stop());
    };
  }, [recording]);

  return (
    <View style={[previewStyles.preview, !showPreview && previewStyles.hidden]} pointerEvents="none">
      <video
        ref={videoEl}
        autoPlay
        muted
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
      />
      <RecBadge />
    </View>
  );
}
