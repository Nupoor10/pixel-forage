import { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import { context, media, reddit, redis } from '@devvit/web/server';
import type {
  ContextView,
  CreateResult,
  GuessResponse,
  LeaderboardScope,
  LeaderboardView,
  PostKind,
  PuzzleView,
  StatsView,
  Status,
} from '../../shared/types';
import { LIMITS } from '../../shared/limits';
import { RULES, potentialScore } from '../../shared/rules';
import { dateKey, getDailyPuzzle, getPuzzleById, saveCommunityPuzzle, type Puzzle } from '../core/puzzles';
import { isCorrect } from '../core/answers';
import { validateCreateInput } from '../core/validate';
import { puzzleBoardKey, recordPuzzleWin, syncPuzzleScores } from '../core/community';
import { getPostMeta } from '../core/postMeta';
import { createCommunityPost } from '../core/puzzlePost';
import { REPORT_THRESHOLD, removePuzzle, reportsKey } from '../core/moderation';
import {
  ALLTIME_BOARD_KEY,
  dailyBoardKey,
  loadStreak,
  recordResult,
  refreshStreakBoardEntry,
  STREAK_BOARD_KEY,
  toStatsView,
  topStreaks,
} from '../core/stats';

type State = { step: number; wrong: string[]; hints: number; status: Status; score: number };
type Current = { puzzle: Puzzle; kind: PostKind; date: string | null };

export const api = new Hono();
const LEADERBOARD_TOP_N = 10;

const needLogin = { error: 'Please log in to play.' };
const ownPuzzle = { error: "You created this puzzle, so you can't play it." };

/** Which puzzle does the post we are running in show? */
async function resolveCurrent(): Promise<Current | null> {
  const postId = context.postId;
  const meta = postId ? await getPostMeta(postId) : null;
  if (!meta) {
    // Unknown or very old post: behave like today's daily.
    return { puzzle: getDailyPuzzle(), kind: 'daily', date: dateKey() };
  }
  const puzzle = await getPuzzleById(meta.puzzleId);
  return puzzle ? { puzzle, kind: meta.kind, date: meta.date } : null;
}

const stateKey = (cur: Current, userId: string) =>
  cur.kind === 'daily'
    ? `state:v4:${cur.date}:${cur.puzzle.id}:${userId}`
    : `state:v4:${cur.puzzle.id}:${userId}`;

async function loadState(cur: Current, userId: string): Promise<State> {
  const raw = await redis.get(stateKey(cur, userId));
  return raw ? (JSON.parse(raw) as State) : { step: 0, wrong: [], hints: 0, status: 'playing', score: 0 };
}

const saveState = (cur: Current, userId: string, s: State) =>
  redis.set(stateKey(cur, userId), JSON.stringify(s));

const isOwnerOf = (cur: Current, username: string | undefined | null) =>
  cur.kind === 'community' && !!username && username === cur.puzzle.creator;

function toView(cur: Current, s: State, username: string | undefined | null): PuzzleView {
  const p = cur.puzzle;
  const rules = RULES[p.difficulty];
  const done = s.status !== 'playing';
  const owner = isOwnerOf(cur, username);
  const lastStep = rules.levels.length - 1;
  const step = done ? lastStep : s.step;
  const maxHints = Math.min(rules.maxHints, p.hints.length);

  return {
    kind: cur.kind,
    date: cur.date,
    creator: p.creator ?? null,
    isOwner: owner,
    difficulty: p.difficulty,
    category: p.category,
    categoryLabel: p.category === 'Others' ? p.customCategory?.trim() || 'Others' : p.category,
    step,
    totalSteps: rules.levels.length,
    imageUrl: p.levelImages[rules.levels[step]!]!,
    status: s.status,
    wrongGuesses: s.wrong,
    maxAttempts: rules.maxAttempts,
    hints: p.hints.slice(0, s.hints),
    hintsRemaining: done || owner ? 0 : maxHints - s.hints,
    revealPenalty: rules.revealPenalty,
    wrongPenalty: rules.wrongPenalty,
    hintPenalty: rules.hintPenalty,
    canReveal: !done && !owner && s.step < lastStep,
    score: done
      ? s.score
      : potentialScore(rules, { steps: s.step, wrong: s.wrong.length, hints: s.hints }),
    ...(done ? { reveal: { answer: p.answer, fact: p.fact } } : {}),
  };
}

async function underLimit(key: string, max: number): Promise<boolean> {
  const n = await redis.incrBy(key, 1);
  if (n === 1) await redis.expire(key, 2 * 24 * 60 * 60);
  return n <= max;
}

// ───────────────────────── context ─────────────────────────

api.get('/context', async (c) => {
  const cur = await resolveCurrent();
  const username = (await reddit.getCurrentUsername()) ?? null;
  const creator = cur?.kind === 'community' ? (cur.puzzle.creator ?? null) : null;
  return c.json<ContextView>({
    kind: cur?.kind ?? 'daily',
    username,
    creator,
    isOwner: !!username && username === creator,
    date: cur?.date ?? null,
  });
});

// ───────────────────────── play ─────────────────────────

api.get('/puzzle', async (c) => {
  const userId = context.userId;
  if (!userId) return c.json(needLogin, 401);
  const cur = await resolveCurrent();
  if (!cur) return c.json({ error: 'Puzzle not found.' }, 404);
  const username = await reddit.getCurrentUsername();
  return c.json(toView(cur, await loadState(cur, userId), username));
});

// POST /api/guess  { guess: string }
api.post('/guess', async (c) => {
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  if (!userId || !username) return c.json(needLogin, 401);

  const cur = await resolveCurrent();
  if (!cur) return c.json({ error: 'Puzzle not found.' }, 404);
  if (isOwnerOf(cur, username)) return c.json(ownPuzzle, 403);

  const body = await c.req.json<{ guess?: string }>().catch(() => ({}) as { guess?: string });
  const guess = (body.guess ?? '').trim().slice(0, 100);
  if (!guess) return c.json({ error: 'Empty guess.' }, 400);

  const p = cur.puzzle;
  const rules = RULES[p.difficulty];
  const s = await loadState(cur, userId);

  if (s.status !== 'playing') {
    return c.json<GuessResponse>({ correct: s.status === 'won', view: toView(cur, s, username) });
  }

  const correct = isCorrect(guess, [p.answer, ...p.accepted]);
  if (correct) {
    s.status = 'won';
    s.score = potentialScore(rules, { steps: s.step, wrong: s.wrong.length, hints: s.hints });
  } else {
    s.wrong.push(guess);
    if (s.wrong.length >= rules.maxAttempts) {
      s.status = 'lost';
      s.score = 0;
    }
  }
  await saveState(cur, userId, s);

  if (s.status !== 'playing') {
    if (cur.kind === 'daily') {
      // Streaks and the daily board only count on the post's own UTC day.
      if (cur.date === dateKey()) {
        await recordResult({ userId, username, date: cur.date, won: s.status === 'won', score: s.score });
      }
    } else if (s.status === 'won') {
      await recordPuzzleWin(p.id, username, s.score);
    }
  }

  return c.json<GuessResponse>({ correct, view: toView(cur, s, username) });
});

api.post('/reveal', async (c) => {
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  if (!userId) return c.json(needLogin, 401);
  const cur = await resolveCurrent();
  if (!cur) return c.json({ error: 'Puzzle not found.' }, 404);
  if (isOwnerOf(cur, username)) return c.json(ownPuzzle, 403);

  const rules = RULES[cur.puzzle.difficulty];
  const s = await loadState(cur, userId);
  if (s.status === 'playing' && s.step < rules.levels.length - 1) {
    s.step += 1;
    await saveState(cur, userId, s);
  }
  return c.json(toView(cur, s, username));
});

api.post('/hint', async (c) => {
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  if (!userId) return c.json(needLogin, 401);
  const cur = await resolveCurrent();
  if (!cur) return c.json({ error: 'Puzzle not found.' }, 404);
  if (isOwnerOf(cur, username)) return c.json(ownPuzzle, 403);

  const rules = RULES[cur.puzzle.difficulty];
  const s = await loadState(cur, userId);
  const maxHints = Math.min(rules.maxHints, cur.puzzle.hints.length);
  if (s.status === 'playing' && s.hints < maxHints) {
    s.hints += 1;
    await saveState(cur, userId, s);
  }
  return c.json(toView(cur, s, username));
});

// ───────────────────────── stats / leaderboard ─────────────────────────

api.get('/stats', async (c) => {
  const userId = context.userId;
  if (!userId) return c.json(needLogin, 401);
  const today = dateKey();
  const username = await reddit.getCurrentUsername();
  const streak = username
    ? await refreshStreakBoardEntry(userId, username, today)
    : await loadStreak(userId);
  const totalScore = username ? await redis.zScore(ALLTIME_BOARD_KEY, username) : undefined;
  const stats: StatsView = toStatsView(streak, today, totalScore ?? streak.totalScore);
  return c.json(stats);
});

// GET /api/leaderboard?scope=scores|streaks
api.get('/leaderboard', async (c) => {
  const requestedScope = c.req.query('scope');
  const scope: LeaderboardScope =
    requestedScope === 'scores' || requestedScope === 'streaks' || requestedScope === 'alltime'
      ? requestedScope
      : 'post';

  let key: string;
  let label: string;
  const today = dateKey();
  if (scope === 'scores' || scope === 'alltime') {
    const cur = await resolveCurrent();
    if (cur?.kind === 'community') await syncPuzzleScores(cur.puzzle.id);
    key = ALLTIME_BOARD_KEY;
    label = 'Total score · all puzzles';
  } else if (scope === 'streaks') {
    const userId = context.userId;
    const username = await reddit.getCurrentUsername();
    if (userId && username) await refreshStreakBoardEntry(userId, username, today);
    key = STREAK_BOARD_KEY;
    label = 'Daily streaks';
  } else {
    const cur = await resolveCurrent();
    if (!cur) return c.json({ error: 'Puzzle not found.' }, 404);
    if (cur.kind === 'daily') {
      key = dailyBoardKey(cur.date!);
      label = `Daily · ${cur.date}`;
    } else {
      key = puzzleBoardKey(cur.puzzle.id);
      label = 'This puzzle';
    }
  }

  const top =
    scope === 'streaks'
      ? (await topStreaks(today, LEADERBOARD_TOP_N)).map((entry) => ({
          member: entry.username,
          score: entry.score,
        }))
      : await redis.zRange(key, 0, LEADERBOARD_TOP_N - 1, { by: 'rank', reverse: true });
  const entries = top.map((e, i) => ({ rank: i + 1, username: e.member, score: e.score }));

  let me: LeaderboardView['me'] = null;
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  const member = scope === 'streaks' ? userId : username;
  if (username && member) {
    const [score, rank, total] = await Promise.all([
      redis.zScore(key, member),
      redis.zRank(key, member),
      redis.zCard(key),
    ]);
    if (score !== undefined && rank !== undefined) me = { rank: total - rank, username, score };
  }

  return c.json<LeaderboardView>({
    scope: scope === 'alltime' ? 'scores' : scope,
    label,
    entries,
    me,
  });
});

// ───────────────────────── moderation ─────────────────────────

api.post('/report', async (c) => {
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  if (!userId || !username) return c.json(needLogin, 401);

  const cur = await resolveCurrent();
  if (!cur || cur.kind !== 'community') return c.json({ error: 'Puzzle not found.' }, 404);
  if (isOwnerOf(cur, username)) return c.json({ error: "You can't report your own puzzle." }, 400);

  await redis.zAdd(reportsKey(cur.puzzle.id), { member: userId, score: Date.now() });
  const hidden = (await redis.zCard(reportsKey(cur.puzzle.id))) >= REPORT_THRESHOLD;
  if (hidden) await removePuzzle(cur.puzzle.id, { deletePost: false });
  return c.json({ ok: true, hidden });
});

api.post('/puzzle/delete', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return c.json(needLogin, 401);

  const cur = await resolveCurrent();
  if (!cur || cur.kind !== 'community') return c.json({ error: 'Puzzle not found.' }, 404);
  if (!isOwnerOf(cur, username)) return c.json({ error: 'Only the creator can delete this puzzle.' }, 403);

  await removePuzzle(cur.puzzle.id, { deletePost: true });
  return c.json({ ok: true });
});

