import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PointerEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from '../components/button';
import ProgressBar from '../components/progress-bar';
import SaveVideoButton from '../components/save-video-button';
import SessionRecorder from '../components/session-recorder';
import SessionVideo from '../components/session-video';
import { COLORS, type GameSettings, type PromptType } from '../constants/game';
import { useTapGame } from '../hooks/use-tap-game';
import { resolveGoalMs } from '../utils/random';
import { keepAudioAlive, prepareVoice, releaseVoice, say } from '../utils/speech';
import type { VoiceLine } from '../utils/voice-lines';

type Props = {
  settings: GameSettings;
  photoUri: string | null;
  onPlayAgain: () => void;
  onExit: () => void;
};

const PROMPT_LABEL: Record<PromptType, string> = { tap: 'TAP', hold: 'HOLD', ff: 'QUICK', break: 'BREAK' };
const PROMPT_SPOKEN: Record<PromptType, VoiceLine> = { tap: 'tap', hold: 'hold', ff: 'quick', break: 'break' };
const PROMPT_COLOR: Record<PromptType, string> = {
  tap: COLORS.tap,
  hold: COLORS.hold,
  ff: COLORS.ff,
  break: COLORS.break,
};
const PROMPT_INSTRUCTION: Record<Exclude<PromptType, 'tap'>, string> = {
  hold: 'Press and hold',
  ff: 'Tap fast — don’t stop',
  break: 'Rest — no need to touch',
};
// Ignore touches on the end screen briefly so a last frantic tap doesn't hit a button.
const END_SCREEN_LOCK_MS = 1000;

