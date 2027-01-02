/** card.tsx: browser test harness for NockerlCard. */
import { fonts } from './look';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  NockerlButton,
  NockerlCard,
  NockerlIcon,
  NockerlIconButton,
  NockerlListItem,
} from '../packages/react/src/index';

const root = createRoot(document.getElementById('picture')!);

const gear = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="3" />
  </NockerlIcon>
);
const refresh = (
  <NockerlIcon>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
  </NockerlIcon>
);
const share = (
  <NockerlIcon>
    <circle cx="18" cy="5" r="3" />
  </NockerlIcon>
);
const more = (
  <NockerlIcon>
    <circle cx="12" cy="12" r="1" />
  </NockerlIcon>
);

export interface MountCardOpts {
  mode: 'stress' | 'grid' | 'expandable' | 'press' | 'flush';
  width?: number;
  dir?: 'ltr' | 'rtl';
  fontScale?: number;
}

const log: string[] = [];

async function mountCard(opts: MountCardOpts): Promise<void> {
  await fonts;
  log.length = 0;
  document.documentElement.dataset['theme'] = 'dark';
  document.documentElement.dir = opts.dir ?? 'ltr';
  document.documentElement.style.fontSize = `${16 * (opts.fontScale ?? 1)}px`;

  const w = opts.width ?? 400;
  const actions3 = (
    <>
      <NockerlIconButton label="Refresh" icon={refresh} variant="plain" size={32} onClick={() => log.push('a1')} />
      <NockerlIconButton label="Share" icon={share} variant="plain" size={32} onClick={() => log.push('a2')} />
      <NockerlIconButton label="More" icon={more} variant="plain" size={32} onClick={() => log.push('a3')} />
    </>
  );

  let ui: React.ReactNode;
  if (opts.mode === 'stress') {
    ui = (
      <div style={{ width: w, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <NockerlCard
          id="long-title"
          title="SupercalifragilisticexpialidociousConfigurationManagerIdentifier"
          note={'A '.repeat(100)}
          icon={gear}
          count={1280}
          actions={actions3}
          foot={(
            <>
              <span>Unsaved changes waiting for review</span>
              <NockerlButton text="Reset" variant="ghost" size="sm" onClick={() => log.push('reset')} />
              <NockerlButton text="Save" variant="primary" size="sm" onClick={() => log.push('save')} />
            </>
          )}
        >
          <p>Body text inside stress card.</p>
        </NockerlCard>
        <NockerlCard
          id="two-words"
          title="Session settings"
          note="garden · main"
          icon={gear}
          actions={actions3}
        >
          <p>Two-word title card.</p>
        </NockerlCard>
      </div>
    );
  } else if (opts.mode === 'grid') {
    ui = (
      <div style={{ width: w, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <NockerlCard
          id="short-card"
          title="Short"
          foot={(
            <>
              <span>Ready</span>
              <NockerlButton text="Save" size="sm" onClick={() => log.push('short')} />
            </>
          )}
        >
          <p>One line.</p>
        </NockerlCard>
        <NockerlCard
          id="tall-card"
          title="Tall"
          foot={<NockerlButton text="Save" size="sm" onClick={() => log.push('tall')} />}
        >
          <p>Line one.</p>
          <p>Line two.</p>
          <p>Line three.</p>
          <p>Line four.</p>
          <p>Line five.</p>
          <p>Line six.</p>
        </NockerlCard>
        <NockerlCard
          id="short-exp"
          title="Expandable short"
          expandable
          defaultExpanded
          foot={(
            <>
              <span>Pinned</span>
              <NockerlButton text="Apply" size="sm" onClick={() => log.push('exp')} />
            </>
          )}
        >
          <p>One line.</p>
        </NockerlCard>
        <NockerlCard id="tall-ref" title="Reference">
          <p>Line one.</p>
          <p>Line two.</p>
          <p>Line three.</p>
          <p>Line four.</p>
          <p>Line five.</p>
        </NockerlCard>
      </div>
    );
  } else if (opts.mode === 'expandable') {
    ui = (
      <div style={{ width: w, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <NockerlCard
          id="exp-1"
          title="First section"
          note="Details"
          icon={gear}
          expandable
          defaultExpanded={false}
          actions={<NockerlIconButton label="Refresh" icon={refresh} variant="plain" size={32} onClick={() => log.push('act1')} />}
          foot={<span>Foot 1</span>}
        >
          <p>First body line one.</p>
          <p>First body line two.</p>
          <p>First body line three.</p>
        </NockerlCard>
        <NockerlCard
          id="exp-2"
          title="Second section"
          note="More"
          expandable
          defaultExpanded={false}
          foot={<span>Foot 2</span>}
        >
          <p>Second body line one.</p>
          <p>Second body line two.</p>
          <p>Second body line three.</p>
        </NockerlCard>
      </div>
    );
  } else if (opts.mode === 'press') {
    ui = (
      <div style={{ width: w, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <NockerlCard
          id="link-card"
          title="Greenhouse"
          note="garden · main"
          icon={gear}
          href="#greenhouse"
          onSelect={() => log.push('link-select')}
          actions={<NockerlIconButton label="Refresh" icon={refresh} variant="plain" size={32} onClick={() => log.push('link-action')} />}
          foot={<NockerlButton text="Inside" size="sm" onClick={() => log.push('link-foot')} />}
        >
          <p>Click anywhere on the card to open.</p>
        </NockerlCard>
        <NockerlCard
          id="bare-press"
          ariaLabel="Open project"
          onSelect={() => log.push('bare-select')}
        >
          <p>Titleless pressable card.</p>
        </NockerlCard>
      </div>
    );
  } else {
    ui = (
      <div style={{ width: w }}>
        <NockerlCard id="flush-card" title="Rows" flush>
          <NockerlListItem primary="First" onSelect={() => log.push('r1')} />
          <NockerlListItem primary="Second" onSelect={() => log.push('r2')} />
        </NockerlCard>
      </div>
    );
  }

  flushSync(() => root.render(<div key={JSON.stringify(opts)}>{ui}</div>));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
}

Object.assign(globalThis, { mountCard, cardLog: () => [...log] });
