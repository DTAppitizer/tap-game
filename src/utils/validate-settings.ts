import type { GameSettings, NumericField, SettingsForm } from '../constants/game';

export type ValidationResult =
  | { ok: true; settings: GameSettings }
  | { ok: false; errors: string[] };

const NUMERIC_FIELDS: NumericField[] = [
  'goalSeconds',
  'goalMinSeconds',
  'goalMaxSeconds',
  'tapChance',
  'tapCreditSeconds',
  'holdChance',
  'holdMinSeconds',
  'holdMaxSeconds',
  'ffChance',
  'ffMinSeconds',
  'ffMaxSeconds',
  'breakChance',
  'breakMinSeconds',
  'breakMaxSeconds',
  'hardBreakSeconds',
  'hardHoldPenaltySeconds',
  'hardFfPenaltySeconds',
  'giveUpIdleSeconds',
  'giveUpRevealSeconds',
  'mercyAddTimeChance',
  'mercyWaitChance',
  'mercyNoPhotoChance',
  'mercyWaitMinSeconds',
  'mercyWaitMaxSeconds',
  'mercyAddTimeMaxSeconds',
];

export function parse(value: string) {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '') return NaN;
  return Number(trimmed);
}

// Chances of the prompt types that are switched on; switched-off ones are ignored.
function enabledChances(form: SettingsForm): [string, number][] {
  const all: [string, boolean, string][] = [
    ['Tap', form.tapEnabled, form.tapChance],
    ['Hold', form.holdEnabled, form.holdChance],
    ['Quick', form.ffEnabled, form.ffChance],
    ['Break', form.breakEnabled, form.breakChance],
  ];
  return all.filter(([, enabled]) => enabled).map(([label, , chance]) => [label, parse(chance)]);
}

export function mercyChanceTotal(form: SettingsForm) {
  return [form.mercyAddTimeChance, form.mercyWaitChance, form.mercyNoPhotoChance]
    .map(parse)
    .reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
}

export function chanceTotal(form: SettingsForm) {
  return enabledChances(form).reduce((sum, [, n]) => sum + (Number.isFinite(n) ? n : 0), 0);
}

function checkRange(errors: string[], label: string, min: number, max: number) {
  if (!Number.isFinite(min) || min <= 0) {
    errors.push(`${label} min must be more than 0 seconds.`);
  } else if (!Number.isFinite(max) || max < min) {
    errors.push(`${label} max must be at least the ${label} min.`);
  }
}

export function validateSettings(form: SettingsForm): ValidationResult {
  const s: GameSettings = { ...form } as unknown as GameSettings;
  for (const field of NUMERIC_FIELDS) s[field] = parse(form[field]);
  const errors: string[] = [];

  if (s.goalMode === 'random') {
    checkRange(errors, 'Goal', s.goalMinSeconds, s.goalMaxSeconds);
  } else if (!Number.isFinite(s.goalSeconds) || s.goalSeconds <= 0) {
    errors.push('Goal must be more than 0 seconds.');
  }

  const chances = enabledChances(form);
  const badChance = chances.find(([, c]) => !Number.isFinite(c) || c < 0 || c > 100);
  if (chances.length === 0) {
    errors.push('Turn on at least one prompt type.');
  } else if (badChance) {
    errors.push(`${badChance[0]} chance must be between 0 and 100%.`);
  } else if (Math.abs(chanceTotal(form) - 100) > 0.001) {
    errors.push(`${chances.map(([label]) => label).join(', ')} chances must add up to 100%.`);
  }

  if (s.tapEnabled && (!Number.isFinite(s.tapCreditSeconds) || s.tapCreditSeconds <= 0)) {
    errors.push('Each tap must earn more than 0 seconds.');
  }
  if (s.holdEnabled && s.holdChance > 0) checkRange(errors, 'Hold', s.holdMinSeconds, s.holdMaxSeconds);
  if (s.ffEnabled && s.ffChance > 0) checkRange(errors, 'Quick', s.ffMinSeconds, s.ffMaxSeconds);
  if (s.breakEnabled && s.breakChance > 0) {
    checkRange(errors, 'Break', s.breakMinSeconds, s.breakMaxSeconds);
  }
  if (chances.length > 0 && chances.every(([label, c]) => label === 'Break' || c === 0)) {
    errors.push('At least one Tap, Hold or Quick chance must be above 0%.');
  }

  if (s.difficulty === 'hard') {
    const hard: [string, number][] = [
      ['No-touch break time', s.hardBreakSeconds],
      ['Hold penalty', s.hardHoldPenaltySeconds],
      ['Quick penalty', s.hardFfPenaltySeconds],
    ];
    for (const [label, value] of hard) {
      if (!Number.isFinite(value) || value < 0) errors.push(`${label} must be 0 seconds or more.`);
    }
  }

  // Give up mode is required: both fields must be filled in before the game can start.
  if (form.giveUpIdleSeconds.trim() === '') {
    errors.push('Give up mode: enter the no-touch time to ask.');
  } else if (!Number.isFinite(s.giveUpIdleSeconds) || s.giveUpIdleSeconds <= 0) {
    errors.push('Give up idle time must be more than 0 seconds.');
  }
  if (form.giveUpRevealSeconds.trim() === '') {
    errors.push('Give up mode: enter when the photo unlocks after giving up.');
  } else if (!Number.isFinite(s.giveUpRevealSeconds) || s.giveUpRevealSeconds < 0) {
    errors.push('Photo unlock time must be 0 seconds or more.');
  }

  if (s.mercyEnabled) {
    const outcomes: [string, number][] = [
      ['Add time', s.mercyAddTimeChance],
      ['Wait', s.mercyWaitChance],
      ['No photo', s.mercyNoPhotoChance],
    ];
    const bad = outcomes.find(([, c]) => !Number.isFinite(c) || c < 0 || c > 100);
    if (bad) {
      errors.push(`Mercy ${bad[0]} chance must be between 0 and 100%.`);
    } else if (Math.abs(mercyChanceTotal(form) - 100) > 0.001) {
      errors.push('Mercy outcome chances must add up to 100%.');
    }
    if (s.mercyAddTimeChance > 0 && (!Number.isFinite(s.mercyAddTimeMaxSeconds) || s.mercyAddTimeMaxSeconds <= 0)) {
      errors.push('Mercy add time max must be more than 0 seconds.');
    }
    if (s.mercyWaitChance > 0) checkRange(errors, 'Mercy wait', s.mercyWaitMinSeconds, s.mercyWaitMaxSeconds);
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, settings: s };
}
