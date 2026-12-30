import * as Speech from 'expo-speech';

// Native: expo-speech works without any setup. See speech.web.ts for the browser version.

export function say(text: string, rate = 1) {
  Speech.stop();
  Speech.speak(text, { rate });
}

export function stopSpeech() {
  Speech.stop();
}

// Only needed on web; a no-op here.
export function unlockSpeech() {}