// ───────────────────────── creation ─────────────────────────

const DATA_URL_RE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

api.post('/create/upload', async (c) => {
  const userId = context.userId;
  if (!userId) return c.json(needLogin, 401);

  const body = await c.req
    .json<{ level?: number; dataUrl?: string }>()
    .catch(() => ({}) as { level?: number; dataUrl?: string });

  if (typeof body.level !== 'number' || ![0, 1, 2, 3, 4].includes(body.level)) {
    return c.json({ error: 'Bad level.' }, 400);
  }
  const dataUrl = body.dataUrl;
  if (typeof dataUrl !== 'string' || dataUrl.length > LIMITS.dataUrlChars || !DATA_URL_RE.test(dataUrl)) {
    return c.json({ error: 'Invalid or too-large image.' }, 400);
  }
  if (!(await underLimit(`rl:upload:${dateKey()}:${userId}`, LIMITS.uploadsPerDay))) {
    return c.json({ error: 'Daily upload limit reached. Try again tomorrow.' }, 429);
  }

  try {
    const res = await media.upload({ url: dataUrl, type: 'image' });
    return c.json({ url: res.mediaUrl });
  } catch (err) {
    console.error('media.upload failed', err);
    return c.json({ error: 'Image upload failed. Please try again.' }, 502);
  }
});

