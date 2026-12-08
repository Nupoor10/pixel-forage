import { useEffect, useState } from 'react';
import type { CommunityItem, CommunityPage } from '../shared/types';
import { CATEGORY_EMOJI } from '../shared/types';
import { call } from './http';

const DIFFICULTY_COLOR = {
  easy: '#2e9e5b',
  medium: '#d89b00',
  hard: '#d9531e',
  expert: '#8e2de2',
} as const;

const statusIcon = (s: CommunityItem['myStatus']) =>
  s === 'won' ? '✅' : s === 'lost' ? '❌' : s === 'playing' ? '⏳' : '';

export function CommunityView({ onPlay }: { onPlay: (id: string) => void }) {
  const [sort, setSort] = useState<'new' | 'popular'>('new');
  const [items, setItems] = useState<CommunityItem[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setItems([]);
    call<CommunityPage>(`/api/community?sort=${sort}&offset=0`)
      .then((p) => {
        if (cancelled) return;
        setItems(p.items);
        setNext(p.nextOffset);
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [sort]);

  const loadMore = async () => {
    if (next === null || loading) return;
    setLoading(true);
    try {
      const p = await call<CommunityPage>(`/api/community?sort=${sort}&offset=${next}`);
      setItems((prev) => [...prev, ...p.items]);
      setNext(p.nextOffset);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const tab = (s: 'new' | 'popular', label: string) => (
    <button onClick={() => setSort(s)} style={{ fontWeight: sort === s ? 700 : 400 }}>
      {label}
    </button>
  );

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <h3 style={{ margin: 0, flex: 1 }}>Community puzzles</h3>
        {tab('new', 'Newest')}
        {tab('popular', 'Popular')}
      </div>

      {error && <p style={{ color: '#c0392b' }}>{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p style={{ opacity: 0.7 }}>No community puzzles yet. Create the first one!</p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => onPlay(it.id)}
            style={{ textAlign: 'left', padding: 6, borderRadius: 8, cursor: 'pointer' }}
          >
            <img
              src={it.thumbnail}
              alt="Puzzle preview"
              style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', imageRendering: 'pixelated', borderRadius: 4, background: '#222' }}
            />
            <div style={{ marginTop: 4, display: 'flex', gap: 4, alignItems: 'center', fontSize: 12 }}>
              <span
                style={{
                  background: DIFFICULTY_COLOR[it.difficulty],
                  color: '#fff',
                  borderRadius: 10,
                  padding: '1px 8px',
                  textTransform: 'capitalize',
                }}
              >
                {it.difficulty}
              </span>
              <span>{it.category ? `${CATEGORY_EMOJI[it.category]} ${it.category}` : '❓'}</span>
              <span style={{ marginLeft: 'auto' }}>{statusIcon(it.myStatus)}</span>
            </div>
            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
              u/{it.creator} · {it.plays} {it.plays === 1 ? 'play' : 'plays'}
            </div>
          </button>
        ))}
      </div>

      {loading && <p>Loading…</p>}
      {next !== null && !loading && (
        <button onClick={loadMore} style={{ marginTop: 12 }}>
          Load more
        </button>
      )}
    </div>
  );
}