/**
 * CardHead is the row at the top of the cards for a tool, for Thinking and for a subagent. All three have the
 * same one: a tile, a name with a line and labels, a second line, how it is doing, and an arrow. It is an
 * inner part, and it is not published.
 *
 * When the card can be opened, the whole row is one button. It lies over the row and does not contain it,
 * so that a link in the second line works by itself. A screen reader hears one sentence, `said`, and
 * nothing of the single pieces.
 *
 * A title made of words breaks when it has no room, and what stands at the right goes below it. The name of a
 * tool and its command do not break. They are cut off, and because whatever is cut off has to open in full, `onCut`
 * says what.
 */
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { ComponentStyles } from '../ComponentStyles.js';
import type { ComposeContract } from '../compose-contract.js';
import { dropShadow } from '../dropShadow.js';
import { cutOff, cutsTheFirst, firstLine, goesOn } from '../oneLine.js';
import { ONLY_SAID } from '../onlySaid.js';
import { CardLabel } from '../primitives/CardLabel.js';
import { NockerlIcon } from '../primitives/Icon.js';
import { unseen, unseenSaid } from '../unseen.js';

/** The second line: words, a command, or a link. */
export interface CardSecondLine {
  text: string;
  /** Makes it a link. It opens in a new tab, so that the page stays where it is. */
  href?: string | undefined;
  /** In the letters for code, for a command. */
  mono?: boolean | undefined;
  /** Behind the text, in the letters for code. */
  code?: string | undefined;
  /** What the button copies that stands beside the whole of it. Without this it copies the address of a link, or the words. */
  copyText?: string | undefined;
}

/** A label is gray. With `accent` it is cyan, for something that somebody should notice. */
export type CardHeadLabel = string | { text: string; accent: boolean };

/** What the row does not show, from the first word to the last: because it has no room, or because the text has more lines. */
export interface CardCut {
  /** The name itself. Then the line behind it has no room at all. */
  name: boolean;
  line: boolean;
  labels: string[];
  secondLine: boolean;
}
/** Below this width of the card itself, a word at the right that its sign says already leaves its room to the words at the left. */
const NARROW = 480;
export const NOTHING_CUT: CardCut = { name: false, line: false, labels: [], secondLine: false };

export interface CardHeadProps {
  /** The sign in the tile. */
  icon: ReactNode;
  name: string;
  /** Behind the name, in gray. */
  line?: string | undefined;
  /** `code` is for a tool, in one line. `words` is for a title, and it breaks. */
  letters?: 'code' | 'words' | undefined;
  labels?: CardHeadLabel[] | undefined;
  secondLine?: CardSecondLine | undefined;
  /** How it is doing, at the right. It is only for the eye. */
  end?: ReactNode;
  /** Buttons behind that. */
  actions?: ReactNode;
  /** All of it in one sentence, for a screen reader. */
  said: string;
  open: boolean;
  /** Without this, the row is no button and has no arrow. */
  onToggle?: (() => void) | undefined;
  /** Called when something else is cut off than before. Always the same function. */
  onCut?: ((cut: CardCut) => void) | undefined;
}

