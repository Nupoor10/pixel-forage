import { context, reddit, redis } from '@devvit/web/server';
import { dateKey, getDailyPuzzle, type Puzzle } from './puzzles';
import { savePostMeta } from './postMeta';
import { puzzlePostKey } from './moderation';

type Created = { postId: string; url: string };

/** One daily post per UTC day. Returns the existing one if it was already made. */
export async function createDailyPost(): Promise<Created & { existed: boolean }> {
  const subredditName = context.subredditName;
  if (!subredditName) throw new Error('subredditName is required');

  const date = dateKey();
  const existing = await redis.get(`dailypost:${date}`);
  if (existing) return { ...(JSON.parse(existing) as Created), existed: true };

  const puzzle = getDailyPuzzle();
  const post = await reddit.submitCustomPost({
    subredditName,
    title: `Pixel Forage · Daily puzzle · ${date}`,
    textFallback: { text: "Today's Pixel Forage puzzle. Open it in the Reddit app or on the web to play." },
  });
  await savePostMeta(post.id, { kind: 'daily', puzzleId: puzzle.id, date });

  const created: Created = { postId: post.id, url: post.url };
  await redis.set(`dailypost:${date}`, JSON.stringify(created));
  return { ...created, existed: false };
}

export async function createCommunityPost(p: Puzzle): Promise<Created> {
  const subredditName = context.subredditName;
  if (!subredditName) throw new Error('subredditName is required');

  const post = await reddit.submitCustomPost({
    subredditName,
    // Never put the answer in the title.
    title: `Pixel Forage · Community puzzle by u/${p.creator ?? 'unknown'} · ${p.difficulty}`,
    textFallback: {
      text: `A ${p.difficulty} Pixel Forage puzzle by u/${p.creator ?? 'unknown'}. Open it in the Reddit app or on the web to play.`,
    },
  });
  await savePostMeta(post.id, { kind: 'community', puzzleId: p.id, date: null });
  await redis.set(puzzlePostKey(p.id), post.id);
  return { postId: post.id, url: post.url };
}