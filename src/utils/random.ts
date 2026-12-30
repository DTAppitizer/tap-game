import type { GameSettings, PromptType } from '../constants/game';

export function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

// Goal for one game, in ms. Random goals are re-rolled every time a game starts.
export function resolveGoalMs(settings: GameSettings) {
  return settings.goalMode === 'random'
    ? randomDurationMs(settings.goalMinSeconds, settings.goalMaxSeconds)
    : Math.round(settings.goalSeconds * 1000);
}

// Only prompt types that are switched on can be picked; their chances add up to 100.
// A break never follows a break, so a run of rests can't stall the game.
export function pickPromptType(settings: GameSettings, previous: PromptType | null): PromptType {
  const weighted: [PromptType, number][] = [
    ['tap', settings.tapEnabled ? settings.tapChance : 0],
    ['hold', settings.holdEnabled ? settings.holdChance : 0],
    ['ff', settings.ffEnabled ? settings.ffChance : 0],
    ['break', settings.breakEnabled ? settings.breakChance : 0],
  ];
  const available = weighted.filter(([type, chance]) => chance > 0 && !(type === 'break' && previous === 'break'));
  let roll = Math.random() * available.reduce((sum, [, chance]) => sum + chance, 0);
  for (const [type, chance] of available) {
    if (roll < chance) return type;
    roll -= chance;
  }
  return available[available.length - 1][0];
}

// Random duration between min and max seconds, rounded to a tenth of a second
// so the number shown on screen is exactly what the player must do.
export function randomDurationMs(minSeconds: number, maxSeconds: number) {
  return Math.round(randomBetween(minSeconds, maxSeconds) * 10) * 100;
}
