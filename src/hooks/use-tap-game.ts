import { useCallback, useEffect, useRef, useState } from 'react';

import {
  COUNTDOWN_MS,
  GIVE_UP_CONFIRM_MS,
  MERCY_EXTRA_GOAL_FRACTION,
  NOTICE_MS,
  type GameSettings,
  type PromptType,
} from '../constants/game';
import { pickPromptType, randomBetween, randomDurationMs } from '../utils/random';

// confirm: give up mode asked "Tap if you want to continue" and the game is paused.
// gaveUp: nobody tapped in time; the photo unlocks at revealAt, then phase becomes revealed.
// mercyWait / denied: mercy mode's roll failed on reaching the goal; the photo is
// delayed until revealAt (then phase becomes won) or not shown at all.
export type GamePhase = 'countdown' | 'prompt' | 'confirm' | 'gaveUp' | 'revealed' | 'mercyWait' | 'denied' | 'won';

type ActivePrompt = {
  type: PromptType;
  durationMs: number;
  // Progress kept from earlier broken attempts (easy mode only; otherwise 0).
  savedMs: number;
  // Start of the current unbroken hold/FF attempt, or null while not attempting.
  // A break starts its clock as soon as it appears. A tap starts it when tapped,
  // and the player then waits out the tap's credit before the next prompt.
  attemptStartedAt: number | null;
  lastTapAt: number;
  // When the player last stopped touching during this prompt (hard mode and give up idle clock).
  idleSince: number;
};

type Engine = {
  phase: GamePhase;
  countdownEndsAt: number;
  confirmEndsAt: number;
  revealAt: number;
  // Earned from fully completed prompts; the active prompt's progress is added on top.
  bankedMs: number;
  // Hard mode time added to the goal.
  penaltyMs: number;
  // Mercy mode time added to the goal.
  mercyAddedMs: number;
  idleChargedUntil: number;
  touching: boolean;
  // False until the first touch after the first prompt appears. Until then the game is
  // frozen on that prompt: no give up, no Hard mode idle time, nothing counts down.
  started: boolean;
  cleared: number;
  promptCount: number;
  prompt: ActivePrompt | null;
  notice: { text: string; until: number } | null;
};

export type GameSnapshot = {
  phase: GamePhase;
  countdownLeftMs: number;
  confirmLeftMs: number;
  revealLeftMs: number;
  earnedMs: number;
  goalMs: number;
  penaltyMs: number;
  mercyAddedMs: number;
  // False while the first prompt is waiting for the player's first touch.
  started: boolean;
  cleared: number;
  // Increments each time a new prompt appears, so the UI can announce it once.
  promptCount: number;
  notice: string | null;
  prompt: { type: PromptType; durationMs: number; progressMs: number; attempting: boolean } | null;
};

function promptProgress(p: ActivePrompt, now: number) {
  if (p.attemptStartedAt === null) return p.savedMs;
  const end = p.type === 'ff' ? Math.max(p.lastTapAt, p.attemptStartedAt) : now;
  return Math.min(p.savedMs + Math.max(0, end - p.attemptStartedAt), p.durationMs);
}

// Hold progress is credited live; FF progress only up to the latest tap.
function liveProgress(p: ActivePrompt, now: number) {
  if (p.type !== 'ff' || p.attemptStartedAt === null) return promptProgress(p, now);
  return Math.min(p.savedMs + (now - p.attemptStartedAt), p.durationMs);
}

// Breaks are rest time and earn nothing.
function earned(e: Engine, now: number) {
  const p = e.prompt;
  return e.bankedMs + (p && p.type !== 'break' ? liveProgress(p, now) : 0);
}

function snapshot(e: Engine, baseGoalMs: number, now: number): GameSnapshot {
  const p = e.prompt;
  const goalMs = goalOf(e, baseGoalMs);
  return {
    phase: e.phase,
    countdownLeftMs: Math.max(0, e.countdownEndsAt - now),
    confirmLeftMs: Math.max(0, e.confirmEndsAt - now),
    revealLeftMs: Math.max(0, e.revealAt - now),
    earnedMs: Math.min(earned(e, now), goalMs),
    goalMs,
    penaltyMs: e.penaltyMs,
    mercyAddedMs: e.mercyAddedMs,
    started: e.started,
    cleared: e.cleared,
    promptCount: e.promptCount,
    notice: e.notice && now < e.notice.until ? e.notice.text : null,
    prompt: p && {
      type: p.type,
      durationMs: p.durationMs,
      progressMs: liveProgress(p, now),
      attempting: p.attemptStartedAt !== null,
    },
  };
}

function goalOf(e: Engine, baseGoalMs: number) {
  return baseGoalMs + e.penaltyMs + e.mercyAddedMs;
}

function notify(e: Engine, text: string, now: number, durationMs = NOTICE_MS) {
  e.notice = { text, until: now + durationMs };
}

