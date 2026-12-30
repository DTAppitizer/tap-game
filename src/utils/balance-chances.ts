import type { PromptType, SettingsForm } from '../constants/game';
import { parse } from './validate-settings';

const CHANCE_FIELD = {
  tap: 'tapChance',
  hold: 'holdChance',
  ff: 'ffChance',
  break: 'breakChance',
} as const satisfies Record<PromptType, keyof SettingsForm>;

const ENABLED_FIELD = {
  tap: 'tapEnabled',
  hold: 'holdEnabled',
  ff: 'ffEnabled',
  break: 'breakEnabled',
} as const satisfies Record<PromptType, keyof SettingsForm>;

// When a prompt's chance changes, the first switched-on prompt in its list absorbs
// the difference. Tap is always first, so it's the default balancer; with Tap off,
// Hold and Quick (ff) balance each other.
const PARTNERS: Record<PromptType, PromptType[]> = {
  tap: ['hold', 'ff', 'break'],
  hold: ['tap', 'ff', 'break'],
  ff: ['tap', 'hold', 'break'],
  break: ['tap', 'hold', 'ff'],
};

const ALL: PromptType[] = ['tap', 'hold', 'ff', 'break'];

function format(n: number) {
  return String(Math.round(n * 100) / 100);
}

// Sets `target`'s chance so all switched-on chances total 100. Returns null when
// that would need a negative chance, or when another chance isn't a number yet.
function absorb(form: SettingsForm, target: PromptType): SettingsForm | null {
  const others = ALL.filter((t) => t !== target && form[ENABLED_FIELD[t]]).map((t) =>
    parse(form[CHANCE_FIELD[t]]),
  );
  if (others.some((n) => !Number.isFinite(n))) return null;
  const value = 100 - others.reduce((sum, n) => sum + n, 0);
  return value < 0 ? null : { ...form, [CHANCE_FIELD[target]]: format(value) };
}

// The first partner absorbs the difference; if it would go below 0 it drops to 0
// and the next partner takes the rest.
function rebalance(form: SettingsForm, changed: PromptType): SettingsForm {
  // Mid-edit (e.g. the field was just cleared): leave the other chances alone.
  if (form[ENABLED_FIELD[changed]] && !Number.isFinite(parse(form[CHANCE_FIELD[changed]]))) return form;
  const partners = PARTNERS[changed].filter((t) => form[ENABLED_FIELD[t]]);
  let next = form;
  for (const partner of partners) {
    if (!Number.isFinite(parse(next[CHANCE_FIELD[partner]]))) next = { ...next, [CHANCE_FIELD[partner]]: '0' };
  }
  for (const partner of partners) {
    const balanced = absorb(next, partner);
    if (balanced) return balanced;
    next = { ...next, [CHANCE_FIELD[partner]]: '0' };
  }
  return next;
}

export function setChance(form: SettingsForm, type: PromptType, text: string): SettingsForm {
  return rebalance({ ...form, [CHANCE_FIELD[type]]: text }, type);
}

type MercyOutcome = 'addTime' | 'wait' | 'noPhoto';

const MERCY_FIELD = {
  addTime: 'mercyAddTimeChance',
  wait: 'mercyWaitChance',
  noPhoto: 'mercyNoPhotoChance',
} as const satisfies Record<MercyOutcome, keyof SettingsForm>;

// Changing Wait or No photo is absorbed by Add time; changing Add time is absorbed by
// Wait. If the first partner would go below 0, it drops to 0 and the other takes the rest.
const MERCY_PARTNERS: Record<MercyOutcome, [MercyOutcome, MercyOutcome]> = {
  addTime: ['wait', 'noPhoto'],
  wait: ['addTime', 'noPhoto'],
  noPhoto: ['addTime', 'wait'],
};

export function setMercyChance(form: SettingsForm, outcome: MercyOutcome, text: string): SettingsForm {
  const value = Math.min(100, Math.max(0, parse(text) || 0));
  const next: SettingsForm = { ...form, [MERCY_FIELD[outcome]]: format(value) };
  const [first, second] = MERCY_PARTNERS[outcome];
  const secondValue = Math.max(0, parse(next[MERCY_FIELD[second]]) || 0);
  const firstValue = 100 - value - secondValue;
  if (firstValue >= 0) {
    return { ...next, [MERCY_FIELD[first]]: format(firstValue), [MERCY_FIELD[second]]: format(secondValue) };
  }
  return { ...next, [MERCY_FIELD[first]]: '0', [MERCY_FIELD[second]]: format(100 - value) };
}

export function setEnabled(form: SettingsForm, type: PromptType, enabled: boolean): SettingsForm {
  const next = { ...form, [ENABLED_FIELD[type]]: enabled };
  // Switching Tap back on makes it the balancer again.
  if (enabled && type === 'tap') return absorb(next, 'tap') ?? rebalance(next, 'tap');
  return rebalance(next, type);
}
