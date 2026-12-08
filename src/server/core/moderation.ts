import { reddit, redis } from '@devvit/web/server';
import { removedKey } from './puzzles';

export const puzzlePostKey = (id: string) => `puzzle:${id}:post`;
export const reportsKey = (id: string) => `puzzle:${id}:reports`;
export const REPORT_THRESHOLD = 3;

/** Hides a puzzle everywhere. Optionally deletes its Reddit post too. */
export async function removePuzzle(id: string, opts: { deletePost: boolean }): Promise<void> {
  await redis.set(removedKey(id), '1');
  if (!opts.deletePost) return;

  const postId = await redis.get(puzzlePostKey(id));
  if (!postId) return;
  try {
    const post = await reddit.getPostById(postId as `t3_${string}`);
    await post.delete();
  } catch (err) {
    console.error('post delete failed', err); // the puzzle is already hidden either way
  }
}