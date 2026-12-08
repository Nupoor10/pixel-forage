export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

// 10 categories plus "Others" (which can carry a short free-text label).
export const CATEGORIES = [
  'Landmarks',
  'Animals',
  'Paintings',
  'People',
  'Food',
  'Inventions',
  'Objects',
  'Nature',
  'Sports',
  'Vehicles',
  'Others',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<Category, string> = {
  Landmarks: '🏛️',
  Animals: '🦁',
  Paintings: '🖼️',
  People: '🧑',
  Food: '🍜',
  Inventions: '💡',
  Objects: '🔑',
  Nature: '🌿',
  Sports: '⚽',
  Vehicles: '🚗',
  Others: '🧩',
};

export type Status = 'playing' | 'won' | 'lost';
export type PostKind = 'daily' | 'community';

export type PuzzleView = {
  kind: PostKind;
  date: string | null; // UTC day for daily posts
  creator: string | null;
  isOwner: boolean; // the viewer created this puzzle (they cannot play it)
  difficulty: Difficulty;
  category: Category;
  categoryLabel: string; // custom text for "Others", else the category name
  step: number;
  totalSteps: number;
  imageUrl: string;
  status: Status;
  wrongGuesses: string[];
  maxAttempts: number;
  hints: string[];
  hintsRemaining: number; // 0 means: hide the "Get a hint" button
  revealPenalty: number;
  wrongPenalty: number;
  hintPenalty: number;
  canReveal: boolean;
  score: number; // the "score meter" while playing, the final score when done
  reveal?: { answer: string; fact: string };
};

export type GuessResponse = { correct: boolean; view: PuzzleView };

export type StatsView = {
  streak: number;
  wins: number;
  played: number;
  totalScore: number;
};

export type LeaderboardScope = 'post' | 'alltime' | 'scores' | 'streaks';
export type LeaderboardRow = { rank: number; username: string; score: number };
export type LeaderboardView = {
  scope: LeaderboardScope;
  label: string; // e.g. "Daily · 2026-12-08", "This puzzle", "All-time"
  entries: LeaderboardRow[];
  me: LeaderboardRow | null;
};

export type CreatePuzzleInput = {
  answer: string;
  alternates: string[];
  category: Category;
  customCategory: string; // only used when category is "Others"; '' = none
  difficulty: Difficulty;
  hints: string[];
  fact: string;
  levelImages: string[]; // exactly 5 Reddit-hosted URLs, the last is the original
};
export type CreateResult = { postUrl: string | null };

export type ContextView = {
  kind: PostKind;
  username: string | null;
  creator: string | null;
  isOwner: boolean;
  date: string | null;
};