function seconds(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

function clock(ms: number) {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// True when no fingers remain on screen after this touch event.
function allFingersUp(e: GestureResponderEvent) {
  const { touches, changedTouches } = e.nativeEvent;
  return touches.every((t) => changedTouches.some((c) => c.identifier === t.identifier));
}

export default function GameScreen({ settings, photoUri, onPlayAgain, onExit }: Props) {
  const [goalMs] = useState(() => resolveGoalMs(settings));
  // Mercy mode only decides whether the photo shows, so it's off without a photo.
  const gameSettings = useMemo(
    () => (photoUri ? settings : { ...settings, mercyEnabled: false }),
    [settings, photoUri],
  );
  const { state, onPressIn, onRelease } = useTapGame(gameSettings, goalMs);
  // Web: pointer events cover mouse and touch. Each pointer down counts like a new touch,
  // and the game sees a release only once every pointer is up.
  const activePointers = useRef(new Set<number>());
  const inputHandlers = useMemo(() => {
    if (Platform.OS !== 'web') {
      return {
        onTouchStart: onPressIn,
        onTouchEnd: (e: GestureResponderEvent) => allFingersUp(e) && onRelease(),
        onTouchCancel: (e: GestureResponderEvent) => allFingersUp(e) && onRelease(),
      };
    }
    const pointerUp = (e: PointerEvent) => {
      const pointers = activePointers.current;
      if (pointers.delete(e.nativeEvent.pointerId) && pointers.size === 0) onRelease();
    };
    return {
      onPointerDown: (e: PointerEvent) => {
        activePointers.current.add(e.nativeEvent.pointerId);
        // A touch counts as a tap, so it can wake audio the phone paused.
        keepAudioAlive();
        onPressIn();
      },
      onPointerUp: pointerUp,
      onPointerCancel: pointerUp,
      onPointerLeave: pointerUp,
    };
  }, [onPressIn, onRelease]);
  const insets = useSafeAreaInsets();
  const won = state.phase === 'won';
  const gaveUp = state.phase === 'gaveUp' || state.phase === 'revealed';
  // After giving up, the photo appears once its unlock time has passed.
  const showPhotoScreen = won || (state.phase === 'revealed' && photoUri !== null);
  const mercyDenied = state.phase === 'mercyWait' || state.phase === 'denied';
  const ended = won || gaveUp || mercyDenied;
  const [endScreenReady, setEndScreenReady] = useState(false);
  const [showWinControls, setShowWinControls] = useState(false);

  const promptType = state.prompt?.type;
  // Created once and kept for the life of the screen.
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!promptType) return;
    if (settings.voiceEnabled) say(PROMPT_SPOKEN[promptType], 1.1);
    pop.setValue(0.8);
    Animated.spring(pop, { toValue: 1, speed: 40, bounciness: 10, useNativeDriver: true }).start();
  }, [state.promptCount, promptType, pop, settings.voiceEnabled]);

  // With the mic recording, prompts play from recorded clips instead of the speech engine.
  const micRecording = settings.recordSession && settings.recordSound;
  useEffect(() => {
    prepareVoice(micRecording);
    return () => releaseVoice();
  }, [micRecording]);

  const confirming = state.phase === 'confirm';
  useEffect(() => {
    if (!confirming) return;
    if (settings.voiceEnabled) say('continue', 1.05);
  }, [confirming, settings.voiceEnabled]);

  // Session filming: records from when this screen opens until the game ends (goal
  // reached, or gave up when the continue countdown ran out). The recorder stays
  // mounted, hidden, after the game ends until the video has finished saving.
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showVideo, setShowVideo] = useState(false);
  const recorderMounted = settings.recordSession && videoUri === null && videoError === null;
  const onVideo = useCallback((uri: string) => setVideoUri(uri), []);
  const onVideoError = useCallback((reason: string) => setVideoError(reason), []);

  // Web: the video lives in memory as a blob: URL; free it when leaving this game.
  useEffect(() => {
    if (Platform.OS !== 'web' || !videoUri) return;
    return () => URL.revokeObjectURL(videoUri);
  }, [videoUri]);

  // Shown on the end screens once the video is ready (or while it's still saving).
  const videoButton = !settings.recordSession ? null : videoUri ? (
    <View style={styles.buttonRow}>
      <Button label="View video" variant="secondary" onPress={() => setShowVideo(true)} />
      <SaveVideoButton uri={videoUri} />
    </View>
  ) : (
    <Text style={styles.videoStatus}>
      {videoError ? `The video couldn’t be recorded (${videoError}).` : 'Saving video…'}
    </Text>
  );

  useEffect(() => {
    if (!ended) return;
    const timer = setTimeout(() => setEndScreenReady(true), END_SCREEN_LOCK_MS);
    return () => clearTimeout(timer);
  }, [ended]);

  // Android back button does nothing mid-game; afterwards it returns to the menu.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ended) onExit();
      return true;
    });
    return () => sub.remove();
  }, [ended, onExit]);

  const progressSummary = `Earned ${seconds(state.earnedMs)} of ${seconds(state.goalMs)}`;

  const added = [
    state.penaltyMs > 0 ? `+${seconds(state.penaltyMs)} penalty` : null,
    state.mercyAddedMs > 0 ? `+${seconds(state.mercyAddedMs)} mercy` : null,
  ].filter(Boolean);
  const goalSummary = `Goal reached: ${seconds(state.goalMs)}${
    added.length > 0 ? ` (incl. ${added.join(', ')})` : ''
  } · ${state.cleared} prompts`;

  const renderBody = () => {
  if (showPhotoScreen) {
    const summary = won ? goalSummary : `Unlocked after giving up · ${progressSummary}`;
    return (
      <Pressable
        style={styles.winScreen}
        disabled={!endScreenReady}
        onPress={() => setShowWinControls((shown) => !shown)}
      >
        {photoUri ? (
          // "contain" fits the whole photo on screen in any orientation, letterboxed on black;
          // the insets keep it clear of notches and rounded corners.
          <Image
            source={{ uri: photoUri }}
            style={{ position: 'absolute', top: insets.top, bottom: insets.bottom, left: insets.left, right: insets.right }}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.center}>
            <Text style={styles.bigText}>You did it!</Text>
            <Text style={styles.subText}>{summary}</Text>
          </View>
        )}
        {showWinControls ? (
          <View style={[styles.winControls, { paddingTop: insets.top + 16 }]}>
            <View style={styles.buttonRow}>
              <Button label="Play again" onPress={onPlayAgain} />
              <Button label="Menu" variant="secondary" onPress={onExit} />
            </View>
            {videoButton}
            <Text style={styles.winSummary}>{summary}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  }

  if (gaveUp || mercyDenied) {
    const title = gaveUp ? 'You gave up' : 'Goal reached!';
    const subtitle = gaveUp
      ? progressSummary
      : state.phase === 'mercyWait'
        ? 'No mercy this time — you’ll have to wait.'
        : 'No mercy this time — no photo.';
    const showUnlock = state.phase === 'mercyWait' || (gaveUp && photoUri !== null);
    return (
      <View style={[styles.gaveUpScreen, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
        {/* Rendered hidden until ready so the text below doesn't jump when the buttons appear. */}
        <View
          style={[styles.buttonRow, !endScreenReady && styles.hidden]}
          pointerEvents={endScreenReady ? 'auto' : 'none'}
        >
          <Button label="Play again" onPress={onPlayAgain} />
          <Button label="Menu" variant="secondary" onPress={onExit} />
        </View>
        <View style={styles.center}>
          <Text style={styles.gaveUpTitle}>{title}</Text>
          <Text style={styles.subText}>{subtitle}</Text>
          {showUnlock ? (
            <>
              <Text style={[styles.subText, styles.unlockLabel]}>Photo unlocks in</Text>
              <Text style={styles.durationText}>{clock(state.revealLeftMs)}</Text>
            </>
          ) : null}
          {/* The video is offered with the photo; when no photo is coming, offer it here. */}
          {!showUnlock && endScreenReady ? <View style={styles.videoArea}>{videoButton}</View> : null}
        </View>
      </View>
    );
  }

  const prompt = state.prompt;
  const background = state.phase === 'prompt' && prompt ? PROMPT_COLOR[prompt.type] : COLORS.background;

  return (
    <View style={[styles.screen, { backgroundColor: background }, Platform.OS === 'web' && styles.webNoGestures]} {...inputHandlers}>
      {!settings.hideTimer ? (
        <View style={[styles.goalBar, { paddingTop: insets.top + 16 }]} pointerEvents="none">
          <Text style={styles.goalText}>{seconds(state.goalMs - state.earnedMs)} to go</Text>
          {state.penaltyMs > 0 ? (
            <Text style={styles.penaltyText}>+{seconds(state.penaltyMs)} penalty</Text>
          ) : null}
          <ProgressBar progress={state.earnedMs / state.goalMs} color="#fff" height={6} />
        </View>
      ) : null}

      <View style={styles.center} pointerEvents="none">
        {state.phase === 'countdown' ? (
          <>
            <Text style={styles.subText}>Get ready</Text>
            <Text style={styles.bigText}>{Math.max(1, Math.ceil(state.countdownLeftMs / 1000))}</Text>
          </>
        ) : null}

        {confirming ? (
          <>
            <Text style={styles.confirmText}>Tap if you want to continue</Text>
            <Text style={styles.bigText}>{Math.ceil(state.confirmLeftMs / 1000)}</Text>
          </>
        ) : null}

        {state.phase === 'prompt' && prompt ? (
          <>
            {/* Pops in on every new prompt so back-to-back prompts of the same type are noticeable. */}
            <Animated.Text style={[styles.bigText, { transform: [{ scale: pop }] }]}>
              {PROMPT_LABEL[prompt.type]}
            </Animated.Text>
            {prompt.type === 'tap' && !prompt.attempting ? <Text style={styles.subText}>Tap once</Text> : null}
            {prompt.type === 'tap' && prompt.attempting ? (
              <>
                <Text style={styles.subText}>Nice — wait for the next prompt</Text>
                <View style={styles.promptProgress}>
                  <ProgressBar progress={prompt.progressMs / prompt.durationMs} color="#fff" height={10} />
                </View>
              </>
            ) : null}
            {prompt.type !== 'tap' ? (
              <>
                <Text style={styles.durationText}>{seconds(prompt.durationMs - prompt.progressMs)}</Text>
                <Text style={styles.subText}>
                  {PROMPT_INSTRUCTION[prompt.type]}
                  {prompt.progressMs > 0 && !prompt.attempting ? ' to continue' : ''}
                </Text>
                <View style={styles.promptProgress}>
                  <ProgressBar progress={prompt.progressMs / prompt.durationMs} color="#fff" height={10} />
                </View>
              </>
            ) : null}
            {state.started && state.earnedMs >= state.goalMs ? (
              <Text style={styles.waitingText}>Goal reached — finish this prompt</Text>
            ) : null}
            {!state.started ? (
              <Text style={styles.waitingText}>The game starts when you first touch the screen</Text>
            ) : null}
          </>
        ) : null}

        <Text style={styles.notice}>{state.notice ?? ' '}</Text>
      </View>
    </View>
  );
  };

  return (
    <View style={styles.screen}>
      {renderBody()}
      {recorderMounted ? (
        <SessionRecorder
          recording={!ended}
          withSound={settings.recordSound}
          onVideo={onVideo}
          onError={onVideoError}
        />
      ) : null}
      {showVideo && videoUri ? <SessionVideo uri={videoUri} onClose={() => setShowVideo(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  goalBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    gap: 8,
    zIndex: 1,
  },
  goalText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  bigText: {
    color: '#fff',
    fontSize: 88,
    fontWeight: '900',
    textAlign: 'center',
  },
  durationText: {
    color: '#fff',
    fontSize: 44,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  subText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  // Web: stop the browser from scrolling, zooming, selecting text or opening a
  // long-press menu while the player taps and holds.
  webNoGestures: {
    touchAction: 'none',
    userSelect: 'none',
  } as object,
  waitingText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 32,
  },
  penaltyText: {
    color: '#FFB3BC',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  notice: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 24,
  },
  promptProgress: {
    width: '80%',
    marginTop: 24,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmText: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  gaveUpScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
  },
  gaveUpTitle: {
    color: '#fff',
    fontSize: 48,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
  },
  hidden: {
    opacity: 0,
  },
  unlockLabel: {
    marginTop: 32,
  },
  winScreen: {
    flex: 1,
    backgroundColor: '#000',
  },
  winControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  videoStatus: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 15,
    textAlign: 'center',
  },
  videoArea: {
    alignSelf: 'stretch',
    marginTop: 32,
  },
  winSummary: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
