import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { PuzzleView } from '../shared/types';
import { call } from './http';
import { Screen } from './ui';

type Entry = 'game' | 'create' | 'leaderboard' | 'help';

function Splash() {
  const [view, setView] = useState<PuzzleView | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    call<PuzzleView>('/api/puzzle')
      .then(setView)
      .catch(() => setFailed(true)); // e.g. logged out: the buttons still work
  }, []);

  const open = (entry: Entry) => (e: React.MouseEvent) => {
    requestExpandedMode(e.nativeEvent, entry);
  };

  const del = async () => {
    setBusy(true);
    setError('');
    try {
      await call('/api/puzzle/delete', {});
      setGone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const finished = !!view && view.status !== 'playing';
  const meta = view
    ? view.kind === 'daily'
      ? `Daily puzzle${view.date ? ` · ${view.date}` : ''}`
      : `Community puzzle · by u/${view.creator ?? 'unknown'}`
    : '';
  const status = !view
    ? failed
      ? ''
      : 'Loading…'
    : view.isOwner
      ? 'You created this puzzle. See how others do on the leaderboard.'
      : finished
        ? view.status === 'won'
          ? `Solved! You scored ${view.score}.`
          : 'Out of attempts. Better luck next time!'
        : '';

  if (gone) {
    return (
      <Screen center>
        <div className="card">
          <h1 className="title">Pixel Forage</h1>
          <p className="tagline">This puzzle has been deleted.</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen center>
      <div className="card">
        <h1 className="title">Pixel Forage</h1>
        <p className="tagline">
          Squint at the pixels, hunt for clues and name the mystery! The fewer hints you forage, the bigger your
          score.
        </p>

        <div className="preview">
          <div className="frame">
            {view ? (
              <img src={view.imageUrl} alt="Mystery preview" />
            ) : (
              <div style={{ aspectRatio: '4 / 3', background: 'var(--sage)' }} />
            )}
          </div>
        </div>
        {meta && <div className="meta">{meta}</div>}
        {status && <div className="status">{status}</div>}

        <div className="btn-grid">
          {view?.isOwner ? (
            <button className="btn danger" onClick={() => setConfirming(true)} disabled={busy}>
              Delete puzzle
            </button>
          ) : (
            <button className="btn green" onClick={open('game')}>
              {finished ? 'View result' : 'Play'}
            </button>
          )}
          <button className="btn pink" onClick={open('create')}>
            Create new
          </button>
          <button className="btn yellow" onClick={open('leaderboard')}>
            Leaderboard
          </button>
          <button className="btn ghost" onClick={open('help')}>
            <span className="qmark">?</span>How to play
          </button>
        </div>

        {confirming && (
          <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
            <span>Delete this puzzle and its post?</span>
            <button className="btn danger sm" onClick={del} disabled={busy}>
              Yes, delete
            </button>
            <button className="btn ghost sm" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<Splash />);