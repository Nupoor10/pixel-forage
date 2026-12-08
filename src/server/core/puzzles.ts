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

const LEGACY_SEED_PUZZLES: Puzzle[] = [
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
];

export const SEED_PUZZLES: Puzzle[] = [
  {
    id: 'shin-chan',
    source: 'seed',
    answer: 'Shin-chan',
    accepted: ['Crayon Shin-chan', 'Shinnosuke Nohara'],
    category: 'Others',
    customCategory: 'Cartoon character',
    difficulty: 'medium',
    levelImages: [
      '/puzzles/shin-chan-1.png',
      '/puzzles/shin-chan-2.png',
      '/puzzles/shin-chan-3.png',
      '/puzzles/shin-chan-4.png',
      '/puzzles/shin-chan-5.jpg',
    ],
    hints: ['This mischievous young cartoon character comes from Japan.', 'His full name is Shinnosuke Nohara.'],
    fact: 'Crayon Shin-chan, created by Yoshito Usui, first appeared as a Japanese manga in 1990.',
  },
  {
    id: 'great-pyramid-giza',
    source: 'seed',
    answer: 'Great Pyramid of Giza',
    accepted: ['Pyramid of Giza', 'Great Pyramid', 'Pyramid of Khufu'],
    category: 'Landmarks',
    difficulty: 'medium',
    levelImages: [
      '/puzzles/great-pyramid-giza-1.png',
      '/puzzles/great-pyramid-giza-2.png',
      '/puzzles/great-pyramid-giza-3.png',
      '/puzzles/great-pyramid-giza-4.png',
      '/puzzles/great-pyramid-giza-5.jpg',
    ],
    hints: ['It is the oldest surviving wonder of the ancient world.', 'It stands on the Giza Plateau in Egypt.'],
    fact: 'The Great Pyramid was built for Pharaoh Khufu and remained the tallest human-made structure for thousands of years.',
  },
  {
    id: 'starry-night',
    source: 'seed',
    answer: 'The Starry Night',
    accepted: ['Starry Night', "Van Gogh's Starry Night", 'The Starry Night by Vincent van Gogh'],
    category: 'Paintings',
    difficulty: 'medium',
    levelImages: [
      '/puzzles/starry-night-1.png',
      '/puzzles/starry-night-2.png',
      '/puzzles/starry-night-3.png',
      '/puzzles/starry-night-4.png',
      '/puzzles/starry-night-5.jpg',
    ],
    hints: ['This painting is famous for its swirling night sky.', 'It was painted by Vincent van Gogh in 1889.'],
    fact: 'Van Gogh painted The Starry Night in 1889 while staying at Saint-Paul-de-Mausole in Saint-Rémy-de-Provence.',
  },
  {
    id: 'holstein-cow',
    source: 'seed',
    answer: 'Holstein cow',
    accepted: ['Holstein', 'Holstein-Friesian cow', 'dairy cow', 'cow'],
    category: 'Animals',
    difficulty: 'easy',
    levelImages: [
      '/puzzles/holstein-cow-1.png',
      '/puzzles/holstein-cow-2.png',
      '/puzzles/holstein-cow-3.png',
      '/puzzles/holstein-cow-4.png',
      '/puzzles/holstein-cow-5.jpg',
    ],
    hints: ['This animal is a well-known dairy breed.', 'Its coat is usually black and white.', 'The breed is named after a region in Europe.'],
    fact: 'Holstein cattle originated in the Netherlands and northern Germany and are known for high milk production.',
  },
  {
    id: 'angelina-jolie',
    source: 'seed',
    answer: 'Angelina Jolie',
    accepted: ['Angelina Jolie Voight'],
    category: 'People',
    difficulty: 'hard',
    levelImages: [
      '/puzzles/angelina-jolie-1.png',
      '/puzzles/angelina-jolie-2.png',
      '/puzzles/angelina-jolie-3.png',
      '/puzzles/angelina-jolie-4.png',
      '/puzzles/angelina-jolie-5.jpg',
    ],
    hints: ['She won an Academy Award for Girl, Interrupted.'],
    fact: 'Angelina Jolie won the Academy Award for Best Supporting Actress for her role in Girl, Interrupted.',
  },
  {
    id: 'cinnamon-rolls',
    source: 'seed',
    answer: 'Cinnamon rolls',
    accepted: ['Cinnamon roll', 'Cinnamon bun', 'Cinnamon buns'],
    category: 'Food',
    difficulty: 'easy',
    levelImages: [
      '/puzzles/cinnamon-rolls-1.png',
      '/puzzles/cinnamon-rolls-2.png',
      '/puzzles/cinnamon-rolls-3.png',
      '/puzzles/cinnamon-rolls-4.png',
      '/puzzles/cinnamon-rolls-5.jpg',
    ],
    hints: ['These sweet pastries are baked in a spiral shape.', 'Their filling commonly includes cinnamon and sugar.', 'They are often topped with icing.'],
    fact: 'Sweden celebrates Kanelbullens dag, or Cinnamon Bun Day, on October 4 each year.',
  },
  {
    id: 'jeep-wrangler',
    source: 'seed',
    answer: 'Jeep Wrangler',
    accepted: ['Jeep', 'Wrangler', 'Jeep Wrangler Rubicon', 'Wrangler Rubicon'],
    category: 'Vehicles',
    difficulty: 'medium',
    levelImages: [
      '/puzzles/jeep-wrangler-1.png',
      '/puzzles/jeep-wrangler-2.png',
      '/puzzles/jeep-wrangler-3.png',
      '/puzzles/jeep-wrangler-4.png',
      '/puzzles/jeep-wrangler-5.jpg',
    ],
    hints: ['This vehicle is designed with off-road driving in mind.', 'Its doors and roof can be removed.'],
    fact: 'The Jeep Wrangler debuted for the 1987 model year as the successor to Jeep\'s CJ series.',
  },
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
  // Keep old seed IDs resolvable for posts already created with them.
  const seed = SEED_PUZZLES.find((p) => p.id === id) ?? LEGACY_SEED_PUZZLES.find((p) => p.id === id);
  if (seed) return seed;
  if (!/^[a-z0-9]{6,12}$/.test(id)) return null;
  if (await redis.get(removedKey(id))) return null;
  const raw = await redis.get(`puzzle:${id}`);
  return raw ? upgrade(JSON.parse(raw)) : null;
}

export async function saveCommunityPuzzle(p: Puzzle): Promise<void> {
  await redis.set(`puzzle:${p.id}`, JSON.stringify(p));
}