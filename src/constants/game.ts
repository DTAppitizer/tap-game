// 'ff' is shown to players as "Quick" (rapid tapping).
// 'break' is a rest: nothing to do until its time runs out.
export type PromptType = 'tap' | 'hold' | 'ff' | 'break';

export type GoalMode = 'fixed' | 'random';

// normal: breaking a hold/FF restarts it. easy: progress is kept.
// hard: restarts, plus time is added to the goal for idling and for breaks.
export type Difficulty = 'normal' | 'easy' | 'hard';

type NumericSettings = {
  goalSeconds: number;
  goalMinSeconds: number;
  goalMaxSeconds: number;
  tapChance: number;
  tapCreditSeconds: number;
  holdChance: number;
  holdMinSeconds: number;
  holdMaxSeconds: number;
  ffChance: number;
  ffMinSeconds: number;
  ffMaxSeconds: number;
  breakChance: number;
  breakMinSeconds: number;
  breakMaxSeconds: number;
  hardBreakSeconds: number;
  hardHoldPenaltySeconds: number;
  hardFfPenaltySeconds: number;
  giveUpIdleSeconds: number;
  giveUpRevealSeconds: number;
  // Mercy mode: when the roll fails, the chance (adding to 100) of each outcome.
  mercyAddTimeChance: number;
  mercyWaitChance: number;
  mercyNoPhotoChance: number;
  mercyWaitMinSeconds: number;
  mercyWaitMaxSeconds: number;
  // Mercy "add time": the most it can add to the goal, in seconds.
  mercyAddTimeMaxSeconds: number;
};

// Settings edited with switches, segments and sliders rather than text fields.
type Choices = {
  goalMode: GoalMode;
  hideTimer: boolean;
  difficulty: Difficulty;
  tapEnabled: boolean;
  holdEnabled: boolean;
  ffEnabled: boolean;
  breakEnabled: boolean;
  mercyEnabled: boolean;
  // Chance (0-100) that reaching the goal shows the photo straight away.
  mercyPercent: number;
  // During an FF prompt, the longest pause between taps before the FF is broken.
  ffMaxGapSeconds: number;
  // Film the player with the front camera until the game ends.
  // Speak the prompts out loud.
  voiceEnabled: boolean;
  recordSession: boolean;
  // Record sound with the session video (prompts then play from recorded clips).
  recordSound: boolean;
};

export type GameSettings = NumericSettings & Choices;

export type NumericField = keyof NumericSettings;

// The menu edits raw text so partially typed values ("1.") don't get clobbered.
export type SettingsForm = Record<NumericField, string> & Choices;

export const DEFAULT_FORM: SettingsForm = {
  goalMode: 'fixed',
  hideTimer: false,
  difficulty: 'normal',
  tapEnabled: true,
  holdEnabled: true,
  ffEnabled: true,
  breakEnabled: false,
  mercyEnabled: false,
  voiceEnabled: true,
  recordSession: false,
  recordSound: true,
  mercyPercent: 50,
  ffMaxGapSeconds: 0.4,
  goalSeconds: '60',
  goalMinSeconds: '30',
  goalMaxSeconds: '90',
  tapChance: '90',
  tapCreditSeconds: '0.5',
  holdChance: '5',
  holdMinSeconds: '5',
  holdMaxSeconds: '10',
  ffChance: '5',
  ffMinSeconds: '5',
  ffMaxSeconds: '10',
  breakChance: '0',
  breakMinSeconds: '2',
  breakMaxSeconds: '5',
  hardBreakSeconds: '5',
  hardHoldPenaltySeconds: '2',
  hardFfPenaltySeconds: '2',
  // Give up mode is always on; the Start button stays disabled if either is cleared.
  giveUpIdleSeconds: '15',
  giveUpRevealSeconds: '120',
  mercyAddTimeChance: '50',
  mercyWaitChance: '50',
  mercyNoPhotoChance: '0',
  mercyWaitMinSeconds: '60',
  mercyWaitMaxSeconds: '120',
  mercyAddTimeMaxSeconds: '30',
};

// Countdown shown after pressing Start, before the goal clock begins.
export const COUNTDOWN_MS = 3000;
export const FF_MAX_GAP_MIN_SECONDS = 0.1;
export const FF_MAX_GAP_MAX_SECONDS = 2;
// Give up mode: how long the "Tap if you want to continue" countdown lasts.
export const GIVE_UP_CONFIRM_MS = 30_000;
// Mercy mode "add time" outcome: extra goal time as a fraction of the starting goal.
export const MERCY_EXTRA_GOAL_FRACTION: [number, number] = [0.1, 0.5];
// How long a feedback message ("Restart", "+2.0s") stays on screen.
export const NOTICE_MS = 1200;

export const COLORS = {
  background: '#0E0F13',
  surface: '#1A1C23',
  border: '#2A2D37',
  text: '#F4F5F7',
  muted: '#8B90A0',
  accent: '#4F8CFF',
  success: '#3DD68C',
  danger: '#FF5C6C',
  tap: '#2F6FED',
  hold: '#E89A1C',
  ff: '#D9345A',
  break: '#1F9E7A',
};
