import { Asset } from 'expo-asset';

import { VOICE_CLIPS, VOICE_LINES, VOICE_TEXT, type VoiceLine } from './voice-lines';

// Browser voice. Normally the browser's speech engine says the prompts. While a session
// is filmed with sound, recorded clips are played through Web Audio instead, because on
// iPhones browser speech stops the microphone recording.
//
// Mobile browsers (Safari on iPhone especially) stay silent unless audio first starts
// inside a tap, so unlockSpeech() must run in the Start button's press handler.

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

let ctx: AudioContext | null = null;
const buffers: Partial<Record<VoiceLine, AudioBuffer>> = {};
let current: AudioBufferSourceNode | null = null;
let useClips = false;

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export function unlockSpeech(withMic: boolean) {
  // Safari 16.4+: lets the page play sound while the microphone records.
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (session) session.type = withMic ? 'play-and-record' : 'auto';

  if (withMic) {
    ctx ??= new AudioContext();
    void ctx.resume();
    // A silent blip started inside the tap unlocks Web Audio on iPhones.
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, 22050);
    source.connect(ctx.destination);
    source.start(0);
    return;
  }
  const s = synth();
  if (!s) return;
  const utterance = new SpeechSynthesisUtterance(' ');
  utterance.volume = 0;
  s.speak(utterance);
}

// Call when a game starts. useClips: the microphone is recording.
export function prepareVoice(withClips: boolean) {
  useClips = withClips && ctx !== null;
  const audio = ctx;
  if (!useClips || !audio) return;
  for (const line of VOICE_LINES) {
    if (buffers[line]) continue;
    fetch(Asset.fromModule(VOICE_CLIPS[line]).uri)
      .then((res) => res.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .then((buffer) => {
        buffers[line] = buffer;
      })
      .catch(() => {});
  }
}

export function say(line: VoiceLine, rate = 1) {
  if (useClips) {
    // Never fall back to browser speech here: it would stop the recording.
    const buffer = buffers[line];
    if (!buffer || !ctx) return;
    stopClip();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
    current = source;
    return;
  }
  const s = synth();
  if (!s) return;
  if (s.speaking || s.pending) s.cancel();
  // Some mobile browsers leave speech paused after the tab was in the background.
  s.resume();
  const utterance = new SpeechSynthesisUtterance(VOICE_TEXT[line]);
  utterance.rate = rate;
  utterance.lang = 'en-US';
  s.speak(utterance);
}

function stopClip() {
  try {
    current?.stop();
  } catch {
    // Already finished.
  }
  current = null;
}

export function stopSpeech() {
  stopClip();
  synth()?.cancel();
}

// Call when the game screen closes. The decoded clips are kept for the next game.
export function releaseVoice() {
  stopSpeech();
  useClips = false;
}
