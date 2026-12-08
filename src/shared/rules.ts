import type { Difficulty } from './types';

export type DifficultyRules = {
  levels: number[]; // indexes into the puzzle's 5 images (0 = 8x8 ... 4 = original)
  maxAttempts: number;
  maxHints: number;
  baseScore: number;
  revealPenalty: number;
  wrongPenalty: number;
  hintPenalty: number;
  showCategory: boolean;
};

export const RULES: Record<Difficulty, DifficultyRules> = {
  easy: {
    levels: [1, 2, 3, 4],
    maxAttempts: 6,
    maxHints: 3,
    baseScore: 600,
    revealPenalty: 100,
    wrongPenalty: 25,
    hintPenalty: 50,
    showCategory: true,
  },
  medium: {
    levels: [0, 1, 2, 3, 4],
    maxAttempts: 5,
    maxHints: 2,
    baseScore: 800,
    revealPenalty: 120,
    wrongPenalty: 40,
    hintPenalty: 80,
    showCategory: true,
  },
  hard: {
    levels: [0, 1, 2, 4],
    maxAttempts: 4,
    maxHints: 1,
    baseScore: 1000,
    revealPenalty: 200,
    wrongPenalty: 75,
    hintPenalty: 150,
    showCategory: true,
  },
  expert: {
    levels: [0, 1, 4],
    maxAttempts: 3,
    maxHints: 0,
    baseScore: 1500,
    revealPenalty: 400,
    wrongPenalty: 150,
    hintPenalty: 0,
    showCategory: false,
  },
};

export const MIN_WIN_SCORE = 50;

export function potentialScore(
  rules: DifficultyRules,
  used: { steps: number; wrong: number; hints: number }
): number {
  const raw =
    rules.baseScore -
    used.steps * rules.revealPenalty -
    used.wrong * rules.wrongPenalty -
    used.hints * rules.hintPenalty;
  return Math.max(MIN_WIN_SCORE, raw);
}