/** search-field.tsx: the page for search-field.browser.ts. */
import './page';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NockerlButton, NockerlSearchField, NockerlWindow } from '../packages/react/src/index';

const heard: string[] = [];

function Page() {
  const [main, setMain] = useState('');
  const [small, setSmall] = useState('');
  const [pill, setPill] = useState('pine');
  const [winOpen, setWinOpen] = useState(false);
  const [winQuery, setWinQuery] = useState('');

  Object.assign(globalThis, { heard: () => heard.splice(0) });

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 360 }}>
      <div id="md-wrap">
        <NockerlSearchField
          label="Search garden"
          value={main}
          onChange={setMain}
          onSearch={(q) => heard.push(`search:${q}`)}
          shortcut="/"
        />
      </div>
      <div id="sm-wrap">
        <NockerlSearchField label="Filter log" value={small} onChange={setSmall} size="sm" placeholder="Filter" />
      </div>
      <div id="pill-wrap">
        <NockerlSearchField label="Toolbar search" value={pill} onChange={setPill} shape="pill" />
      </div>
      <NockerlButton id="open-win" text="Open window" onClick={() => setWinOpen(true)} />
      <NockerlWindow open={winOpen} title="Find station" onDismiss={() => setWinOpen(false)}>
        <NockerlSearchField label="Window search" value={winQuery} onChange={setWinQuery} placeholder="Type a station" />
      </NockerlWindow>
    </div>
  );
}

createRoot(document.getElementById('picture')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
