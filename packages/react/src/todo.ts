/**
 * todo.ts: the steps of a session's plan, shared between NockerlTodoWidget (in the chat)
 * and NockerlChatInput (on the line of the message box).
 */

export type NockerlTodoState = 'pending' | 'running' | 'done' | 'blocked';

export interface NockerlTodoItem {
  /** A key that stays the same. Without it, the label is the key. */
  id?: string | undefined;
  /** What the step is. */
  label: string;
  /** How far it is. */
  state: NockerlTodoState;
  /** A line below it: why it is blocked, or what it does right now. */
  detail?: string | undefined;
}
