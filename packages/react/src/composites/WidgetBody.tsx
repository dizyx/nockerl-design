/**
 * WidgetBody draws what stands in a NockerlWidget when it comes as plain data. Where a thing leads, and what a word looks like as a sign, knows only the app. It is an
 * inner part, and it is not published.
 */
import type { ReactNode } from 'react';
import type { ComposeContract } from '../compose-contract.js';
import { WidgetLog } from '../behaviors/WidgetLog.js';
import { WidgetPictures } from '../behaviors/WidgetPictures.js';
import { NockerlWidgetRows } from '../behaviors/WidgetRows.js';
import { NockerlWidgetTable } from '../behaviors/WidgetTable.js';
import { WidgetWords } from '../behaviors/WidgetWords.js';
import { NockerlBarList } from '../primitives/BarList.js';
import { NockerlMarkLine } from '../primitives/MarkLine.js';
import { NockerlPeakChart } from '../primitives/PeakChart.js';
import type { NockerlWidgetBody } from '../widget.js';
import { sentId } from '../widgetBody.js';

interface WidgetBodyProps {
  /** As `readBody` has read it. */
  body: NockerlWidgetBody;
  /** What a screen reader calls it. */
  title: string;
  sign?: ((word: string) => ReactNode) | undefined;
  picture?: ((src: string) => ReactNode) | undefined;
  onOpen?: ((id: string) => void) | undefined;
  hrefOf?: ((id: string) => string | undefined) | undefined;
}

export function WidgetBody({ body, title, sign, picture, onOpen, hrefOf }: WidgetBodyProps) {
  const signOf = (word: string | undefined): ReactNode => (word === undefined ? undefined : sign?.(word));
  /** With `hrefOf`, only what has an address leads somewhere. */
  const leading = <T extends { id: string }>(one: T): T & { href?: string | null | undefined } => {
    const id = sentId(one.id);
    return { ...one, href: id === undefined ? null : hrefOf && (hrefOf(id) ?? null) };
  };
  const open = onOpen && ((id: string): void => onOpen(sentId(id)!));
  switch (body.kind) {
    case 'peaks':
      return <NockerlPeakChart height="fill" peaks={body.peaks} max={body.max} ariaLabel={title} />;
    case 'marks':
      return <NockerlMarkLine marks={body.marks} from={body.from} to={body.to} ariaLabel={title} />;
    case 'bars':
      return <NockerlBarList height="fill" bars={body.bars} max={body.max} more={body.more} ariaLabel={title} />;
    case 'rows':
      return <NockerlWidgetRows rows={body.rows.map((row) => ({ ...leading(row), sign: signOf(row.sign) }))} lines={body.lines} more={body.more} onOpen={open} ariaLabel={title} />;
    case 'table':
      return <NockerlWidgetTable columns={body.columns?.map(({ sign: word, label }) => ({ sign: signOf(word), label }))} rows={body.rows.map(leading)} more={body.more} onOpen={open} ariaLabel={title} />;
    case 'log':
      return <WidgetLog lines={body.lines.map(leading)} more={body.more} onOpen={open} ariaLabel={title} />;
    case 'words':
      return <WidgetWords text={body.text} by={body.by} state={body.state} />;
    case 'pictures':
      return <WidgetPictures pictures={body.pictures.map(leading)} more={body.more} picture={picture} onOpen={open} ariaLabel={title} />;
  }
}

/** LEAF: what it draws comes as data, and nobody puts anything into it. */
export const compose = { tier: 'leaf' } satisfies ComposeContract;

export default WidgetBody;
