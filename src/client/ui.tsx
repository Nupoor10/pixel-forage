import type { CSSProperties, ReactNode } from 'react';
import { exitExpandedMode } from '@devvit/web/client';
import './theme.css';

// Pixel art as ASCII maps; each letter is a colored square.
const SPRITES = {
  heart: {
    map: ['.XX..XX.', 'XWXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'],
    colors: { X: '#F58AA5', W: '#FFD3DD' } as Record<string, string>,
  },
  star: {
    map: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
    colors: { X: '#F4C95D' } as Record<string, string>,
  },
  sprout: {
    map: ['GG...GG', 'GGG.GGG', '.GGGGG.', '..GGG..', '...B...', '...B...', '...B...'],
    colors: { G: '#84B179', B: '#6C8F66' } as Record<string, string>,
  },
};

export function Sprite({ kind, px = 5, style }: { kind: keyof typeof SPRITES; px?: number; style: CSSProperties }) {
  const { map, colors } = SPRITES[kind];
  const shadows: string[] = [];
  map.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = colors[ch];
      if (c) shadows.push(`${x * px}px ${y * px}px 0 0 ${c}`);
    })
  );
  return (
    <span className="spr" aria-hidden style={{ width: map[0]!.length * px, height: map.length * px, ...style }}>
      <i style={{ display: 'block', width: px, height: px, boxShadow: shadows.join(',') }} />
    </span>
  );
}

/** Page background with floating pixel decorations. */
export function Screen({ children, center = false }: { children: ReactNode; center?: boolean }) {
  return (
    <div className={`screen${center ? ' center' : ''}`}>
      <Sprite kind="heart" style={{ top: 18, left: 10 }} />
      <Sprite kind="star" px={4} style={{ top: 44, right: 14, animationDelay: '-1.2s' }} />
      <Sprite kind="sprout" style={{ bottom: 26, left: 16, animationDelay: '-2.1s' }} />
      <Sprite kind="heart" px={3} style={{ bottom: 44, right: 22, animationDelay: '-0.6s' }} />
      {children}
    </div>
  );
}

export function BackButton({ label = 'Back' }: { label?: string }) {
  const back = (e: React.MouseEvent) => {
    try {
      Promise.resolve(exitExpandedMode(e.nativeEvent)).catch((err) => console.error(err));
    } catch (err) {
      console.error(err);
    }
  };
  return (
    <button className="btn ghost sm" onClick={back}>
      ← {label}
    </button>
  );
}

export function TopBar({ title }: { title: string }) {
  return (
    <div className="topbar">
      <BackButton />
      <h1 className="title sm">{title}</h1>
      <span className="spacer" />
    </div>
  );
}