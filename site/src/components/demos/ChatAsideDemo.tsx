/**
 * ChatAsideDemo: a NockerlChatInput that says something about its chat as long as its field is empty. The words go with the first letter, and come back when
 * the message is sent.
 */
import { useState } from 'react';
import { NockerlChatInput, NockerlIcon, type NockerlChatAside } from '@dizyx/nockerl-react';

/** Lucide: shield-off */
const SHIELD_OFF = 'm2 2 20 20M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264';
const NO_ZDR: NockerlChatAside = { icon: <NockerlIcon path={SHIELD_OFF} />, words: 'No ZDR', label: 'No zero data retention: the provider may keep this' };
const nothing = (): void => {};

export default function ChatAsideDemo() {
  const [value, setValue] = useState('');
  return <NockerlChatInput value={value} onValueChange={setValue} onSend={() => setValue('')} onMic={nothing} onAttach={nothing} aside={NO_ZDR} />;
}
