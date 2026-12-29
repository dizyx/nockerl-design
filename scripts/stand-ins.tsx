// Stand-ins for the names that the web examples in the docs make up, one section for each page.
// `bun run check:examples tsx` checks every example with them, and says when one is missing or no
// longer needed. `ReactNode` is known here. An example has to import everything itself, as in an app.
// A package that an example imports from belongs into the dev dependencies of `site`, so that its real
// types are checked. For a large one, a line like `declare module 'lucide-react';` is enough. The
// compiler then accepts everything that comes from it.

// == approval-content
declare const open: boolean;
declare const choices: { value: string; label: string }[];
declare const choice: string;
declare function setChoice(next: string): void;
declare function approve(): void;
declare function deny(): void;
declare function submit(): void;
declare function cancel(): void;
declare function RiskBanner(): ReactNode;

// == avatar
declare const user: { photoUrl: string };
declare const members: { name: string; src?: string }[];
declare function openSettings(): void;

// == badge
declare function BellIcon(): ReactNode;

// == banner
declare function ack(): void;
declare function retry(): void;
declare function openLogs(): void;

// == bottom-sheet
interface SheetProps { open: boolean; onDismiss: () => void }
declare function share(): void;
declare function rename(): void;
declare function remove(): void;
declare function ShareIcon(): ReactNode;
declare function RenameIcon(): ReactNode;
declare function TrashIcon(): ReactNode;

// == button
declare function createSession(): void;
declare function openFiles(): void;
declare function archiveAll(): void;
declare function dismiss(): void;
declare function confirmDelete(): void;
declare function navigate(to: string): void;

// == chart
declare const cloud: number[];
declare const local: number[];
declare const tokenTrend: number[];

// == chat-input
interface ComposerProps { onSend: (text: string) => void; onMic: () => void; onAttach: () => void }
declare const pending: { src: string; alt: string }[];
declare function setPending(update: (images: typeof pending) => typeof pending): void;

// == chip
declare function removeTag(tag: string): void;

// == cluster-grid
declare const gpuTrend: number[];

// == code-block
declare const output: string;
declare const command: string;
declare const input: string;
declare const problem: string;

// == conversation
declare function TerminalIcon(): ReactNode;

// == dev-status-bar
declare const branchIcon: ReactNode;
declare function openBranches(): void;
declare function openPalette(): void;

// == dev-tab-bar
declare const files: { path: string; name: string; unsaved: boolean }[];
declare const activePath: string;
declare function setActivePath(path: string): void;
declare function closeFile(path: string): void;

// == dialog
interface Props { open: boolean; name: string; onCancel: () => void; onDelete: () => void }

// == diff
declare const before: string;
declare const after: string;
declare const input: { file_path: string; old_string: string; new_string: string };
declare function PencilIcon(): ReactNode;

// == divider
declare function Card(props: { children: ReactNode }): ReactNode;
declare function Row(props: { label: string; value: string }): ReactNode;
declare function Inline(props: { children: ReactNode }): ReactNode;

// == drawer
declare const active: { id: string };
declare function SessionInspector(props: { session: typeof active }): ReactNode;
declare function open(): void;
declare function goChat(): void;
declare function goTasks(): void;
declare function goFiles(): void;
declare function ChatIcon(): ReactNode;
declare function TasksIcon(): ReactNode;
declare function FilesIcon(): ReactNode;

// == empty-state
declare module 'lucide-react';
declare function createSession(): void;
declare function clearFilter(): void;
declare function reload(): void;

// == file-explorer
declare const forest: import('@dizyx/nockerl-react').NockerlTreeNode[];
declare const expanded: Set<string>;
declare function setExpanded(next: Set<string>): void;
declare const activePath: string;
declare function openFile(path: string): void;
declare const collapseIcon: ReactNode;
declare function collapseAll(): void;
declare function load(): void;

