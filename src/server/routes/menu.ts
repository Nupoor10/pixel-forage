import { Hono } from 'hono';
import { removePuzzle } from '../core/moderation';
import { createDailyPost } from '../core/puzzlePost';
import { getPostMeta } from '../core/postMeta';


export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const { url, existed } = await createDailyPost();
    if (existed) return c.json({ showToast: "Today's daily post already exists." }, 200);
    return c.json({ navigateTo: url }, 200);
  } catch (err) {
    console.error('daily post failed', err);
    return c.json({ showToast: 'Failed to create the daily post.' }, 400);
  }
});

menu.post('/puzzle-remove', async (c) => {
  const { targetId } = await c.req.json<{ targetId?: string }>();
  const meta = targetId ? await getPostMeta(targetId) : null;
  if (!meta || meta.kind !== 'community') {
    return c.json({ showToast: 'This post is not a community puzzle.' });
  }
  await removePuzzle(meta.puzzleId, { deletePost: false });
  return c.json({ showToast: 'Puzzle removed. You can now remove the post itself.' });
});