api.post('/create', async (c) => {
  const userId = context.userId;
  const username = await reddit.getCurrentUsername();
  if (!userId || !username) return c.json(needLogin, 401);

  const parsed = validateCreateInput(await c.req.json().catch(() => null));
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const input = parsed.value;

  if (!(await underLimit(`rl:create:${dateKey()}:${userId}`, LIMITS.puzzlesPerDay))) {
    return c.json({ error: `You can publish up to ${LIMITS.puzzlesPerDay} puzzles per day.` }, 429);
  }

  const puzzle: Puzzle = {
    id: randomUUID().replace(/-/g, '').slice(0, 10),
    source: 'community',
    creator: username,
    createdAt: Date.now(),
    answer: input.answer,
    accepted: input.alternates,
    category: input.category,
    ...(input.customCategory ? { customCategory: input.customCategory } : {}),
    difficulty: input.difficulty,
    levelImages: input.levelImages,
    hints: input.hints,
    fact: input.fact,
  };
  await saveCommunityPuzzle(puzzle);

  // The puzzle is saved either way; a failed post shouldn't lose the creator's work.
  let postUrl: string;
  try {
    postUrl = (await createCommunityPost(puzzle)).url;
  } catch (err) {
    console.error('createCommunityPost failed', err);
    await removePuzzle(puzzle.id, { deletePost: false }); // don't leave an unreachable puzzle behind
    return c.json({ error: "We couldn't create the post for your puzzle. Please try again." }, 502);
  }
  return c.json<CreateResult>({ postUrl });
});