export const CARD_HEAD_STYLES = `
.nk-head { --nk-head-gap: calc(var(--space-2) + var(--space-0-5)); position: relative; box-sizing: border-box; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--nk-head-gap); min-height: var(--space-10); padding: var(--space-2) var(--space-3); }
.nk-head__all { all: unset; position: absolute; inset: 0; width: 100%; height: 100%; cursor: pointer; border-radius: var(--radius-control); transition: background-color var(--motion-duration-fast); }
.nk-head__all:hover { background: color-mix(in srgb, var(--color-on-card) 5%, transparent); }
.nk-head__all:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }
.nk-head__tile { flex: 0 0 auto; display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: var(--radius-pill); background: var(--color-card-surface3); color: var(--color-on-card);
  box-shadow: ${dropShadow('level1')}, inset 0 var(--space-px) 0 color-mix(in srgb, var(--color-core-white) 28%, transparent); }
.nk-head__tile svg { display: block; width: var(--icon-sm); height: var(--icon-sm); }

/* A label that has no room behind the name goes below it. When there is less room than this for the words, how it is doing goes below them. */
.nk-head__words { flex: 1 1 var(--space-16); min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-0-5) var(--space-2); }
/* One line, with every space that a command has. */
.nk-head .nk-head__words > * { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: pre; tab-size: 4; }
.nk-head__name { font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-head__name--words { font: var(--font-weight-regular) var(--font-size-14)/var(--font-line-height-20) var(--font-family-sans); }
.nk-head .nk-head__name--words { white-space: normal; overflow-wrap: anywhere; }
.nk-head__line { color: var(--color-on-card-muted); }
/* The three dots have the color of the box that cuts. So the box has the one of the line, as long as the name has room. */
.nk-head__name--line:not([data-cut]) { color: var(--color-on-card-muted); }
.nk-head__name--line > .nk-head__first { color: var(--color-on-card); }
/* Small letters in the line of larger ones: without a height of their own they would stretch it. */
.nk-head__name--words .nk-head__line { font-size: var(--font-size-12); font-weight: var(--font-weight-light); line-height: 1; }
/* It is as wide as its words, so that the row notices when their letters load late. */
.nk-head__below { flex: 1 0 100%; min-width: 0; display: flex; }
.nk-head__second { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--color-on-card-muted); font: var(--font-weight-light) var(--font-size-12)/var(--font-line-height-16) var(--font-family-sans); }
/* A link has another color than the gray words, and so have the three dots in it. */
.nk-head__second:has(> .nk-head__link) { color: var(--color-on-card); }
.nk-head__second:has(> .nk-head__link:hover) { color: var(--color-accent-primary); }
.nk-head__second--mono { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); }
/* It lies above the button. */
.nk-head__link { position: relative; z-index: 1; color: var(--color-on-card); text-decoration: underline var(--space-px) var(--color-accent-primary); text-underline-offset: calc(var(--space-0-5) + var(--space-px)); }
.nk-head__link:hover { color: var(--color-accent-primary); }
.nk-head__link:focus-visible { outline: var(--space-0-5) solid var(--color-accent-primary); outline-offset: calc(-1 * var(--space-0-5)); }

/* The room of the arrow stays when there is none, so that what is at the right stands in one column in every card. */
.nk-head__end { flex: 0 0 auto; max-width: 100%; margin-left: auto; display: flex; align-items: center; gap: var(--nk-head-gap); }
.nk-head[data-narrow] .nk-sign__can-go { display: none; }
.nk-head__arrow { flex: 0 0 auto; width: var(--icon-md); height: var(--icon-md); color: var(--color-on-card-muted); }
.nk-head__arrow svg { display: block; width: 100%; height: 100%; transition: transform var(--motion-duration-base); }
.nk-head--open .nk-head__arrow svg { transform: rotate(180deg); }
/* With a title made of words, everything breaks. Each piece keeps to the left edge of the title then, and the tile stays beside the title. The arrow stays at the right. */
.nk-head__rest { box-sizing: border-box; display: contents; }
.nk-head--words { --nk-head-in: calc(var(--space-6) + var(--nk-head-gap)); flex-wrap: nowrap; }
.nk-head--words .nk-head__rest { flex: 1 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--nk-head-gap); padding-left: var(--nk-head-in); }
.nk-head--words .nk-head__tile { margin-left: calc(-1 * var(--nk-head-in)); }
.nk-head--words .nk-head__words { flex-basis: min(3 * var(--space-16) + var(--space-2), 100% - var(--space-px)); }
.nk-head--words .nk-head__words .nk-label { white-space: normal; }
.nk-head--words .nk-head__second { white-space: normal; overflow-wrap: anywhere; }
.nk-head--words .nk-head__end { position: relative; z-index: 1; flex-wrap: wrap; margin-left: 0; gap: var(--space-1) var(--space-2); }
.nk-head__facts { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); }
.nk-head__fact { min-width: 0; overflow-wrap: anywhere; color: var(--color-on-card-muted); font: var(--font-weight-regular) var(--font-size-12)/var(--font-line-height-16) var(--font-family-mono); }
.nk-head__code { font-family: var(--font-family-mono); font-weight: var(--font-weight-regular); }
.nk-head__said { ${ONLY_SAID} }
@media (prefers-reduced-motion: reduce) { .nk-head__all, .nk-head__arrow svg { transition: none; } }
`;

/** The words of the second line, or its link. A card shows them inside once more, when they are cut off in the row. */
export const SecondWords = ({ text, href, code }: CardSecondLine) =>
  href ? (
    <a className="nk-head__link" href={href} target="_blank" rel="noreferrer" aria-label={`${unseenSaid(text)} (opens in a new tab)`}>
      {unseen(text)}
    </a>
  ) : (
    <>
      {unseen(text)}
      {code && ' '}
      {code && <span className="nk-head__code">{unseen(code)}</span>}
    </>
  );

