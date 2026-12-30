// What the game says out loud. Each line can be spoken by the device's speech engine
// (VOICE_TEXT) or played from a recorded clip (VOICE_CLIPS). The clips are used while a
// session is filmed with sound, because on iPhones the speech engine interrupts recording.
export type VoiceLine = 'tap' | 'hold' | 'quick' | 'break' | 'continue';

export const VOICE_LINES: VoiceLine[] = ['tap', 'hold', 'quick', 'break', 'continue'];

export const VOICE_TEXT: Record<VoiceLine, string> = {
  tap: 'Tap',
  hold: 'Hold',
  quick: 'Quick',
  break: 'Break',
  continue: 'Tap if you want to continue',
};

export const VOICE_CLIPS: Record<VoiceLine, number> = {
  tap: require('../../assets/voice/tap.wav'),
  hold: require('../../assets/voice/hold.wav'),
  quick: require('../../assets/voice/quick.wav'),
  break: require('../../assets/voice/break.wav'),
  continue: require('../../assets/voice/continue.wav'),
};
