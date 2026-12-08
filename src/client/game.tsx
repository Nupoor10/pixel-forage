import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { GuessResponse, PuzzleView, StatsView } from '../shared/types';
import { CATEGORY_EMOJI } from '../shared/types';
import { call } from './http';
import { Screen, TopBar } from './ui';

const todayUtc = () => new Date().toISOString().slice(0, 10);

export function Game() {
  const [view, setView] = useState<PuzzleView | null>(null);
  const [stats, setStats] = useState<StatsView | null>(null);
  const [guess, setGuess] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reported, setReported] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    call<PuzzleView>('/api/puzzle')
      .then(setView)
      .catch((e: Error) => setMessage(e.message));
  }, []);

  const kind = view?.kind;
  const status = view?.status;
  useEffect(() => {
    if (kind === 'daily' && status && status !== 'playing') {
      call<StatsView>('/api/stats').then(setStats).catch(() => {});
    }
  }, [kind, status]);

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
      const r = await call<GuessResponse>('/api/guess', { guess });
      setView(r.view);
      setMessage(r.correct ? '' : 'Not quite. Try again, look closer or get a hint.');
      setGuess('');
    });
  const reveal = () => run(async () => setView(await call<PuzzleView>('/api/reveal', {})));
  const hint = () => run(async () => setView(await call<PuzzleView>('/api/hint', {})));
  const del = () =>
    run(async () => {
      await call('/api/puzzle/delete', {});
      setDeleted(true);
    });
  const report = () =>
    run(async () => {
      await call('/api/report', {});
      setReported(true);
    });

  const shell = (body: ReactNode) => (
    <Screen>
      <div className="card">
        <TopBar title="Pixel Forage" nowrapTitle />
        {body}
      </div>
    </Screen>
  );

  if (deleted) return shell(<p className="tagline">This puzzle has been deleted.</p>);
  if (!view) return shell(<p className="tagline">{message || 'Loading…'}</p>);

  const playing = view.status === 'playing';
  const attemptsLeft = view.maxAttempts - view.wrongGuesses.length;
  const kindLabel =
    view.kind === 'daily'
      ? `Daily puzzle${view.date ? ` · ${view.date}` : ''}`
      : `Community puzzle · by u/${view.creator ?? 'unknown'}`;
  const oldDaily = view.kind === 'daily' && view.date !== null && view.date !== todayUtc();

  return shell(
    <>
      <div className="meta left">{kindLabel}</div>
      <div>
        <span className={`badge ${view.difficulty}`}>{view.difficulty}</span>
        <span className="badge cat">
          {CATEGORY_EMOJI[view.category]} {view.categoryLabel}
        </span>
      </div>

      <div className="frame">
        <img key={view.imageUrl} className="pop" src={view.imageUrl} alt="Mystery" />
      </div>

      <div className="pips">
        {Array.from({ length: view.totalSteps }, (_, i) => (
          <div key={i} className={`pip${i <= view.step ? ' on' : ''}`} />
        ))}
      </div>

      {view.isOwner ? (
        <>
          <p className="note">You created this puzzle, so you can't play it. Come back to see how others do!</p>
          {confirming ? (
            <div className="row">
              <span>Delete this puzzle and its post?</span>
              <button className="btn danger sm" onClick={del} disabled={busy}>
                Yes, delete
              </button>
              <button className="btn ghost sm" onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn danger sm" onClick={() => setConfirming(true)}>
              Delete my puzzle
            </button>
          )}
        </>
      ) : (
        <>
          {playing ? (
            <div className="chips">
              <div className="chip">
                <small>Score meter</small>
                <b>{view.score}</b>
              </div>
              <div className="chip alt">
                <small>Attempts left</small>
                <b className="attempts-value">
                  {attemptsLeft}/{view.maxAttempts}
                </b>
              </div>
            </div>
          ) : (
            <div className="chips">
              <div className="chip">
                <small>Final score</small>
                <b>{view.score}</b>
              </div>
            </div>
          )}

          {view.hints.map((h) => (
            <div key={h} className="hint">
              <b>Hint:</b> {h}
            </div>
          ))}

          {playing && (
            <>
              <div className="row nowrap">
                <input
                  className="input"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submit()}
                  placeholder="What is this?"
                />
                <button className="btn green action-sm" onClick={submit} disabled={busy}>
                  Guess
                </button>
              </div>
              <p className="cost">Each wrong guess costs {view.wrongPenalty}.</p>

              <div className="row">
                <button className="btn yellow action-sm" onClick={reveal} disabled={busy || !view.canReveal}>
                  Make it clearer (−{view.revealPenalty})
                </button>
                {view.hintsRemaining > 0 && (
                  <button className="btn pink action-sm" onClick={hint} disabled={busy}>
                    Get a hint (−{view.hintPenalty})
                  </button>
                )}
              </div>
            </>
          )}

          {message && <p className="note">{message}</p>}

          {view.reveal && (
            <>
              <div className={`result ${view.status === 'won' ? 'won' : 'lost'}`}>
                <h2 className="h2 hop">{view.status === 'won' ? 'Correct!' : 'Out of attempts'}</h2>
                <p>
                  It was: <b>{view.reveal.answer}</b>
                </p>
                {view.reveal.fact && <p>{view.reveal.fact}</p>}
                {oldDaily && (
                  <p className="help-text">
                    This was an older daily, so it doesn't count toward streaks or the leaderboard.
                  </p>
                )}
              </div>
              {view.kind === 'daily' && stats && (
                <div className="daily-stats">
                  <div className="daily-stats-title"><span aria-hidden="true">🔥</span> Daily stats</div>
                  <div className="daily-stats-grid">
                    <div className="daily-stat">
                      <small>Streak</small>
                      <b>{stats.streak}</b>
                    </div>
                    <div className="daily-stat">
                      <small>Wins</small>
                      <b>{stats.wins}/{stats.played}</b>
                    </div>
                    <div className="daily-stat">
                      <small>Total score</small>
                      <b>{stats.totalScore}</b>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {view.kind === 'community' && (
            <div style={{ marginTop: 16 }}>
              {reported ? (
                <span className="help-text">Thanks, we've recorded your report.</span>
              ) : (
                <button className="btn ghost sm" onClick={report} disabled={busy}>
                  Report puzzle
                </button>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Game />);