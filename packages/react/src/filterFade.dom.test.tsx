import { describe, expect, test } from 'bun:test';
import { behindOf } from './filterFade.js';

describe('what lies behind the page', () => {
  const box = (style: string): HTMLElement => {
    const one = document.createElement('div');
    one.style.cssText = style;
    return one;
  };

  test('nothing around it, and the colour of the page is what one sees', () => {
    document.body.innerHTML = '';
    const pill = document.body.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'color', color: 'var(--color-canvas)' });
  });

  test('a box with a colour of its own that hides what is behind it', () => {
    document.body.innerHTML = '';
    const page = document.body.appendChild(box('background-color: rgb(24, 27, 32)'));
    const pill = page.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'color', color: 'rgb(24, 27, 32)' });
  });

  test('a box with a colour of its own that lets the ground through is no colour', () => {
    document.body.innerHTML = '';
    const page = document.body.appendChild(box('background-color: rgba(24, 27, 32, 0.5)'));
    const pill = page.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'color', color: 'var(--color-canvas)' });
  });

  test('a bare ground beside what stands on it', () => {
    document.body.innerHTML = '';
    const frame = document.body.appendChild(box(''));
    const bare = frame.appendChild(box(''));
    bare.className = 'nk-fb-surface nk-fb--bare';
    const canvas = bare.appendChild(document.createElement('canvas'));
    const page = frame.appendChild(box(''));
    const pill = page.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'ground', canvas });
  });

  test('a box that is a ground itself', () => {
    document.body.innerHTML = '';
    const card = document.body.appendChild(box(''));
    card.className = 'nk-fb-surface';
    const canvas = card.appendChild(document.createElement('canvas'));
    const pill = card.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'ground', canvas });
  });

  test('what is nearest counts: the colour of a box in front of the ground', () => {
    document.body.innerHTML = '';
    const frame = document.body.appendChild(box(''));
    const bare = frame.appendChild(box(''));
    bare.className = 'nk-fb-surface nk-fb--bare';
    bare.appendChild(document.createElement('canvas'));
    const page = frame.appendChild(box('background-color: rgb(10, 11, 13)'));
    const pill = page.appendChild(box(''));
    expect(behindOf(pill)).toEqual({ kind: 'color', color: 'rgb(10, 11, 13)' });
  });
});
