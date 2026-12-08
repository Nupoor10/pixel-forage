import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ContextView, LeaderboardScope, LeaderboardView, StatsView } from '../shared/types';
import { call } from './http';
import { Screen, TopBar } from './ui';

export function Leaderboard() {
  const [ctx, setCtx] = useState<ContextView | null>(null);
  const [stats, setStats] = useState<StatsView | null>(null);
  const [scope, setScope] = useState<LeaderboardScope>('scores');
  const [result, setResult] = useState<{
    scope: LeaderboardScope;
    data: LeaderboardView | null;
    error: string;
  }>({ scope: 'scores', data: null, error: '' });

  useEffect(() => {
    call<ContextView>('/api/context').then(setCtx).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    call<LeaderboardView>(`/api/leaderboard?scope=${scope}`)
      .then(async (result) => {
        if (cancelled) return;
        setResult({ scope, data: result, error: '' });
        if (scope === 'scores') {
          try {
            const nextStats = await call<StatsView>('/api/stats');
            if (!cancelled) setStats(nextStats);
          } catch (e) {
            if (!cancelled) {
              setResult((current) =>
                current.scope === scope ? { ...current, error: (e as Error).message } : current
              );
            }
          }
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setResult({ scope, data: null, error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  const currentResult = result.scope === scope ? result : null;
  const data = currentResult?.data ?? null;
  const error = currentResult?.error ?? '';
  const s = stats ?? { streak: 0, wins: 0, played: 0, totalScore: 0 };
  const tab = (value: LeaderboardScope, text: string) => (
    <button className={`btn sm ${scope === value ? 'active' : 'ghost'}`} onClick={() => setScope(value)}>
      {text}
    </button>
  );

  return (
    <Screen>
      <div className="card">
        <TopBar title="Leaderboard" />

        {ctx?.username && (
          <>
            <div className="profile">
              <div>
                <div className="name">u/{ctx.username}</div>
                <div className="help-text">Daily streak and score across all puzzles</div>
              </div>
            </div>
            <div className="tiles">
              <div className="tile t1">
                <b>{s.streak}</b>
                <span>Current streak</span>
              </div>
              <div className="tile t3">
                <b>
                  {s.wins}/{s.played}
                </b>
                <span>Daily wins</span>
              </div>
              <div className="tile t4">
                <b>{s.totalScore}</b>
                <span>Total score</span>
              </div>
            </div>
          </>
        )}

        <div className="row">
          {tab('scores', 'Total scores')}
          {tab('streaks', 'Daily streaks')}
        </div>

        {error && <p className="error">{error}</p>}
        {!data && !error && <p className="note">Loading…</p>}
        {data && data.entries.length === 0 && (
          <p className="note muted">
            {scope === 'streaks' ? 'No active streaks yet.' : 'No scores yet. Be the first!'}
          </p>
        )}
        {data && data.entries.length > 0 && (
          <ol className="lb">
            {data.entries.map((e) => (
              <li key={e.rank} className={ctx?.username === e.username ? 'me' : ''}>
                <span className={`rank${e.rank <= 3 ? ` r${e.rank}` : ''}`}>{e.rank}</span>
                <span className="who">u/{e.username}</span>
                <span className="pts">
                  {e.score}
                  {scope === 'streaks' ? ' days' : ''}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<Leaderboard />);