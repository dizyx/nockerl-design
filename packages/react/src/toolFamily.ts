/** What a tool is for. It decides the color of its sign. `agent` is only for subagents. */
export type NockerlToolFamily = 'shellFs' | 'agent' | 'scheduling' | 'planning' | 'external' | 'default';

export const TOOL_FAMILY: Record<NockerlToolFamily, string> = {
  shellFs: 'var(--color-family-shell-fs)',
  agent: 'var(--color-family-agent)',
  scheduling: 'var(--color-family-scheduling)',
  planning: 'var(--color-family-planning)',
  external: 'var(--color-family-external)',
  default: 'var(--color-family-default)',
};
