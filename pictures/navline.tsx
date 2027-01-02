/**
 * navline.tsx: a page with the frame of an app. navline.browser.ts says who stands on its line, and asks what somebody did there.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { NockerlNavLine, type NockerlNavLineProps, type NockerlNavStop } from '../packages/react/src/index';
import { fonts } from './look';
import { GROUPS, PLACES, PROJECTS } from './scenes-navline';

const place = document.getElementById('picture')!;
place.style.cssText = 'padding: 0; height: 100vh';
const root = createRoot(place);
let heard: string[] = [];
/** The page, and where it began and how large it was. */
export type Room = [id: string, left: number, top: number, width: number, height: number];
let rooms: Room[] = [];

/** A part that looks how much room it has, as soon as it is there. */
function Looks({ of }: { of: string }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { left, top, width, height } = own.current!.getBoundingClientRect();
    rooms.push([of, left, top, width, height]);
  }, [of]);
  return <div ref={own} className="looks" data-of={of} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />;
}

/**
 * What a test can change: who stands on the line, what is different about some of them, whether they are links, whether the app does not listen, and whether
 * somebody can put a project on the line and take one off.
 */
export interface Shown extends Pick<NockerlNavLineProps, 'defaultOut'> {
  open?: string;
  only?: string[];
  others?: Record<string, Partial<NockerlNavStop>>;
  links?: boolean;
  deaf?: boolean;
  adds?: boolean;
  closes?: boolean;
  /** The page has a field to write in, and Alt+T opens the list with all projects, from anywhere. With `at once` it is there from the beginning. */
  asks?: boolean | 'at once';
  /** Somebody can change the order, and whether the app takes it. */
  moves?: boolean | 'deaf';
  /** A place opens beside what is open, and goes with a second click. This one is there from the beginning. */
  beside?: string;
  opensBeside?: boolean;
  /** Somebody can change an organization, with a pencil behind the name of the open one in the list with all projects. */
  edits?: boolean;
}

const ALL = GROUPS.flatMap(({ projects }) => projects);

function App({ open: first = 'greenhouse', only, others = {}, links = false, deaf = false, adds = false, closes = false, moves = false, asks = false, beside: other, opensBeside = false, edits = false, ...props }: Shown) {
  const [open, setOpen] = useState(first);
  const [beside, setBeside] = useState(other);
  const [added, setAdded] = useState<string[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(asks === 'at once');
  useEffect(() => {
    if (!asks) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.altKey && event.code === 'KeyT') setIsAdding((is) => !is);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asks]);
  const linked = ({ id }: NockerlNavStop) => ({ ...others[id], ...(links && { href: `#${id}` }) });
  const opens = (id: string): void => {
    heard.push(`opens ${id}`);
    if (deaf) return;
    if (opensBeside && PLACES.some((one) => one.id === id)) return setBeside(id === beside ? undefined : id);
    setOpen(id);
    setBeside(undefined);
  };
  const all = [...PROJECTS.filter(({ id }) => !only || only.includes(id)), ...added.map((id) => ALL.find((one) => one.id === id)!)].filter(({ id }) => !closed.includes(id));
  const projects = [...order.flatMap((id) => all.filter((one) => one.id === id)), ...all.filter(({ id }) => !order.includes(id))];
  return (
    <NockerlNavLine
      projects={projects.map((one) => ({ ...one, ...linked(one) }))}
      places={PLACES.map((one) => ({ ...one, ...linked(one) }))}
      groups={GROUPS}
      open={open}
      beside={beside}
      onOpen={opens}
      onAdd={
        adds
          ? (id) => {
              heard.push(`adds ${id}`);
              setAdded([...added, id]);
              setOpen(id);
            }
          : undefined
      }
      onClose={
        closes
          ? (id) => {
              heard.push(`closes ${id}`);
              setClosed([...closed, id]);
              // The one below comes in its place, or the last one.
              const at = projects.findIndex((one) => one.id === id);
              if (id === open) setOpen((projects[at + 1] ?? projects[at - 1]!).id);
            }
          : undefined
      }
      onMove={
        moves
          ? (ids) => {
              heard.push(`moves ${ids.join(' ')}`);
              if (moves !== 'deaf') setOrder(ids);
            }
          : undefined
      }
      onEditGroup={edits ? (name) => void heard.push(`edits ${name}`) : undefined}
      onOutChange={(isOut) => void heard.push(isOut ? 'out' : 'in')}
      animateBackground={false}
      {...(asks && {
        isAdding,
        onAddingChange: (is) => {
          heard.push(is ? 'adding' : 'not adding');
          setIsAdding(is);
        },
      })}
      {...props}
    >
      {(id) => (
        <>
          <button type="button" style={{ height: '100%' }} onClick={() => void heard.push(`clicks on ${id}`)}>
            Page of {id}
          </button>
          {asks && <textarea aria-label="Message" style={{ position: 'absolute', right: 0, bottom: 0 }} />}
          <Looks of={id} />
        </>
      )}
    </NockerlNavLine>
  );
}

let app = 0;
/** `isNew` starts from the beginning. Otherwise only what stands on the line changes, as in an app. */
async function show(what: Shown, isNew: boolean): Promise<void> {
  await fonts;
  if (isNew) app += 1;
  flushSync(() => root.render(<App key={app} {...what} />));
}
Object.assign(globalThis, { show, heard: () => heard.splice(0), rooms: () => rooms.splice(0) });
