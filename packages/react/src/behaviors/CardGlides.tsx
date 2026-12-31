/** CardGlides has everything that stands in a card, and sees when that becomes something else. Then it glides there, see cardGlide.ts. It is an inner part, and it is not published. */
import { Component, createRef } from 'react';
import type { ReactNode } from 'react';
import { cardGlide, type CardGlide, type CardLook } from '../cardGlide.js';
import type { ComposeContract } from '../compose-contract.js';

interface CardGlidesProps {
  /** A name for what stands in it. When it is another one, it glides. */
  look: string;
  className: string;
  children: ReactNode;
}

export class CardGlides extends Component<CardGlidesProps> {
  private readonly all = createRef<HTMLDivElement>();
  private glide: CardGlide | undefined;
  private waits = false;

  override componentDidMount(): void {
    this.glide = cardGlide(this.all.current!);
  }
  /** The last moment in which the page still is as it was. */
  override getSnapshotBeforeUpdate({ look }: CardGlidesProps): CardLook | null {
    return look === this.props.look || this.waits ? null : (this.glide?.look() ?? null);
  }
  override componentDidUpdate({ look }: CardGlidesProps, _: unknown, was: CardLook | null): void {
    if (!was) return;
    this.waits = true;
    // A list knows how many rows have room only after it has been drawn once. So this waits until everything is there, and nobody has seen any of it yet.
    queueMicrotask(() => {
      this.waits = false;
      this.glide?.play(was, this.props.look, look);
    });
  }
  override componentWillUnmount(): void {
    this.glide?.stop();
    this.glide = undefined;
  }
  override render(): ReactNode {
    const { className, children } = this.props;
    return (
      <div ref={this.all} className={className}>
        {children}
      </div>
    );
  }
}

/** CONTAINER: anything can stand in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default CardGlides;
