import { redis } from '@devvit/web/server';

export const puzzleBoardKey = (id: string) => `lb:puzzle:${id}`;

export async function recordPuzzleWin(id: string, username: string, score: number): Promise<void> {
  await redis.zAdd(puzzleBoardKey(id), { member: username, score });
}