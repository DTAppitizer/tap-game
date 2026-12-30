// Browser speech. Mobile browsers (Safari on iPhone especially) stay silent unless the
// page first speaks from inside a tap, so unlockSpeech() must run in a press handler
// (the menu's Start button) before the game's prompts can be spoken.

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

export function unlockSpeech() {
  const s = synth();
  if (!s) return;
  const utterance = new SpeechSynthesisUtterance(' ');
  utterance.volume = 0;
  s.speak(utterance);
}

export function say(text: string, rate = 1) {
  const s = synth();
  if (!s) return;
  if (s.speaking || s.pending) s.cancel();
  // Some mobile browsers leave speech paused after the tab was in the background.
  s.resume();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = rate;
  utterance.lang = 'en-US';
  s.speak(utterance);
}

export function stopSpeech() {
  synth()?.cancel();
}
