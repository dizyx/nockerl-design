/**
 * PhotosDemo: NockerlPhotos in the messages of a chat, with ten photos, with one, and with one that has not loaded beside one that is no longer stored. The
 * photos are drawn screens. Their colors are the ones that no theme changes, because a photo doesn't either.
 */
import { useState } from 'react';
import { NockerlFacetedBackground, NockerlMessage, NockerlPhotos, NockerlSkeleton, type NockerlPhoto } from '@dizyx/nockerl-react';

const STYLES = `
.nk-photosd { position: relative; overflow: hidden; padding: 0 var(--space-3) var(--space-4);
  background: var(--color-chat-bg); border: var(--space-px) solid var(--color-card-hairline); border-radius: var(--radius-card); }
.nk-photosd > :not(.nk-fb-surface) { position: relative; }
`;

const HUES = ['cyan400', 'indigo400', 'emerald400', 'orange400', 'pink400'];
const mix = (white: number): string => `color-mix(in srgb, var(--color-core-white) ${white}%, var(--color-core-black))`;

/** A screen of a phone or of a window, with a title and a few cards. */
function Screen({ i, width, height, isLight }: { i: number; width: number; height: number; isLight: boolean }) {
  const [ground, card, ink] = isLight ? [mix(95), mix(100), mix(25)] : [mix(7), mix(13), mix(80)];
  const cards = Array.from({ length: Math.floor((height - 190) / 110) }, (_, at) => 160 + at * 110);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={width} height={height} fill={ground} />
      <rect x={width * 0.07} y={56} width={width * (0.3 + (i % 3) * 0.08)} height={34} rx={10} fill={`var(--color-core-categorical-${HUES[i % HUES.length]})`} />
      {cards.map((y, at) => (
        <g key={y}>
          <rect x={width * 0.07} y={y} width={width * 0.86} height={90} rx={18} fill={card} />
          <rect x={width * 0.12} y={y + 26} width={width * (0.28 + ((at * 3 + i) % 5) * 0.07)} height={13} rx={6} fill={ink} />
          <rect x={width * 0.12} y={y + 52} width={width * (0.5 + ((at + i) % 3) * 0.08)} height={10} rx={5} fill={ink} opacity={0.4} />
        </g>
      ))}
    </svg>
  );
}

const PHONE = { width: 390, height: 844 };
const WINDOW = { width: 1280, height: 800 };
const HALF = { width: 840, height: 800 };
/** So long the one that has not loaded is on its way at the second try. */
const ON_ITS_WAY = 900;
const screen = (i: number, size: typeof PHONE, isLight = false): NockerlPhoto => ({
  id: `screen-${i}`,
  alt: `Screen ${i + 1}, ${size === PHONE ? 'on a phone' : 'in a window'}`,
  ...size,
  content: <Screen i={i} {...size} isLight={isLight} />,
});
const TEN = [PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE].map((size, i) => screen(i, size, i === 1 || i === 5));

export default function PhotosDemo() {
  const [last, setLast] = useState<'failed' | 'on its way' | 'there'>('failed');
  const again = (): void => {
    setLast('on its way');
    window.setTimeout(() => setLast('there'), ON_ITS_WAY);
  };
  const pump = screen(13, HALF);
  const lastMonth: NockerlPhoto[] = [
    screen(12, PHONE),
    { ...pump, hasFailed: last === 'failed', content: last === 'there' ? pump.content : <NockerlSkeleton shape="thumb" width="100%" height="100%" /> },
    { ...screen(14, HALF), isGone: true },
  ];
  return (
    <div className="nk-photosd">
      <style>{STYLES}</style>
      <NockerlFacetedBackground bare aria-hidden="true" />
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={TEN} />}>
        Ten screens of the new page. Please begin with the fifth one.
      </NockerlMessage>
      <NockerlMessage from="agent">The space above the title is missing there. This is how it was meant:</NockerlMessage>
      <NockerlMessage from="agent" media={<NockerlPhotos photos={[screen(11, WINDOW)]} />}>
        The title stands 56 below the upper edge now.
      </NockerlMessage>
      <NockerlMessage from="user" status="sent" media={<NockerlPhotos photos={lastMonth} onRetry={again} />}>
        Three from last month.
      </NockerlMessage>
    </div>
  );
}
