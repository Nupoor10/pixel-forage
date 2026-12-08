import { redis } from '@devvit/web/server';
import type { StatsView } from '../../shared/types';

export type StreakData = {
  current: number;
  best: number;
  lastWonDate: string | null;
  wins: number;
  played: number;
  totalScore: number;
};

export const streakKey = (userId: string) => `streak:${userId}`;
export const dailyBoardKey = (date: string) => `lb:daily:${date}`;
export const ALLTIME_BOARD_KEY = 'lb:alltime';

const THIRTY_DAYS = 30 * 24 * 60 * 60;

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function loadStreak(userId: string): Promise<StreakData> {
  const raw = await redis.get(streakKey(userId));
  return raw
    ? (JSON.parse(raw) as StreakData)
    : { current: 0, best: 0, lastWonDate: null, wins: 0, played: 0, totalScore: 0 };
}

/** The streak a player should see today: it lapses if they missed yesterday. */
export function toStatsView(s: StreakData, today: string): StatsView {
  const alive = s.lastWonDate === today || s.lastWonDate === addDays(today, -1);
  return {
    streak: alive ? s.current : 0,
    bestStreak: s.best,
    wins: s.wins,
    played: s.played,
    totalScore: s.totalScore,
  };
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
  s.played += 1;

  if (won) {
    s.current = s.lastWonDate === addDays(date, -1) ? s.current + 1 : 1;
    s.best = Math.max(s.best, s.current);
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
}