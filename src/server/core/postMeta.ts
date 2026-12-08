import { redis } from '@devvit/web/server';
import type { PostKind } from '../../shared/types';

export type PostMeta = { kind: PostKind; puzzleId: string; date: string | null };

const metaKey = (postId: string) => `postmeta:${postId}`;
const legacyKey = (postId: string) => `post:${postId}`; // posts made in Step 6 (community puzzles)

export async function savePostMeta(postId: string, meta: PostMeta): Promise<void> {
  await redis.set(metaKey(postId), JSON.stringify(meta));
}

export async function getPostMeta(postId: string): Promise<PostMeta | null> {
  const raw = await redis.get(metaKey(postId));
  if (raw) return JSON.parse(raw) as PostMeta;
  const legacy = await redis.get(legacyKey(postId));
  return legacy ? { kind: 'community', puzzleId: legacy, date: null } : null;
}