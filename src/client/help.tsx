import { createRoot } from 'react-dom/client';
import { DIFFICULTIES } from '../shared/types';
import { MIN_WIN_SCORE, RULES } from '../shared/rules';
import { Screen, TopBar } from './ui';

export function Help() {
  return (
    <Screen>
      <div className="card">
        <TopBar title="How to Play" />

        <p className="tagline" style={{ marginTop: 0 }}>
          Name the mystery image from a handful of pixels. Use less help, score more.
        </p>

        <h2 className="h2">Each round</h2>
        <div className="step">
          <span className="num">1</span>
          <span>Look at the pixelated image and type your guess.</span>
        </div>
        <div className="step">
          <span className="num">2</span>
          <span>Stuck? Tap “Make it clearer” or “Get a hint”. Each one costs points.</span>
        </div>
        <div className="step">
          <span className="num">3</span>
          <span>Guess right to win, then see the answer and a fun fact.</span>
        </div>
        <div className="step">
          <span className="num">4</span>
          <span>Run out of attempts and the round ends with 0 points.</span>
        </div>
        <p className="help-text">
          Guesses ignore capitals, spaces and punctuation (“Taj-Mahal” = “taj mahal”), and one small typo is forgiven
          on longer answers.
        </p>

        <h2 className="h2">Scoring</h2>
        <div className="formula">
          Score = starting points − clearer looks − wrong guesses − hints. A win is always worth at least{' '}
          {MIN_WIN_SCORE}.
        </div>
        <div className="dgrid">
          {DIFFICULTIES.map((d) => {
            const r = RULES[d];
            return (
              <div key={d} className={`dcard ${d}`}>
                <div className="dname">{d}</div>
                <div className="kv">
                  <span>Start</span>
                  <b>{r.baseScore}</b>
                </div>
                <div className="kv">
                  <span>Attempts</span>
                  <b>{r.maxAttempts}</b>
                </div>
                <div className="kv">
                  <span>Hints</span>
                  <b>{r.maxHints}</b>
                </div>
                <div className="kv">
                  <span>Clearer look</span>
                  <b>−{r.revealPenalty}</b>
                </div>
                <div className="kv">
                  <span>Wrong guess</span>
                  <b>−{r.wrongPenalty}</b>
                </div>
                {r.maxHints > 0 && (
                  <div className="kv">
                    <span>Hint</span>
                    <b>−{r.hintPenalty}</b>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="help-text">
          Harder puzzles give fewer attempts and hints but start with more points. A puzzle with no hints from its
          creator has no hint button.
        </p>

        <h2 className="h2">Daily puzzles</h2>
        <p>
          One new puzzle every day (it changes at 00:00 UTC). Win on the day to grow your streak. Losing or skipping a
          day resets it. Older dailies are fine to play for fun, but they don't count toward streaks or total scores.
        </p>

        <h2 className="h2">Community puzzles</h2>
        <p>
          Made by players, each with its own post. Wins add to your all-time score but don't affect daily streaks, and
          you can't play a puzzle you created.
        </p>

        <h2 className="h2">Make your own</h2>
        <p>
          Tap “Create new” on any post. Pick an image, a difficulty, a category and the answer. Hints, a fun fact and
          extra accepted answers are optional.
        </p>

        <h2 className="h2">Spotted a problem?</h2>
        <p>
          Use “Report puzzle” on any community puzzle. Puzzles with enough reports are hidden, and moderators can
          remove them.
        </p>
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<Help />);