/**
 * Says something to somebody who uses a screen reader, without showing it: "Copied", or that a message was
 * not sent.
 *
 * A screen reader reads out what is new in a place that it already knows. So there is one hidden place in
 * the page for all parts, and it is there from the moment on that a part appears which may need it.
 */
import { useEffect } from 'react';

/** The id of that place. */
export const ANNOUNCEMENTS = 'nockerl-announcements';
/** By then it has been read, and somebody who walks through the page should not find it. */
const GONE_AFTER = 5000;

function place(): HTMLElement {
  const there = document.getElementById(ANNOUNCEMENTS);
  if (there) return there;
  const made = document.createElement('div');
  made.id = ANNOUNCEMENTS;
  made.setAttribute('aria-live', 'polite');
  made.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  document.body.append(made);
  return made;
}

function announce(words: string): void {
  // Each one is a line of its own, so two at the same time are both read, and so is the same one twice.
  const line = document.createElement('div');
  line.textContent = words;
  place().append(line);
  setTimeout(() => line.remove(), GONE_AFTER);
}

/** The function that says something. Its words are read once, when the screen reader has a moment. */
export function useAnnounce(): (words: string) => void {
  useEffect(() => void place(), []);
  return announce;
}
