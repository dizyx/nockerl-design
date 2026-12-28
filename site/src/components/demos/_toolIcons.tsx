/**
 * _toolIcons: the drawings for the cards of tools in the demos. An app brings its own.
 */
import type { ReactNode } from 'react';
import { NockerlIcon } from '@dizyx/nockerl-react';

const drawing = (path: string, more?: ReactNode): ReactNode => (
  <NockerlIcon>
    {more}
    <path d={path} />
  </NockerlIcon>
);

export const TerminalIcon = drawing('M12 19h8M4 17l6-6-6-6');
export const FileIcon = drawing('M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6M10 9H8M16 13H8M16 17H8');
export const PencilIcon = drawing('M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8L2 21.4a.5.5 0 0 0 .6.6L7 20.7a2 2 0 0 0 .8-.5zM15 5l4 4');
export const GlobeIcon = drawing('M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20', <circle cx="12" cy="12" r="10" />);
export const SearchIcon = drawing('m21 21-4.3-4.3', <circle cx="11" cy="11" r="8" />);
export const ClockIcon = drawing('M12 6v6l4 2', <circle cx="12" cy="12" r="10" />);
export const PulseIcon = drawing('M22 12h-2.5a2 2 0 0 0-1.9 1.5l-2.4 8.3a.3.3 0 0 1-.4 0L9.2 2.2a.3.3 0 0 0-.4 0l-2.4 8.3A2 2 0 0 1 4.5 12H2');
export const StarIcon = drawing('M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z');
