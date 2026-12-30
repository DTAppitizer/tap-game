import { useEffect, useRef } from 'react';

import { rememberVideoFile } from '../utils/save-video';
import type { SessionRecorderProps } from './session-recorder';

function reasonOf(error: unknown) {
  if (error instanceof DOMException) return `${error.name}: ${error.message}`;
  return error instanceof Error ? error.message : String(error ?? 'unknown error');
}

// Browser version: films the player with the front camera using getUserMedia +
// MediaRecorder, with nothing shown on screen. While filming with sound, the game plays
// its prompts from recorded clips (see utils/speech.web.ts), because browser speech stops
// the microphone on iPhones. The finished video is handed over as a blob: URL that only
// exists in this browser tab.
export default function SessionRecorder({ recording, withSound, onVideo, onError }: SessionRecorderProps) {
  // Kept in a ref so the effect below only restarts when `recording` or `withSound` change.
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
      .getUserMedia({ video: { facingMode: 'user' }, audio: withSound })
      .then((s) => {
        stream = s;
        if (cancelled) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        const rec = new MediaRecorder(s);
        recorder = rec;
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onerror = (e) => callbacks.current.onError(reasonOf((e as unknown as { error?: unknown }).error));
        // Also runs if the browser stops the camera early: whatever was filmed is kept.
        rec.onstop = () => {
          s.getTracks().forEach((track) => track.stop());
          if (chunks.length === 0) return callbacks.current.onError('no video data was recorded');
          const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          rememberVideoFile(url, blob);
          callbacks.current.onVideo(url);
        };
        // Collect data every second so a long session doesn't sit in one huge chunk.
        rec.start(1000);
      })
      .catch((error: unknown) => callbacks.current.onError(reasonOf(error)));

    return () => {
      cancelled = true;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      else stream?.getTracks().forEach((track) => track.stop());
    };
  }, [recording, withSound]);

  return null;
}