// On reaching the goal, mercy mode rolls against mercyPercent. A failed roll picks one
// of three outcomes using the player's chances: more goal time (keep playing), a wait,
// or no photo. Giving up never goes through here, so it always unlocks the photo.
function checkWin(e: Engine, s: GameSettings, baseGoalMs: number, now: number) {
  if (earned(e, now) < goalOf(e, baseGoalMs)) return;
  if (!s.mercyEnabled || Math.random() * 100 < s.mercyPercent) {
    e.phase = 'won';
    e.prompt = null;
    return;
  }
  const roll = Math.random() * 100;
  if (roll < s.mercyAddTimeChance) {
    // A random 10-50% of the starting goal, but never more than the player's max.
    const [minFraction, maxFraction] = MERCY_EXTRA_GOAL_FRACTION;
    const capMs = s.mercyAddTimeMaxSeconds * 1000;
    const upperMs = Math.min(baseGoalMs * maxFraction, capMs);
    const lowerMs = Math.min(baseGoalMs * minFraction, upperMs);
    const extraMs = Math.min(Math.round(randomBetween(lowerMs, upperMs) / 500) * 500 || 500, capMs);
    e.mercyAddedMs += extraMs;
    notify(e, `Not yet! +${(extraMs / 1000).toFixed(1)}s`, now, 2500);
    return;
  }
  e.prompt = null;
  if (roll < s.mercyAddTimeChance + s.mercyWaitChance) {
    e.phase = 'mercyWait';
    e.revealAt = now + randomDurationMs(s.mercyWaitMinSeconds, s.mercyWaitMaxSeconds);
  } else {
    e.phase = 'denied';
  }
}

// Banks the finished prompt and, unless that reached the goal, shows the next one immediately.
function completePrompt(e: Engine, s: GameSettings, baseGoalMs: number, gained: number, now: number) {
  const finished = e.prompt?.type ?? null;
  e.bankedMs += gained;
  if (finished !== 'break') e.cleared += 1;
  e.prompt = null;
  checkWin(e, s, baseGoalMs, now);
  if (e.phase === 'prompt') showPrompt(e, s, now, finished);
}

const DURATION_RANGE: Record<PromptType, (s: GameSettings) => [number, number]> = {
  // A tap lasts exactly what it earns, so taps can't be rushed faster than real time.
  tap: (s) => [s.tapCreditSeconds, s.tapCreditSeconds],
  hold: (s) => [s.holdMinSeconds, s.holdMaxSeconds],
  ff: (s) => [s.ffMinSeconds, s.ffMaxSeconds],
  break: (s) => [s.breakMinSeconds, s.breakMaxSeconds],
};

function showPrompt(e: Engine, s: GameSettings, now: number, previous: PromptType | null) {
  const type = pickPromptType(s, previous);
  const range = DURATION_RANGE[type](s);
  e.phase = 'prompt';
  e.promptCount += 1;
  e.prompt = {
    type,
    // A tap's wait is exactly what it earns (no rounding to a tenth of a second).
    durationMs: type === 'tap' ? Math.round(s.tapCreditSeconds * 1000) : randomDurationMs(range[0], range[1]),
    savedMs: 0,
    attemptStartedAt: type === 'break' ? now : null,
    lastTapAt: now,
    idleSince: now,
  };
}

// Player let go of a hold or stopped tapping an FF before it finished.
function breakAttempt(e: Engine, s: GameSettings, now: number, endedAt: number) {
  const p = e.prompt;
  if (!p || p.attemptStartedAt === null) return;
  if (s.difficulty === 'easy') {
    p.savedMs = Math.min(p.savedMs + (endedAt - p.attemptStartedAt), p.durationMs);
    notify(e, 'Paused — progress saved', now);
  } else {
    p.savedMs = 0;
    const penaltyMs =
      s.difficulty === 'hard'
        ? (p.type === 'hold' ? s.hardHoldPenaltySeconds : s.hardFfPenaltySeconds) * 1000
        : 0;
    e.penaltyMs += penaltyMs;
    notify(e, penaltyMs > 0 ? `Restart  +${(penaltyMs / 1000).toFixed(1)}s` : 'Restart', now);
  }
  p.attemptStartedAt = null;
  p.idleSince = e.touching ? now : endedAt;
}

// Hard mode: once the player has gone the break time without touching
// during a prompt, every extra moment is added to the goal.
function chargeIdle(e: Engine, s: GameSettings, now: number) {
  const p = e.prompt;
  if (s.difficulty !== 'hard' || !e.started || e.phase !== 'prompt' || !p || e.touching || p.attemptStartedAt !== null) {
    return;
  }
  const chargeFrom = Math.max(e.idleChargedUntil, p.idleSince + s.hardBreakSeconds * 1000);
  if (now > chargeFrom) {
    e.penaltyMs += now - chargeFrom;
    e.idleChargedUntil = now;
  }
}

