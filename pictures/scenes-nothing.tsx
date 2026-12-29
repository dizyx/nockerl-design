/**
 * scenes-nothing.tsx: where nothing is, what is still loading, and the way to what is new.
 */
import type { CSSProperties, ReactNode } from 'react';
import { NockerlButton, NockerlEmptyState, NockerlIcon, NockerlJumpToLatest, NockerlSkeleton, NockerlSkeletonGroup, NockerlSurface } from '../packages/react/src/index';
import type { Scene } from './scene';

const chat = <NockerlIcon strokeWidth={1.6} path="M20 14.5a2.5 2.5 0 0 1-2.5 2.5H9l-4.5 3.5V6.5A2.5 2.5 0 0 1 7 4h10.5A2.5 2.5 0 0 1 20 6.5z" />;
const lens = <NockerlIcon strokeWidth={1.6} path="M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm9 15.5-3.6-3.6" />;
const warning = <NockerlIcon strokeWidth={1.6} path="M10.3 4.3 2.5 18a1.8 1.8 0 0 0 1.6 2.7h15.8a1.8 1.8 0 0 0 1.6-2.7L13.7 4.3a1.95 1.95 0 0 0-3.4 0ZM12 9.5v4.5M12 17.4h.01" />;

const Two = ({ children }: { children: ReactNode }) => <div className="grid">{children}</div>;
/** A card that is higher than what is in it. */
const Card = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <NockerlSurface level={2} style={{ display: 'flex', flexDirection: 'column', ...style }}>
    {children}
  </NockerlSurface>
);

const empty: Scene = {
  name: 'empty-state',
  widths: [850],
  show: () => (
    <Two>
      <Card style={{ minHeight: 330 }}>
        <NockerlEmptyState
          icon={chat}
          tone="brand"
          title="No sessions yet"
          description="Your first one shows up here, together with everything that it does while you are away."
          actions={
            <>
              <NockerlButton variant="primary" text="New session" />
              <NockerlButton variant="ghost" text="Look around" />
            </>
          }
        />
      </Card>
      <Card>
        <NockerlEmptyState icon={warning} tone="error" title="The files are not here" description="Something went wrong on the way." actions={<NockerlButton variant="tertiary" text="Try again" />} />
      </Card>
      <NockerlEmptyState icon={lens} title="No matches" description="Try a different search." />
      <Two>
        <Card>
          <NockerlEmptyState compact icon={lens} title="No matches in this project" description="Look in all of them, or try a different search." />
        </Card>
        <Card>
          <NockerlEmptyState compact title="Nothing to do" />
        </Card>
      </Two>
    </Two>
  ),
};

const waiting: Scene = {
  name: 'skeleton',
  widths: [850],
  show: () => (
    <Two>
      <Card style={{ padding: 16 }}>
        <NockerlSkeletonGroup label="Loading a card" className="column">
          <NockerlSkeleton shape="thumb" />
          <NockerlSkeleton shape="heading" width="64%" />
          <NockerlSkeleton lines={3} />
          <div className="row">
            <NockerlSkeleton shape="button" />
            <NockerlSkeleton shape="chip" />
            <NockerlSkeleton shape="chip" width={48} />
          </div>
        </NockerlSkeletonGroup>
      </Card>
      <div className="column">
        <Card style={{ padding: 16 }}>
          <NockerlSkeletonGroup label="Loading a row" motion="shimmer" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <NockerlSkeleton shape="avatar" />
            <NockerlSkeleton lines={2} />
            <NockerlSkeleton shape="avatar" size={28} />
          </NockerlSkeletonGroup>
        </Card>
        <NockerlSkeleton width={200} height={40} />
        <div className="row">
          <NockerlJumpToLatest />
          <NockerlJumpToLatest count={3} />
          <NockerlJumpToLatest count={120} />
          {/* At the end of a chat, nobody sees it. */}
          <NockerlJumpToLatest count={7} hidden />
        </div>
      </div>
    </Two>
  ),
};

export const NOTHING: Scene[] = [empty, waiting];