// == floating-pills
declare const sessions: { slug: string; name: string; engine: 'nockerl' | 'cloud'; dot: import('@dizyx/nockerl-react').NockerlSessionChipDot; ratio: number | null }[];
declare const active: string;
declare function createSession(): void;
declare function selectSession(slug: string): void;
declare const chipGlyph: ReactNode;
declare const cloudGlyph: ReactNode;
declare const checkGlyph: ReactNode;
declare const isAtTheEnd: boolean;
declare function toTheEnd(): void;

// == form-layout
declare function Form(props: { onSubmit: (e: import('react').FormEvent) => void; maxWidth: 'sm' | 'md' | 'lg' | number; 'aria-label': string; children: ReactNode }): ReactNode;
declare function FormSection(props: { title: string; description: string; optional?: boolean; children: ReactNode }): ReactNode;
declare function FormRow(props: { columns: 1 | 2; children: ReactNode }): ReactNode;
declare function SettingRow(props: { label: string; description: string; children: ReactNode }): ReactNode;
declare function FormActions(props: { sticky: boolean; children: ReactNode }): ReactNode;
declare const name: string;
declare const handle: string;
declare const email: string;
declare const role: string;
declare const roles: { value: string; label: string }[];
declare const digest: boolean;
declare const mentions: boolean;
declare const saving: boolean;
declare function setName(next: string): void;
declare function setHandle(next: string): void;
declare function setEmail(next: string): void;
declare function setRole(next: string): void;
declare function setDigest(on: boolean): void;
declare function setMentions(on: boolean): void;
declare function save(): void;
declare function cancel(): void;

// == icon-button
declare module 'lucide-react';
declare const sessionId: string;
declare function openMenu(): void;
declare function createSession(): void;
declare function send(): void;
declare function stop(): void;

// == installation
declare module '@dizyx/nockerl-tokens/tokens.css';

// == job-row
declare function openNotification(): void;

// == key-value
declare const input: { file_path: string; new_string: string; replace_all: boolean };
declare const session: { id: string; ended?: string };
declare function PencilIcon(): ReactNode;

// == link
declare function DownloadIcon(): ReactNode;

// == list
interface Session { id: string; name: string; statusLine: string; status: 'success' | 'warning' | 'error' | 'info'; timeAgo: string }
interface SessionListProps { groups: { key: string; label: string; items: Session[] }[]; activeId: string; density: 'comfortable' | 'dense'; onSelect: (id: string) => void }
declare function List(props: { variant: 'card' | 'plain'; density: 'comfortable' | 'dense'; selection: 'none' | 'single' | 'multi'; 'aria-label': string; children: ReactNode }): ReactNode;
declare function ListSection(props: { label: string; count: number; sticky: boolean; children: ReactNode }): ReactNode;

// == list-item
interface Session { id: string; name: string; statusLine: string; status: 'success' | 'warning' | 'error' | 'info'; timeAgo: string }
interface SessionListProps { sessions: Session[]; activeId: string; onSelect: (id: string) => void }

// == long-press-pop
interface Message { text: string }
interface PopAction { id: string; label: string; icon: ReactNode; tone?: 'danger'; onSelect: () => void }
declare function LongPressPop(props: { actions: PopAction[]; children: ReactNode }): ReactNode;
declare function copy(message: Message): void;
declare function select(message: Message): void;
declare function share(message: Message): void;
declare function remove(message: Message): void;
declare function CopyIcon(): ReactNode;
declare function CheckIcon(): ReactNode;
declare function ShareIcon(): ReactNode;
declare function TrashIcon(): ReactNode;

// == menu
declare function run(id: string): void;
declare function MoreIcon(): ReactNode;
declare const entries: import('@dizyx/nockerl-react').MenuItem[];

// == message
declare const reply: string;
declare const textSoFar: string;
declare function retry(): void;
declare function discard(): void;
declare function RetryIcon(): ReactNode;
declare function DiscardIcon(): ReactNode;

// == prose
declare const cleanHtml: string;

// == radio-group
declare const MODELS: { value: string; label: string; description: string }[];
declare const model: string;
declare function setModel(next: string): void;