export function CardHead({ icon, name, line, letters = 'code', labels = [], secondLine, end, actions, said, open, onToggle, onCut }: CardHeadProps) {
  const words = useRef<HTMLSpanElement>(null);
  const known = useRef(JSON.stringify(NOTHING_CUT));
  const texts = JSON.stringify([name, line, labels, secondLine]);
  const [lineGoesOn, secondGoesOn] = [goesOn(line), goesOn(secondLine?.text)];
  useLayoutEffect(() => {
    const name = words.current!.firstElementChild!;
    const labels = [...words.current!.querySelectorAll('.nk-label')];
    const second = words.current!.querySelector('.nk-head__second');
    const head = words.current!.closest<HTMLElement>('.nk-head')!;
    const look = (): void => {
      // This comes first, because it makes room. It is no container query: a card in one would no longer be as wide as its words where nobody gives it a width.
      head.toggleAttribute('data-narrow', head.parentElement!.offsetWidth < NARROW);
      const cut: CardCut = {
        name: cutsTheFirst(name, name.firstElementChild),
        line: cutOff(name) || lineGoesOn,
        labels: labels.filter((one) => cutOff(one)).map((one) => one.textContent!),
        secondLine: second !== null && (cutOff(second) || secondGoesOn),
      };
      // At once, and not when React draws the next time, or the dots would have the wrong color until then.
      name.toggleAttribute('data-cut', cut.name);
      const next = JSON.stringify(cut);
      if (next !== known.current) onCut?.(cut);
      known.current = next;
    };
    look();
    // Other words, and other widths: the window changes them, and so does what stands at the right.
    const sizes = new ResizeObserver(look);
    for (const one of [head, name, ...labels, second]) if (one) sizes.observe(one);
    return () => sizes.disconnect();
  }, [texts, lineGoesOn, secondGoesOn, onCut]);

  const arrow = <span className="nk-head__arrow">{onToggle && <NockerlIcon name="chevronDown" />}</span>;
  return (
    <div className={['nk-head', open ? 'nk-head--open' : '', letters === 'words' ? 'nk-head--words' : ''].filter(Boolean).join(' ')}>
      {onToggle ? <button type="button" className="nk-head__all" aria-expanded={open} aria-label={unseenSaid(said)} onClick={onToggle} /> : <span className="nk-head__said">{unseenSaid(said)}</span>}
      <span className="nk-head__rest">
        <span className="nk-head__tile" aria-hidden="true">
          {icon}
        </span>
        <span ref={words} className="nk-head__words">
          <span className={['nk-head__name', letters === 'words' ? 'nk-head__name--words' : line && 'nk-head__name--line'].filter(Boolean).join(' ')} aria-hidden="true">
            <span className="nk-head__first">{unseen(name)}</span>
            {line && ' '}
            {line && (
              <span className="nk-head__line">
                {letters === 'words' && '· '}
                {unseen(firstLine(line))}
              </span>
            )}
          </span>
          {labels.map((label, i) => {
            const { text, accent } = typeof label === 'string' ? { text: label, accent: false } : label;
            return <CardLabel key={i} text={text} accent={accent} />;
          })}
          {secondLine && (
            <span className="nk-head__below">
              <span className={secondLine.mono ? 'nk-head__second nk-head__second--mono' : 'nk-head__second'} aria-hidden={secondLine.href ? undefined : true}>
                <SecondWords {...secondLine} text={firstLine(secondLine.text)} />
              </span>
            </span>
          )}
        </span>
        {letters === 'code' && (
          <span className="nk-head__end" aria-hidden="true">
            {end}
            {arrow}
          </span>
        )}
        {letters === 'words' && (end || actions) && (
          <span className="nk-head__end">
            {end && (
              <span className="nk-head__facts" aria-hidden="true">
                {end}
              </span>
            )}
            {actions}
          </span>
        )}
      </span>
      {letters === 'words' && onToggle && arrow}
      <ComponentStyles name="card-head" css={CARD_HEAD_STYLES} />
    </div>
  );
}

/** LEAF: everything in it is data. OWNS button, a: the row is the button, and the link looks like the words around it. */
export const compose = { tier: 'leaf', owns: ['button', 'a'] } satisfies ComposeContract;

export default CardHead;
