/** widget.ts: the words with which an app, or its server, says what stands in a widget. */

/** How something is doing: it is done, it runs, it waits for somebody, or it has failed. */
export type NockerlWidgetState = 'done' | 'runs' | 'waits' | 'failed';