// == recording-hud
interface RecorderState { phase: 'recording' | 'paused' | 'transcribing' | 'result' | 'error'; levels: number[]; elapsedSeconds: number; pasted: boolean; error: string }
declare function RecordingHud(props: Omit<RecorderState, 'elapsedSeconds'> & { elapsed: number; mark?: ReactNode }): ReactNode;

// == segmented-control
declare function TaskList(): ReactNode;
declare function TaskGrid(): ReactNode;
declare function TaskBoard(): ReactNode;
declare const theme: string;
declare function setTheme(next: string): void;

// == skeleton
interface Session { id: string }
declare function SessionRow(props: { session: Session }): ReactNode;

// == slider
declare const topP: number;
declare const q: number;
declare function setTopP(next: number): void;
declare function setQ(next: number): void;

// == subagents
declare function SearchIcon(): ReactNode;
declare function RefreshIcon(): ReactNode;
declare function refresh(): void;
declare function loadMore(): void;
declare function stop(): void;
declare const stopping: boolean;
declare const task: string;
declare const request: string;
declare const endpoint: string;

// == system-line
declare function CompactIcon(): ReactNode;

// == table
interface Session { id: string; name: string; status: 'active' | 'idle'; tokens: number; cost: number; updatedLabel: string }
type Sort = import('@dizyx/nockerl-react').NockerlTableSort;
interface SessionsTableProps { rows: Session[]; sort: Sort; selected: Set<string>; onSort: (next: Sort) => void; onSelect: (ids: Set<string>) => void }
declare function NameCell(props: { status: Session['status']; label: string }): ReactNode;
declare function StatusPill(props: { status: Session['status'] }): ReactNode;
declare function SummaryRow(props: { rows: Session[] }): ReactNode;
declare function EmptyState(): ReactNode;

// == tabs
declare const tab: string;
declare const tabs: import('@dizyx/nockerl-react').TabItemDef[];
declare function setTab(next: string): void;
declare function renderPanel(value: string): ReactNode;
declare function SectionBody(props: { section: string }): ReactNode;
declare function OverviewIcon(): ReactNode;
declare function ActivityIcon(): ReactNode;
declare function FilesIcon(): ReactNode;
declare function SettingsIcon(): ReactNode;

// == text-field
declare const emailError: string;

// == thinking
declare const words: number;
declare const thoughts: string;
declare const answer: ReactNode;

// == toast
declare function Pages(): ReactNode;
declare function archiveSession(id: string): Promise<void>;
declare function restoreSession(id: string): void;
declare function takeAway(): void;

// == tool-card
declare const command: string;
declare const script: string;
declare const output: string;
declare function TerminalIcon(): ReactNode;
declare function ClockIcon(): ReactNode;
declare function GlobeIcon(): ReactNode;

// == toolbar
interface Roving { tab: number; reg: (index: number, el: HTMLButtonElement | null) => void; onKey: (e: import('react').KeyboardEvent, index: number) => void }
declare function Toolbar(props: { label: string; children: (roving: Roving) => ReactNode }): ReactNode;
declare const open: boolean;
declare function setOpen(next: boolean): void;
declare function createSession(): void;
declare function BoldIcon(): ReactNode;
declare function ItalicIcon(): ReactNode;
declare function PlusIcon(): ReactNode;
declare function KebabIcon(): ReactNode;

// == tooltip
declare function copyLink(): void;
declare function favorite(): void;

// == top-bar
declare function TopBar(props: { brand?: ReactNode; leading?: ReactNode; title: string; align?: 'lead' | 'center'; actions?: ReactNode }): ReactNode;
declare function ClusterStatus(props: { online: number; total: number; onClick: () => void }): ReactNode;
declare function InboxButton(props: { count: number; onClick: () => void }): ReactNode;
declare const user: { name: string; photo: string };
declare function openCluster(): void;
declare function openInbox(): void;
declare function openSettings(): void;
declare function goBack(): void;
