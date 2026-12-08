import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import {
  CATEGORIES,
  CATEGORY_EMOJI,
  DIFFICULTIES,
  type Category,
  type CreatePuzzleInput,
  type CreateResult,
  type Difficulty,
} from '../shared/types';
import { LIMITS } from '../shared/limits';
import { RULES } from '../shared/rules';
import { drawPixelated } from './pixelate';
import { call } from './http';
import { BackButton, Screen, TopBar } from './ui';

const GRIDS = [8, 16, 32, 64, 0]; // 0 = original
const MAX_FILE_BYTES = 25 * 1024 * 1024;
// Sized from the rules, so the form can never disagree with the difficulty table.
const MAX_HINTS = Math.max(...DIFFICULTIES.map((d) => RULES[d].maxHints));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image.'));
    };
    img.src = url;
  });
}

/** 5 data URLs: 8, 16, 32, 64 grids (PNG) and the downscaled original (JPEG). */
function makeLevels(img: HTMLImageElement): string[] {
  const canvas = document.createElement('canvas');
  return GRIDS.map((g) => {
    drawPixelated(canvas, img, g, 640);
    return g === 0 ? canvas.toDataURL('image/jpeg', 0.85) : canvas.toDataURL('image/png');
  });
}

export function Counter({ value, max }: { value: string; max: number }) {
  return (
    <div className="counter">
      {value.length}/{max}
    </div>
  );
}

export function Create() {
  const [levels, setLevels] = useState<string[] | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [category, setCategory] = useState<Category>('Landmarks');
  const [customCategory, setCustomCategory] = useState('');
  const [answer, setAnswer] = useState('');
  const [alternates, setAlternates] = useState('');
  const [hints, setHints] = useState<string[]>(Array(MAX_HINTS).fill(''));
  const [fact, setFact] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<CreateResult | null>(null);

  const rules = RULES[difficulty];

  const reset = () => {
    setLevels(null);
    setCustomCategory('');
    setAnswer('');
    setAlternates('');
    setHints(Array(MAX_HINTS).fill(''));
    setFact('');
    setError('');
    setDone(null);
  };

  const onFile = async (file: File | undefined) => {
    setError('');
    setLevels(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError('Please choose a PNG, JPEG or WebP image.');
    if (file.size > MAX_FILE_BYTES) return setError('That image is too large (max 25 MB).');
    try {
      setLevels(makeLevels(await loadImage(file)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const publish = async () => {
    if (!levels || busy) return;
    setError('');
    if (!answer.trim()) return setError('Enter the answer.');

    setBusy(true);
    try {
      const uploaded = new Map<number, string>();
      for (const [i, level] of rules.levels.entries()) {
        const dataUrl = levels[level];
        if (!dataUrl) throw new Error('A selected image is missing.');
        setProgress(`Uploading image ${i + 1} of ${rules.levels.length}…`);
        const r = await call<{ url: string }>('/api/create/upload', { level, dataUrl });
        uploaded.set(level, r.url);
      }
      const fallbackLevel = rules.levels[0];
      if (fallbackLevel === undefined) throw new Error('No images are configured for this difficulty.');
      const fallbackUrl = uploaded.get(fallbackLevel);
      if (!fallbackUrl) throw new Error('An uploaded image URL is missing.');
      const urls = levels.map((_, level) => uploaded.get(level) ?? fallbackUrl);

      setProgress('Publishing…');
      const input: CreatePuzzleInput = {
        answer: answer.trim(),
        alternates: alternates.split(',').map((s) => s.trim()).filter(Boolean),
        category,
        customCategory: category === 'Others' ? customCategory.trim() : '',
        difficulty,
        hints: hints.slice(0, rules.maxHints).map((h) => h.trim()).filter(Boolean),
        fact: fact.trim(),
        levelImages: urls,
      };
      setDone(await call<CreateResult>('/api/create', input));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  if (done) {
    return (
      <Screen center>
        <div className="card">
          <h1 className="title">Published!</h1>
          <p className="tagline">
            Your puzzle has its own Reddit post. You can't play your own puzzle, but you can watch how others do on
            its leaderboard.
          </p>
          <div className="btn-grid">
            {done.postUrl ? (
              <button className="btn green" onClick={() => navigateTo(done.postUrl!)}>
                Open the post
              </button>
            ) : (
              <span />
            )}
            <button className="btn pink" onClick={reset}>
              Create another
            </button>
          </div>
          <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
            <BackButton label="Back to post" />
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="card">
        <TopBar title="Create Puzzle" />

        <label className="field-label">1. Choose an image</label>
        <input className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files?.[0])} />

        {levels && (
          <>
            <label className="field-label">2. Preview: what players will see</label>
            <div className="thumbs">
              {rules.levels.map((i, n) => (
                <img key={n} src={levels[i]} alt={`Step ${n + 1}`} />
              ))}
            </div>

            <label className="field-label">3. Difficulty</label>
            <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {cap(d)} · {RULES[d].levels.length} steps · {RULES[d].maxAttempts} attempts · {RULES[d].maxHints}{' '}
                  {RULES[d].maxHints === 1 ? 'hint' : 'hints'}
                </option>
              ))}
            </select>

            <label className="field-label">4. Category</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_EMOJI[c]} {c}
                </option>
              ))}
            </select>
            {category === 'Others' && (
              <>
                <input
                  className="input"
                  value={customCategory}
                  maxLength={LIMITS.customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Add your own category"
                />
                <Counter value={customCategory} max={LIMITS.customCategory} />
              </>
            )}

            <label className="field-label">5. Answer</label>
            <input
              className="input"
              value={answer}
              maxLength={LIMITS.answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="e.g. Taj Mahal"
            />
            <div className="help-text">Capitals, spaces and punctuation are ignored when players guess.</div>

            <details className="opt">
              <summary>Optional: add hints, a fun fact and alternate answers to help players crack your puzzle</summary>
              <div className="opt-body">
                <label className="field-label">Other accepted answers (comma separated)</label>
                <input
                  className="input"
                  value={alternates}
                  onChange={(e) => setAlternates(e.target.value)}
                  placeholder="e.g. the taj, taj mahal agra"
                />

                <label className="field-label">
                  Hints, from vague to specific{' '}
                  <span className="muted">
                    ({rules.maxHints === 0 ? 'none for this difficulty' : `up to ${rules.maxHints}`})
                  </span>
                </label>
                {rules.maxHints === 0 ? (
                  <div className="help-text">Hard puzzles don't have hints.</div>
                ) : (
                  hints.slice(0, rules.maxHints).map((h, i) => (
                    <div key={i}>
                      <input
                        className="input"
                        value={h}
                        maxLength={LIMITS.hintLen}
                        onChange={(e) => setHints(hints.map((x, j) => (j === i ? e.target.value : x)))}
                        placeholder={`Hint ${i + 1}`}
                      />
                      <Counter value={h} max={LIMITS.hintLen} />
                    </div>
                  ))
                )}

                <label className="field-label">Fun fact (shown after the game)</label>
                <textarea
                  className="textarea"
                  value={fact}
                  maxLength={LIMITS.factLen}
                  onChange={(e) => setFact(e.target.value)}
                  placeholder="Built in 1632 for…"
                />
                <Counter value={fact} max={LIMITS.factLen} />
              </div>
            </details>

            <button className="btn green block" style={{ marginTop: 16 }} onClick={publish} disabled={busy}>
              {busy ? progress || 'Working…' : 'Publish puzzle'}
            </button>
          </>
        )}

        {error && <p className="error">{error}</p>}
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<Create />);