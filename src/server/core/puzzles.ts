import { redis } from '@devvit/web/server';
import { DIFFICULTIES, type Category, type Difficulty } from '../../shared/types';

export type Puzzle = {
  id: string;
  source: 'seed' | 'community';
  answer: string;
  accepted: string[]; // extra accepted answers (the main answer is always accepted)
  category: Category;
  customCategory?: string; // label shown when category is "Others"
  difficulty: Difficulty;
  levelImages: string[]; // 5 entries: 8x8, 16x16, 32x32, 64x64, original
  hints: string[];
  fact: string; // one paragraph, shown after the game
  creator?: string;
  createdAt?: number;
};

export const SEED_PUZZLES: Puzzle[] = [
  {
    id: 'taj-mahal',
    source: 'seed',
    answer: 'Taj Mahal',
    accepted: ['taj mahal', 'the taj mahal', 'taj'],
    category: 'Landmarks',
    difficulty: 'medium',
    levelImages: [
      '/puzzles/k3x9q-1.png',
      '/puzzles/k3x9q-2.png',
      '/puzzles/k3x9q-3.png',
      '/puzzles/k3x9q-4.png',
      '/puzzles/k3x9q-5.jpg',
    ],
    hints: ['It was built as a tomb.', 'It is in Agra, India.'],
    fact: 'Built by Mughal emperor Shah Jahan in memory of his wife Mumtaz Mahal, it took roughly 20 years to complete.',
  },
  // Add more seed puzzles here (scripts/make-levels.mjs).
];

export const dateKey = (d = new Date()) => d.toISOString().slice(0, 10); // UTC day
export const removedKey = (id: string) => `puzzle:${id}:removed`;

export function getDailyPuzzle(d = new Date()): Puzzle {
  const dayNumber = Math.floor(d.getTime() / 86_400_000);
  return SEED_PUZZLES[dayNumber % SEED_PUZZLES.length]!;
}

/** Upgrade puzzles saved by older versions: "expert" becomes "hard", facts[] becomes one paragraph. */
function upgrade(raw: unknown): Puzzle {
  const p = raw as Puzzle & { facts?: string[] };
  const difficulty: Difficulty = (DIFFICULTIES as readonly string[]).includes(p.difficulty)
    ? p.difficulty
    : 'hard';
  return { ...p, difficulty, fact: p.fact ?? (p.facts ?? []).join(' ') };
}

export async function getPuzzleById(id: string): Promise<Puzzle | null> {
  const seed = SEED_PUZZLES.find((p) => p.id === id);
  if (seed) return seed;
  if (!/^[a-z0-9]{6,12}$/.test(id)) return null;
  if (await redis.get(removedKey(id))) return null;
  const raw = await redis.get(`puzzle:${id}`);
  return raw ? upgrade(JSON.parse(raw)) : null;
}

export async function saveCommunityPuzzle(p: Puzzle): Promise<void> {
  await redis.set(`puzzle:${p.id}`, JSON.stringify(p));
}