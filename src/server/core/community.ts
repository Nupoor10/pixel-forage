import { redis } from '@devvit/web/server';
import { ALLTIME_BOARD_KEY } from './stats';

export const puzzleBoardKey = (id: string) => `lb:puzzle:${id}`;
const puzzleScoresInAllTimeKey = (id: string) => `lb:puzzle:alltime:${id}`;

export async function syncPuzzleScores(id: string): Promise<void> {
  const entries = await redis.zRange(puzzleBoardKey(id), 0, -1, { by: 'rank' });
  const importedKey = puzzleScoresInAllTimeKey(id);
  for (const entry of entries) {
    const added = await redis.zAdd(importedKey, { member: entry.member, score: entry.score });
    if (added > 0) await redis.zIncrBy(ALLTIME_BOARD_KEY, entry.member, entry.score);
  }
}

export async function recordPuzzleWin(id: string, username: string, score: number): Promise<void> {
  await redis.zAdd(puzzleBoardKey(id), { member: username, score });
  await syncPuzzleScores(id);
}