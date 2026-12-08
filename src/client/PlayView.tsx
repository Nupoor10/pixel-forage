import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  GuessResponse,
  LeaderboardView,
  PuzzleView,
  StatsView,
} from '../shared/types';
import { CATEGORY_EMOJI } from '../shared/types';
import { call } from './http';

const DIFFICULTY_COLOR = {
  easy: '#2e9e5b',
  medium: '#d89b00',
  hard: '#d9531e',
  expert: '#8e2de2',
} as const;

function Leaderboard({ refreshKey, puzzleId }: { refreshKey: string; puzzleId?: string | undefined }) {
  const [scope, setScope] = useState<'daily' | 'alltime'>('daily');
  const [result, setResult] = useState<{ url: string; data: LeaderboardView | null; error: string }>({
    url: '',
    data: null,
    error: '',
  });

  const url = puzzleId
    ? `/api/leaderboard?scope=puzzle&id=${encodeURIComponent(puzzleId)}`
    : `/api/leaderboard?scope=${scope}`;

  useEffect(() => {
    let cancelled = false;
    call<LeaderboardView>(url)
      .then((data) => {
        if (!cancelled) setResult({ url, data, error: '' });
      })
      .catch((e: Error) => {
        if (!cancelled) setResult({ url, data: null, error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [url, refreshKey]);

  const data = result.url === url ? result.data : null;
  const error = result.url === url ? result.error : '';

  const tab = (s: 'daily' | 'alltime', label: string) => (
    <button
      onClick={() => setScope(s)}
      style={{ fontWeight: scope === s ? 700 : 400, textDecoration: scope === s ? 'underline' : 'none' }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ marginTop: 16, borderTop: '1px solid #ccc', paddingTop: 12 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <h3 style={{ margin: 0, flex: 1 }}>🏆 {puzzleId ? 'Puzzle leaderboard' : 'Leaderboard'}</h3>
        {!puzzleId && tab('daily', 'Today')}
        {!puzzleId && tab('alltime', 'All-time')}
      </div>
      {error && <p>{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && data.entries.length === 0 && <p style={{ opacity: 0.7 }}>No scores yet. Be the first!</p>}
      {data && data.entries.length > 0 && (
        <ol style={{ paddingLeft: 24, margin: '8px 0' }}>
          {data.entries.map((e) => (
            <li key={e.rank} style={{ fontWeight: data.me?.username === e.username ? 700 : 400 }}>
              u/{e.username} · {e.score}
            </li>
          ))}
        </ol>
      )}
      {data?.me && data.me.rank > data.entries.length && (
        <p style={{ margin: 0 }}>
          You: #{data.me.rank} · {data.me.score}
        </p>
      )}
    </div>
  );
}

export function PlayView({
  puzzleId,
  me,
  onGone,
}: {
  puzzleId?: string | undefined;
  me?: string | null | undefined;
  onGone?: (() => void) | undefined;
}) {
  const q = puzzleId ? `?id=${encodeURIComponent(puzzleId)}` : '';
  const [view, setView] = useState<PuzzleView | null>(null);
  const [stats, setStats] = useState<StatsView | null>(null);
  const [guess, setGuess] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reported, setReported] = useState(false);

  useEffect(() => {
    call<PuzzleView>(`/api/puzzle${q}`)
      .then(setView)
      .catch((e: Error) => setMessage(e.message));
  }, [q]);

  const status = view?.status;
  const daily = view?.kind === 'daily';
  useEffect(() => {
    if (!daily || !status || status === 'playing') return;
    let cancelled = false;
    call<StatsView>('/api/stats')
      .then((value) => {
        if (!cancelled) setStats(value);
      })
      .catch((e: Error) => {
        if (!cancelled) setMessage(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [status, daily, q]);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      if (!guess.trim()) return;
      const r = await call<GuessResponse>(`/api/guess${q}`, { guess });
      setView(r.view);
      setMessage(r.correct ? '' : 'Not quite. Try again, reveal more or take a hint.');
      setGuess('');
    });
  const reveal = () => run(async () => setView(await call<PuzzleView>(`/api/reveal${q}`, {})));
  const hint = () => run(async () => setView(await call<PuzzleView>(`/api/hint${q}`, {})));
  const del = () =>
    run(async () => {
      await call(`/api/puzzle/delete${q}`, {});
      onGone?.();
    });
  const report = () =>
    run(async () => {
      await call(`/api/report${q}`, {});
      setReported(true);
    });

  if (!view) return <div style={{ padding: 16 }}>{message || 'Loading…'}</div>;

  const playing = view.status === 'playing';
  const leaderboardVisible = showBoard || !playing;
  const attemptsLeft = view.maxAttempts - view.wrongGuesses.length;
  const badge = (bg: string): CSSProperties => ({
    background: bg,
    color: '#fff',
    borderRadius: 12,
    padding: '2px 10px',
    fontSize: 12,
    textTransform: 'capitalize',
  });

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={badge(DIFFICULTY_COLOR[view.difficulty])}>{view.difficulty}</span>
        <span style={badge('#555')}>
          {view.category ? `${CATEGORY_EMOJI[view.category]} ${view.category}` : '❓ Category hidden'}
        </span>
        {daily && stats && (
          <span style={{ marginLeft: 'auto' }}>
            🔥 <b>{stats.streak}</b>
          </span>
        )}
        {!daily && view.creator && (
          <span style={{ marginLeft: 'auto', fontSize: 12, opacity: 0.8 }}>by u/{view.creator}</span>
        )}
      </div>

      <img
        src={view.imageUrl}
        alt="Mystery"
        style={{ width: '100%', imageRendering: 'pixelated', borderRadius: 8, background: '#222', marginTop: 8 }}
      />

      <div style={{ display: 'flex', gap: 4, margin: '8px 0' }}>
        {Array.from({ length: view.totalSteps }, (_, i) => (
          <div
            key={i}
            style={{ flex: 1, height: 6, borderRadius: 3, background: i <= view.step ? '#e0a526' : '#ccc' }}
          />
        ))}
      </div>

      <p style={{ margin: '4px 0' }}>
        {playing ? (
          <>
            Potential score: <b>{view.score}</b> · Attempts left: <b>{attemptsLeft}</b>
          </>
        ) : (
          <>
            Final score: <b>{view.score}</b>
          </>
        )}
      </p>

      {view.hints.length > 0 && (
        <ul style={{ margin: '4px 0', paddingLeft: 20 }}>
          {view.hints.map((h) => (
            <li key={h}>💡 {h}</li>
          ))}
        </ul>
      )}

      {playing && (
        <>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              placeholder="What is this?"
              style={{ flex: 1, padding: 8 }}
            />
            <button onClick={submit} disabled={busy}>
              Guess
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <button onClick={reveal} disabled={busy || !view.canReveal}>
              Make it clearer (−{view.revealPenalty})
            </button>
            {view.hintsRemaining > 0 && (
              <button onClick={hint} disabled={busy}>
                Hint (−{view.hintPenalty}) · {view.hintsRemaining} left
              </button>
            )}
          </div>
          <p style={{ fontSize: 12, opacity: 0.7, margin: '6px 0 0' }}>
            Each wrong guess costs {view.wrongPenalty}.
          </p>
        </>
      )}

      {message && <p>{message}</p>}

      {view.reveal && (
        <>
          <div style={{ marginTop: 12 }}>
            <h3>
              {view.status === 'won' ? '✅ Correct!' : '❌ Out of attempts'} It was: {view.reveal.answer}
            </h3>
            {view.reveal.fact && <p>{view.reveal.fact}</p>}
          </div>
          {daily && stats && (
            <div style={{ marginTop: 12, padding: 12, background: '#fefaf3', boxShadow: '0 0 0 2px #3f5a3d' }}>
              <h3 style={{ margin: '0 0 8px' }}>🔥 Daily stats</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                <div style={{ padding: 8, textAlign: 'center', background: '#c7eabb' }}>
                  <small>Streak</small>
                  <b style={{ display: 'block' }}>{stats.streak}</b>
                </div>
                <div style={{ padding: 8, textAlign: 'center', background: '#c7eabb' }}>
                  <small>Wins</small>
                  <b style={{ display: 'block' }}>{stats.wins}/{stats.played}</b>
                </div>
                <div style={{ padding: 8, textAlign: 'center', background: '#c7eabb' }}>
                  <small>Total score</small>
                  <b style={{ display: 'block' }}>{stats.totalScore}</b>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {!leaderboardVisible && (
        <button onClick={() => setShowBoard(true)} style={{ marginTop: 12 }}>
          🏆 Leaderboard
        </button>
      )}
      {leaderboardVisible && <Leaderboard refreshKey={view.status} puzzleId={daily ? undefined : puzzleId} />}
      {!daily && (
        <div style={{ marginTop: 16, fontSize: 12, opacity: 0.85, display: 'flex', gap: 8, alignItems: 'center' }}>
          {view.creator === me ? (
            confirming ? (
              <>
                <span>Delete this puzzle and its post?</span>
                <button onClick={del} disabled={busy}>Yes, delete</button>
                <button onClick={() => setConfirming(false)}>Cancel</button>
              </>
            ) : (
              <button onClick={() => setConfirming(true)}>🗑 Delete my puzzle</button>
            )
          ) : reported ? (
            <span>Thanks, we've recorded your report.</span>
          ) : (
            <button onClick={report} disabled={busy}>🚩 Report puzzle</button>
          )}
        </div>
      )}
    </div>
  );
}