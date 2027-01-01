/** widget.ts: the words with which an app, or its server, says what stands in a widget. Everything here can be sent as JSON. */

/** How something is doing: it is done, it runs, it waits for somebody, or it has failed. */
export type NockerlWidgetState = 'done' | 'runs' | 'waits' | 'failed';

/**
 * What stands in a `NockerlWidget`, as plain data. So a server can say it, once for every platform, and a new widget needs no new version of the app.
 *
 * A sign is a word, and the app makes a picture out of it. Every time is a word, too, and stands there as it is.
 */
export type NockerlWidgetBody =
  | { kind: 'peaks'; peaks: readonly { id: string; label: string; value: number; said?: string | undefined; tone?: 'runs' | undefined }[]; max?: number | undefined }
  | { kind: 'marks'; marks: readonly { id: string; label: string; at: number }[]; from: string; to: string }
  | {
      kind: 'bars';
      bars: readonly { id: string; label: string; value: number; said?: string | undefined; tone?: 'runs' | 'waits' | 'urgent' | undefined }[];
      max?: number | undefined;
      more?: number | undefined;
    }
  | {
      kind: 'rows';
      rows: readonly {
        id: string;
        sign?: string | undefined;
        name: string;
        says?: string | undefined;
        end?: string | undefined;
        state?: NockerlWidgetState | undefined;
        values?: readonly number[] | undefined;
      }[];
      lines?: 1 | 2 | undefined;
      more?: number | undefined;
    }
  | {
      kind: 'table';
      columns?: readonly { sign?: string | undefined; label: string }[] | undefined;
      rows: readonly { id: string; name: string; says?: string | undefined; values: readonly (string | { text?: string | undefined; state: NockerlWidgetState })[] }[];
      more?: number | undefined;
    }
  | { kind: 'log'; lines: readonly { id: string; of: string; at: string; text: string; state?: NockerlWidgetState | undefined }[]; more?: number | undefined }
  | { kind: 'words'; text: string; by?: string | undefined; state?: NockerlWidgetState | undefined }
  | { kind: 'pictures'; pictures: readonly { id: string; src: string; of: string; at: string }[]; more?: number | undefined };

/** One of the things that stand below each other in a widget that is large. With a `title`, that stands above it. */
export type NockerlWidgetLargeBody = NockerlWidgetBody & { title?: string | undefined };
