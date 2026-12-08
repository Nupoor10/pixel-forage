import { useState } from 'react';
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

const GRIDS = [8, 16, 32, 64, 0]; // 0 = original
const MAX_FILE_BYTES = 25 * 1024 * 1024;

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

const field: React.CSSProperties = { width: '100%', padding: 8, boxSizing: 'border-box' };
const label: React.CSSProperties = { display: 'block', marginTop: 10, fontSize: 13, fontWeight: 600 };

export function CreateView({ onCreated }: { onCreated: (r: CreateResult) => void }) {
  const [levels, setLevels] = useState<string[] | null>(null);
  const [answer, setAnswer] = useState('');
  const [alternates, setAlternates] = useState('');
  const [category, setCategory] = useState<Category>('Landmarks');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [hints, setHints] = useState(['', '', '']);
  const [facts, setFacts] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [listed, setListed] = useState(true);

  const rules = RULES[difficulty];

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
    if (!agreed) return setError('Please confirm you have the right to share this image.');

    setBusy(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < levels.length; i++) {
        setProgress(`Uploading image ${i + 1} of ${levels.length}…`);
        const r = await call<{ url: string }>('/api/create/upload', { level: i, dataUrl: levels[i] });
        urls.push(r.url);
      }
      setProgress('Publishing…');
      const input: CreatePuzzleInput = {
        answer: answer.trim(),
        alternates: alternates.split(',').map((s) => s.trim()).filter(Boolean),
        category,
        difficulty,
        hints: hints.map((h) => h.trim()).filter(Boolean),
        facts: facts.split('\n').map((s) => s.trim()).filter(Boolean),
        levelImages: urls,
        listed
      };
      const res = await call<CreateResult>('/api/create', input);
      onCreated(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Create a puzzle</h3>

      <label style={label}>1. Image</label>
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files?.[0])} />

      {levels && (
        <>
          <label style={label}>2. Preview: what players will see ({difficulty})</label>
          <div style={{ display: 'flex', gap: 4 }}>
            {rules.levels.map((i, n) => (
              <img
                key={n}
                src={levels[i]}
                alt={`Step ${n + 1}`}
                style={{ flex: 1, minWidth: 0, width: '100%', imageRendering: 'pixelated', borderRadius: 4 }}
              />
            ))}
          </div>

          <label style={label}>3. Difficulty</label>
          <select style={field} value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d} · {rules === RULES[d] ? '' : ''}
                {RULES[d].levels.length} reveals · {RULES[d].maxAttempts} attempts · {RULES[d].maxHints} hints
              </option>
            ))}
          </select>

          <label style={label}>4. Category</label>
          <select style={field} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_EMOJI[c]} {c}
              </option>
            ))}
          </select>
          {!rules.showCategory && <small>Expert hides the category until the game ends.</small>}

          <label style={label}>5. Answer</label>
          <input
            style={field}
            value={answer}
            maxLength={LIMITS.answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="e.g. Taj Mahal"
          />
          <label style={label}>Also accept (comma separated, optional)</label>
          <input
            style={field}
            value={alternates}
            onChange={(e) => setAlternates(e.target.value)}
            placeholder="e.g. the taj, taj mahal agra"
          />

          <label style={label}>
            6. Hints (optional, vague to specific){' '}
            {rules.maxHints === 0
              ? '· this difficulty allows no hints'
              : `· this difficulty shows the first ${rules.maxHints}`}
          </label>
          {hints.map((h, i) => (
            <input
              key={i}
              style={{ ...field, marginTop: 4 }}
              value={h}
              maxLength={LIMITS.hintLen}
              onChange={(e) => setHints(hints.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={`Hint ${i + 1}`}
            />
          ))}

          <label style={label}>7. Facts shown after the game (optional, one per line)</label>
          <textarea
            style={{ ...field, minHeight: 70 }}
            value={facts}
            onChange={(e) => setFacts(e.target.value)}
            placeholder="Built in 1632…"
          />

          <label style={{ ...label, fontWeight: 400 }}>
            <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} /> List in
            Community puzzles. Untick to share only through the post.
          </label>
          <label style={{ ...label, fontWeight: 400 }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I own this image or
            have the right to share it, and it follows Reddit's content policy.
          </label>

          <button onClick={publish} disabled={busy} style={{ marginTop: 12, padding: '8px 16px' }}>
            {busy ? progress || 'Working…' : 'Publish puzzle'}
          </button>
        </>
      )}

      {error && <p style={{ color: '#c0392b' }}>{error}</p>}
    </div>
  );
}