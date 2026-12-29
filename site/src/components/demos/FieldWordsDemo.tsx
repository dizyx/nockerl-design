/**
 * FieldWordsDemo: what a text field says below itself: that something is wrong, that something needs a look, that all is well, and
 * that a text is too long. All four are the published `NockerlTextField`.
 */
import { useState } from 'react';
import { NockerlTextField, type ComposeContract } from '@dizyx/nockerl-react';

const STYLES = `
.nk-fwd { display: grid; gap: var(--space-5); max-width: 440px; font-family: var(--font-family-sans); }
`;

/** LEAF: it takes no content from outside. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default function FieldWordsDemo() {
  const [email, setEmail] = useState('name@');
  const [session, setSession] = useState('nockerl-desing');
  const [workspace, setWorkspace] = useState('nockerl');
  const [title, setTitle] = useState('Refactor the auth flow and ship it');
  const isWrong = email !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  return (
    <div className="nk-fwd">
      <style>{STYLES}</style>
      <NockerlTextField
        label="Email"
        type="email"
        value={email}
        onChange={setEmail}
        helperText="A summary of each run goes here."
        errorText={isWrong ? 'Enter a whole address, like name@example.com.' : undefined}
      />
      <NockerlTextField label="Session name" value={session} onChange={setSession} status="warning" statusText="Another session has nearly the same name." />
      <NockerlTextField label="Workspace" value={workspace} onChange={setWorkspace} status="success" statusText="This name is free." />
      <NockerlTextField label="Title" value={title} onChange={setTitle} maxLength={32} />
    </div>
  );
}
