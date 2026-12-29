// Gray shapes in place of what is loading: a screen reader hears one sentence, and each shape has the size and the motion that it is given.
import { afterEach, expect, test } from 'bun:test';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NockerlSkeleton, NockerlSkeletonGroup } from './Skeleton.js';

const act = (React as unknown as { act: (run: () => void) => Promise<void> }).act;
let root: Root | undefined;
afterEach(async () => {
  await act(() => root?.unmount());
  document.body.replaceChildren();
});
async function draw(element: React.ReactElement): Promise<HTMLElement> {
  await act(() => root?.unmount());
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(() => root!.render(element));
  return host.firstElementChild as HTMLElement;
}
const size = (shape: Element): string[] => [(shape as HTMLElement).style.width, (shape as HTMLElement).style.height];
const motions = (place: HTMLElement): string[] => [...place.querySelectorAll('.nk-sk')].map((shape) => ['pulse', 'shimmer'].filter((motion) => shape.classList.contains(`nk-sk--${motion}`)).join());

test('a screen reader hears once what is loading, and none of the shapes', async () => {
  const group = await draw(
    <NockerlSkeletonGroup label="Loading the sessions">
      <NockerlSkeleton shape="avatar" />
      <NockerlSkeleton lines={2} />
    </NockerlSkeletonGroup>,
  );
  expect([group.querySelectorAll('[role=status]').length, group.querySelector('[role=status]')!.textContent, group.textContent]).toEqual([1, 'Loading the sessions', 'Loading the sessions']);
  expect([...group.querySelectorAll('.nk-sk')].filter((shape) => !shape.closest('[aria-hidden=true]')).length).toBe(0);
  // Also one without a group.
  expect((await draw(<NockerlSkeleton />)).getAttribute('aria-hidden')).toBe('true');
});

test('a size is a number of pixels, or a length in CSS', async () => {
  expect(size(await draw(<NockerlSkeleton width={200} height="2rem" />))).toEqual(['200px', '2rem']);
  expect(size(await draw(<NockerlSkeleton shape="avatar" size={28} />))).toEqual(['28px', '28px']);
  expect(size(await draw(<NockerlSkeleton size={28} width="60%" />))).toEqual(['60%', '28px']);
  expect(size(await draw(<NockerlSkeleton />))).toEqual(['', '']);
});

test('of several lines, the last one is shorter', async () => {
  const lines = await draw(<NockerlSkeleton lines={3} width="80%" height={10} />);
  expect([size(lines), ...[...lines.children].map(size)]).toEqual([['80%', ''], ['', '10px'], ['', '10px'], ['58%', '10px']]);
  expect([(await draw(<NockerlSkeleton lines={1} />)).children.length, (await draw(<NockerlSkeleton shape="heading" lines={2} />)).querySelectorAll('.nk-sk--heading').length]).toEqual([0, 2]);
});

test('everything in a group moves as the group says, and pulses without one', async () => {
  const shapes = [<NockerlSkeleton key="a" />, <NockerlSkeleton key="b" lines={2} />, <NockerlSkeleton key="c" motion="pulse" />];
  expect(motions(await draw(<NockerlSkeletonGroup label="x">{shapes}</NockerlSkeletonGroup>))).toEqual(['pulse', 'pulse', 'pulse', 'pulse']);
  expect(motions(await draw(<NockerlSkeletonGroup label="x" motion="shimmer">{shapes}</NockerlSkeletonGroup>))).toEqual(['shimmer', 'shimmer', 'shimmer', 'pulse']);
  expect(motions(await draw(<div><NockerlSkeleton /><NockerlSkeleton motion="shimmer" /></div>))).toEqual(['pulse', 'shimmer']);
});

test('what an app gives besides goes to the shape, to its lines, or to the group', async () => {
  const shape = React.createRef<HTMLSpanElement>();
  const group = React.createRef<HTMLDivElement>();
  for (const [element, ref] of [
    [<NockerlSkeleton id="one" className="mine" style={{ marginTop: 4 }} ref={shape} />, shape],
    [<NockerlSkeleton lines={2} id="one" className="mine" style={{ marginTop: 4 }} ref={shape} />, shape],
    [<NockerlSkeletonGroup label="x" id="one" className="mine" style={{ marginTop: 4 }} ref={group}>{null}</NockerlSkeletonGroup>, group],
  ] as const) {
    const drawn = await draw(element);
    expect([drawn.id, drawn.classList.contains('mine'), drawn.classList.length > 1, drawn.style.marginTop, ref.current === drawn]).toEqual(['one', true, true, '4px', true]);
  }
});
