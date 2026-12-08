import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { exitExpandedMode } from '@devvit/web/client';
import './theme.css';

// Pixel art as ASCII maps; each letter is a colored square.
const SPRITES = {
  star: {
    map: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
    colors: { X: '#C47D00' } as Record<string, string>,
  },
  sprout: {
    map: ['GG...GG', 'GGG.GGG', '.GGGGG.', '..GGG..', '...B...', '...B...', '...B...'],
    colors: { G: '#4F843E', B: '#365F33' } as Record<string, string>,
  },
  flower: {
    map: ['..PPP..', '.PPYPP.', 'PPYYYPP', 'PPYYYPP', '.PPYPP.', '..PGP..', '...G...'],
    colors: { P: '#D94F70', Y: '#C47D00', G: '#4F843E' } as Record<string, string>,
  },
  mushroom: {
    map: ['...RR..', '..RRRR.', '.RRRRRR', 'RRWWWRR', '.WWWWW.', '...BB..', '...BB..'],
    colors: { R: '#C43D3D', W: '#FFF4DE', B: '#365F33' } as Record<string, string>,
  },
  leaf: {
    map: ['..GG..', '.GGGG.', 'GGGGGG', '.GGGG.', '..GG..', '...B..', '...B..'],
    colors: { G: '#4F843E', B: '#365F33' } as Record<string, string>,
  },
  controller: {
    map: ['..GGGGG..', '.GGGGGGG.', 'GGGGGGGGG', 'GGGWWGGGG', 'GGGGGGGYY', '.GGGGGGG.', '..GGGGG..'],
    colors: { G: '#345FC0', W: '#FFF4DE', Y: '#F4C95D' } as Record<string, string>,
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
      <Sprite kind="flower" style={{ top: 18, left: 10 }} />
      <Sprite kind="controller" style={{ top: 'calc(50% - 18px)', left: 10, animationDelay: '-1.8s' }} />
      <Sprite kind="sprout" style={{ bottom: 26, left: 16, animationDelay: '-2.1s' }} />
      <Sprite kind="star" style={{ top: 18, right: 14, animationDelay: '-1.2s' }} />
      <Sprite kind="leaf" style={{ top: 'calc(50% - 18px)', right: 12, animationDelay: '-0.9s' }} />
      <Sprite kind="mushroom" style={{ bottom: 26, right: 22, animationDelay: '-0.6s' }} />
      {children}
    </div>
  );
}

export function BackButton({ label = 'Back' }: { label?: string }) {
  const back = (e: MouseEvent) => {
    try {
      Promise.resolve(exitExpandedMode(e.nativeEvent)).catch((err) => console.error(err));
    } catch (err) {
      console.error(err);
    }
  };
  return (
    <button className="btn ghost sm" onClick={back}>
      {label}
    </button>
  );
}

export function TopBar({ title, nowrapTitle = false }: { title: string; nowrapTitle?: boolean }) {
  return (
    <div className={`topbar${nowrapTitle ? ' nowrap-title' : ''}`}>
      <BackButton />
      <h1 className="title sm">{title}</h1>
      <span className="spacer" />
    </div>
  );
}