function tick(e: Engine, s: GameSettings, baseGoalMs: number, now: number) {
  if (e.phase === 'countdown') {
    // Passing 'break' as the previous prompt means the first prompt is never a break,
    // so the first touch always has something to do.
    if (now >= e.countdownEndsAt) showPrompt(e, s, now, 'break');
    return;
  }
  if (e.phase === 'confirm') {
    if (now >= e.confirmEndsAt) {
      e.phase = 'gaveUp';
      e.revealAt = now + s.giveUpRevealSeconds * 1000;
    }
    return;
  }
  if (e.phase === 'gaveUp') {
    if (now >= e.revealAt) e.phase = 'revealed';
    return;
  }
  if (e.phase === 'mercyWait') {
    if (now >= e.revealAt) e.phase = 'won';
    return;
  }
  const p = e.prompt;
  // Nothing runs until the first touch.
  if (e.phase !== 'prompt' || !p || !e.started) return;

  if (p.type === 'ff' && p.attemptStartedAt !== null && now - p.lastTapAt > s.ffMaxGapSeconds * 1000) {
    breakAttempt(e, s, now, p.lastTapAt);
  }
  chargeIdle(e, s, now);

  // Give up mode: after the set time without touching, pause and ask to continue.
  // Not during a break or an attempt in progress.
  if (
    !e.touching &&
    p.attemptStartedAt === null &&
    now - p.idleSince >= s.giveUpIdleSeconds * 1000
  ) {
    e.phase = 'confirm';
    e.confirmEndsAt = now + GIVE_UP_CONFIRM_MS;
    return;
  }

  if (p.type === 'break' && promptProgress(p, now) >= p.durationMs) {
    completePrompt(e, s, baseGoalMs, 0, now);
  } else if ((p.type === 'hold' || p.type === 'tap') && p.attemptStartedAt !== null) {
    // The goal is only checked once the prompt is fully done (in completePrompt), so
    // reaching it partway through a hold still means finishing the hold first.
    if (promptProgress(p, now) >= p.durationMs) {
      completePrompt(e, s, baseGoalMs, p.durationMs, now);
    }
  }
}

export function useTapGame(settings: GameSettings, baseGoalMs: number) {
  const engineRef = useRef<Engine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = {
      phase: 'countdown',
      countdownEndsAt: Date.now() + COUNTDOWN_MS,
      confirmEndsAt: 0,
      revealAt: 0,
      bankedMs: 0,
      penaltyMs: 0,
      mercyAddedMs: 0,
      idleChargedUntil: 0,
      touching: false,
      started: false,
      cleared: 0,
      promptCount: 0,
      prompt: null,
      notice: null,
    };
  }
  const engine = engineRef.current;
  const [state, setState] = useState(() => snapshot(engine, baseGoalMs, Date.now()));

  const publish = useCallback(
    (now: number) => setState(snapshot(engine, baseGoalMs, now)),
    [engine, baseGoalMs],
  );

  // The loop keeps running after giving up so the photo unlock countdown stays live.
  const finished = state.phase === 'won' || state.phase === 'revealed' || state.phase === 'denied';

  useEffect(() => {
    if (finished) return;
    let frame = requestAnimationFrame(function loop() {
      const now = Date.now();
      tick(engine, settings, baseGoalMs, now);
      publish(now);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [finished, engine, settings, baseGoalMs, publish]);

  const onPressIn = useCallback(() => {
    const now = Date.now();
    tick(engine, settings, baseGoalMs, now);
    chargeIdle(engine, settings, now);
    engine.touching = true;
    const p = engine.prompt;
    // The first touch starts the game, and also counts toward the first prompt.
    if (!engine.started && engine.phase === 'prompt' && p) {
      engine.started = true;
      p.idleSince = now;
      p.lastTapAt = now;
      engine.idleChargedUntil = now;
    }
    // The continue tap only resumes the game; it doesn't count toward the prompt.
    if (engine.phase === 'confirm' && p) {
      engine.phase = 'prompt';
      p.idleSince = now;
      engine.idleChargedUntil = now;
      notify(engine, 'Continue!', now);
      return publish(now);
    }
    if (engine.phase !== 'prompt' || !p || p.type === 'break') return publish(now);

    if (p.type === 'tap') {
      // The first tap starts the wait; extra taps before it's over are ignored.
      // tick() banks the credit and shows the next prompt once the wait ends.
      if (p.attemptStartedAt === null) p.attemptStartedAt = now;
    } else {
      if (p.attemptStartedAt === null) p.attemptStartedAt = now;
      p.lastTapAt = now;
      // Like holds, a Quick has to be finished before the goal is checked.
      if (p.type === 'ff' && promptProgress(p, now) >= p.durationMs) {
        completePrompt(engine, settings, baseGoalMs, p.durationMs, now);
      }
    }
    publish(now);
  }, [engine, settings, baseGoalMs, publish]);

  // Called when the last finger leaves the screen.
  const onRelease = useCallback(() => {
    const now = Date.now();
    tick(engine, settings, baseGoalMs, now);
    engine.touching = false;
    const p = engine.prompt;
    if (engine.phase === 'prompt' && p) {
      if (p.type === 'hold' && p.attemptStartedAt !== null) breakAttempt(engine, settings, now, now);
      else if (p.attemptStartedAt === null) p.idleSince = now;
    }
    publish(now);
  }, [engine, settings, baseGoalMs, publish]);

  return { state, onPressIn, onRelease };
}
