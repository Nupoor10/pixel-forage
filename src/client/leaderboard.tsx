import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ContextView, LeaderboardScope, LeaderboardView, StatsView } from '../shared/types';
import { call } from './http';
import { Screen, TopBar } from './ui';

function Leaderboard() {
  const [ctx, setCtx] = useState<ContextView | null>(null);
  const [stats, setStats] = useState<StatsView | null>(null);
  const [scope, setScope] = useState<LeaderboardScope>('post');
  const [data, setData] = useState<LeaderboardView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    call<ContextView>('/api/context').then(setCtx).catch(() => {});
    call<StatsView>('/api/stats').then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    setData(null);
    setError('');
    call<LeaderboardView>(`/api/leaderboard?scope=${scope}`)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [scope]);

  const s = stats ?? { streak: 0, bestStreak: 0, wins: 0, played: 0, totalScore: 0 };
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
              <div className="avatar">{ctx.username.charAt(0).toUpperCase()}</div>
              <div>
                <div className="name">u/{ctx.username}</div>
                <div className="help-text">Your stats from daily puzzles</div>
              </div>
            </div>
            <div className="tiles">
              <div className="tile t1">
                <b>{s.streak}</b>
                <span>Day streak</span>
              </div>
              <div className="tile t2">
                <b>{s.bestStreak}</b>
                <span>Best streak</span>
              </div>
              <div className="tile t3">
                <b>
                  {s.wins}/{s.played}
                </b>
                <span>Wins</span>
              </div>
              <div className="tile t4">
                <b>{s.totalScore}</b>
                <span>Total score</span>
              </div>
            </div>
          </>
        )}

        <div className="row">
          {tab('post', ctx?.kind === 'community' ? 'This puzzle' : 'Daily')}
          {tab('alltime', 'All-time')}
        </div>

        {error && <p className="error">{error}</p>}
        {!data && !error && <p className="note">Loading…</p>}
        {data && data.entries.length === 0 && <p className="note muted">No scores yet. Be the first!</p>}
        {data && data.entries.length > 0 && (
          <ol className="lb">
            {data.entries.map((e) => (
              <li key={e.rank} className={data.me?.username === e.username ? 'me' : ''}>
                <span className={`rank${e.rank <= 3 ? ` r${e.rank}` : ''}`}>{e.rank}</span>
                <span className="who">u/{e.username}</span>
                <span className="pts">{e.score}</span>
              </li>
            ))}
          </ol>
        )}
        {data?.me && data.me.rank > data.entries.length && (
          <p className="note">
            Your rank: <b>#{data.me.rank}</b> · {data.me.score}
          </p>
        )}
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<Leaderboard />);