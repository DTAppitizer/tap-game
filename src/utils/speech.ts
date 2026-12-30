import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { VOICE_CLIPS, VOICE_LINES, VOICE_TEXT, type VoiceLine } from './voice-lines';

// Native voice. Normally the device's speech engine says the prompts. While a session is
// filmed with sound, recorded clips are played instead: the speech engine takes over the
// audio session and stops the camera's recording. See speech.web.ts for the browser version.

let players: Partial<Record<VoiceLine, AudioPlayer>> | null = null;

// Only needed on web; a no-op here.
export function unlockSpeech(_withMic: boolean) {}

// Call when a game starts. useClips: the microphone is recording.
export function prepareVoice(useClips: boolean) {
  releaseVoice();
  if (!useClips) return;
  // Lets the clips play while the camera records sound.
  void setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  players = {};
  for (const line of VOICE_LINES) players[line] = createAudioPlayer(VOICE_CLIPS[line]);
}

export function say(line: VoiceLine, rate = 1) {
  if (players) {
    const player = players[line];
    if (!player) return;
    Object.values(players).forEach((p) => p?.pause());
    void player.seekTo(0);
    player.play();
    return;
  }
  Speech.stop();
  Speech.speak(VOICE_TEXT[line], { rate });
}

export function stopSpeech() {
  if (players) Object.values(players).forEach((p) => p?.pause());
  else Speech.stop();
}

// Call when the game screen closes.
export function releaseVoice() {
  if (players) {
    Object.values(players).forEach((p) => p?.remove());
    players = null;
    void setAudioModeAsync({ allowsRecording: false });
  } else {
    Speech.stop();
  }
}
