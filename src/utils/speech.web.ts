import { Asset } from 'expo-asset';

import { VOICE_CLIPS, VOICE_LINES, VOICE_TEXT, type VoiceLine } from './voice-lines';

// Browser voice: the prompts are always played from recorded clips through Web Audio.
// The browser's own speech engine isn't used during play because it can't be controlled
// reliably: online voices can arrive seconds late (after the game is over), stopping it
// doesn't always cancel a word already on its way, and on iPhones it stops the microphone
// when a session is filmed with sound.
//
// Mobile browsers only allow audio that first starts inside a tap, so unlockSpeech() must
// run in the Start button's press handler, and keepAudioAlive() runs on every game touch
// to wake the audio back up if the phone paused it (starting the camera can do that).

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

// A prompt whose clip is still loading is played when it arrives, unless it's this old.
const LATE_CLIP_LIMIT_MS = 800;

// The clip files are downloaded as soon as the page loads, so the voice still works if the
// player turns on airplane mode before pressing Start. They're decoded once audio is unlocked.
const clipFiles = new Map<VoiceLine, Promise<ArrayBuffer | null>>();
function downloadClip(line: VoiceLine) {
  let file = clipFiles.get(line);
  if (!file) {
    file = fetch(Asset.fromModule(VOICE_CLIPS[line]).uri)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    clipFiles.set(line, file);
  }
  return file;
}
if (typeof window !== 'undefined') VOICE_LINES.forEach((line) => void downloadClip(line));

let ctx: AudioContext | null = null;
const buffers: Partial<Record<VoiceLine, AudioBuffer>> = {};
const loading = new Map<VoiceLine, Promise<AudioBuffer | null>>();
const playing = new Set<AudioBufferSourceNode>();
// True only while a game screen is open; nothing plays outside a game.
let active = false;
// Bumped whenever playback is stopped, so a clip that finishes loading afterwards is dropped.
let generation = 0;

function hasWebAudio() {
  return typeof window !== 'undefined' && typeof window.AudioContext === 'function';
}

function loadClip(audio: AudioContext, line: VoiceLine): Promise<AudioBuffer | null> {
  const cached = buffers[line];
  if (cached) return Promise.resolve(cached);
  let pending = loading.get(line);
  if (!pending) {
    pending = downloadClip(line)
      .then((data) => {
        if (!data) throw new Error('clip not downloaded');
        // decodeAudioData takes ownership of the data, so give it a copy.
        return audio.decodeAudioData(data.slice(0));
      })
      .then((buffer) => {
        buffers[line] = buffer;
        return buffer;
      })
      .catch(() => {
        loading.delete(line);
        // Try the download again next time.
        clipFiles.delete(line);
        return null;
      });
    loading.set(line, pending);
  }
  return pending;
}

// Call inside the Start button's press handler. withMic: the session is filmed with sound.
export function unlockSpeech(withMic: boolean) {
  // Safari 16.4+: 'playback' plays even with the ring/silent switch on; 'play-and-record'
  // also lets the microphone record while the prompts play.
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (session) session.type = withMic ? 'play-and-record' : 'playback';

  if (!hasWebAudio()) return unlockBrowserSpeech();
  ctx ??= new AudioContext();
  void ctx.resume();
  // A silent blip started inside the tap unlocks Web Audio on iPhones.
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(1, 1, 22050);
  source.connect(ctx.destination);
  source.start(0);
  // Start loading the clips now so they're ready by the end of the countdown.
  const audio = ctx;
  VOICE_LINES.forEach((line) => void loadClip(audio, line));
}

// Call on every touch during the game (touches count as taps for the browser's rules).
export function keepAudioAlive() {
  if (ctx && ctx.state !== 'running') void ctx.resume();
}

// Call when a game screen opens. (The parameter matters only in the app.)
export function prepareVoice(_micRecording: boolean) {
  active = true;
  generation += 1;
}

export function say(line: VoiceLine, rate = 1) {
  if (!active) return;
  const audio = ctx;
  if (!audio) return sayWithBrowserSpeech(line, rate);
  const requestedAt = Date.now();
  const gen = generation;
  const play = (buffer: AudioBuffer | null) => {
    if (!buffer || !active || gen !== generation) return;
    if (Date.now() - requestedAt > LATE_CLIP_LIMIT_MS) return;
    stopClips();
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.onended = () => playing.delete(source);
    playing.add(source);
    source.start();
  };
  // The phone may have paused audio (for example when the camera started).
  const ready = audio.state === 'running' ? Promise.resolve() : audio.resume().catch(() => {});
  const cached = buffers[line];
  if (cached && audio.state === 'running') play(cached);
  else void ready.then(() => loadClip(audio, line)).then(play);
}

function stopClips() {
  for (const source of playing) {
    try {
      source.stop();
    } catch {
      // Already finished.
    }
  }
  playing.clear();
}

export function stopSpeech() {
  generation += 1;
  stopClips();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

// Call when the game screen closes. The loaded clips are kept for the next game.
export function releaseVoice() {
  active = false;
  stopSpeech();
}

// Fallback for browsers without Web Audio.
function unlockBrowserSpeech() {
  if (!('speechSynthesis' in window)) return;
  const utterance = new SpeechSynthesisUtterance(' ');
  utterance.volume = 0;
  window.speechSynthesis.speak(utterance);
}

function sayWithBrowserSpeech(line: VoiceLine, rate: number) {
  if (!('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(VOICE_TEXT[line]);
  utterance.rate = rate;
  utterance.lang = 'en-US';
  synth.speak(utterance);
}
