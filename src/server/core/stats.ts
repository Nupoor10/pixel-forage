import { redis } from '@devvit/web/server';
import type { StatsView } from '../../shared/types';

export type StreakData = {
  current: number;
  lastWonDate: string | null;
  wins: number;
  played: number;
  totalScore: number;
  username?: string;
};

export const streakKey = (userId: string) => `streak:${userId}`;
export const dailyBoardKey = (date: string) => `lb:daily:${date}`;
export const ALLTIME_BOARD_KEY = 'lb:alltime';
export const STREAK_BOARD_KEY = 'lb:streaks';

const THIRTY_DAYS = 30 * 24 * 60 * 60;
const STREAK_PAGE_SIZE = 50;

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function loadStreak(userId: string): Promise<StreakData> {
  const raw = await redis.get(streakKey(userId));
  return raw
    ? (JSON.parse(raw) as StreakData)
    : { current: 0, lastWonDate: null, wins: 0, played: 0, totalScore: 0 };
}

/** The streak a player should see today: it lapses if they missed yesterday. */
export function toStatsView(s: StreakData, today: string, totalScore = s.totalScore): StatsView {
  const alive = s.lastWonDate === today || s.lastWonDate === addDays(today, -1);
  return {
    streak: alive ? s.current : 0,
    wins: s.wins,
    played: s.played,
    totalScore,
  };
}

export async function refreshStreakBoardEntry(userId: string, username: string, today: string): Promise<StreakData> {
  const s = await loadStreak(userId);
  s.username = username;
  await redis.set(streakKey(userId), JSON.stringify(s));
  const current = toStatsView(s, today).streak;
  if (current > 0) await redis.zAdd(STREAK_BOARD_KEY, { member: userId, score: current });
  else await redis.zRem(STREAK_BOARD_KEY, [userId]);
  return s;
}

export async function topStreaks(
  today: string,
  limit: number
): Promise<{ username: string; score: number }[]> {
  const top: { userId: string; username: string; score: number }[] = [];
  const expired: string[] = [];
  const pageSize = Math.max(limit, STREAK_PAGE_SIZE);
  let offset = 0;

  while (top.length < limit) {
    const page = await redis.zRange(STREAK_BOARD_KEY, offset, offset + pageSize - 1, {
      by: 'rank',
      reverse: true,
    });
    if (page.length === 0) break;
    offset += page.length;

    const currentEntries = await Promise.all(
      page.map(async (entry) => {
        const streak = await loadStreak(entry.member);
        return {
          userId: entry.member,
          username: streak.username,
          score: toStatsView(streak, today).streak,
        };
      })
    );

    for (const entry of currentEntries) {
      if (entry.score > 0 && entry.username) {
        top.push({ userId: entry.userId, username: entry.username, score: entry.score });
      } else {
        expired.push(entry.userId);
      }
    }

    if (page.length < pageSize || top.length >= limit) break;
  }

  if (expired.length > 0) await redis.zRem(STREAK_BOARD_KEY, expired);
  return top
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
    .slice(0, limit)
    .map(({ username, score }) => ({ username, score }));
}

export async function recordResult(args: {
  userId: string;
  username: string;
  date: string;
  won: boolean;
  score: number;
}): Promise<void> {
  const { userId, username, date, won, score } = args;
  const s = await loadStreak(userId);
  s.username = username;
  s.played += 1;

  if (won) {
    s.current = s.lastWonDate === addDays(date, -1) ? s.current + 1 : 1;
    s.lastWonDate = date;
    s.wins += 1;
    s.totalScore += score;

    const daily = dailyBoardKey(date);
    await redis.zAdd(daily, { member: username, score });
    await redis.expire(daily, THIRTY_DAYS);
    await redis.zIncrBy(ALLTIME_BOARD_KEY, username, score);
  } else {
    s.current = 0;
  }

  await redis.set(streakKey(userId), JSON.stringify(s));
  if (s.current > 0) await redis.zAdd(STREAK_BOARD_KEY, { member: userId, score: s.current });
  else await redis.zRem(STREAK_BOARD_KEY, [userId]);
}