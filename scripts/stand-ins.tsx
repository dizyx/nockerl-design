// Stand-ins for the names that the web examples in the docs make up, one section for each page.
// `bun run check:examples tsx` checks every example with them, and says when one is missing or no
// longer needed. `ReactNode` is known here. An example has to import everything itself, as in an app.
// A package that an example imports from belongs into the dev dependencies of `site`, so that its real
// types are checked. For a large one, a line like `declare module 'lucide-react';` is enough. The
// compiler then accepts everything that comes from it.

// == README
declare module '@dizyx/nockerl-tokens/tokens.css';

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
declare function retry(): void;
declare function hide(): void;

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

// == card
declare module 'lucide-react';
declare function SessionSettings(): ReactNode;
declare function refresh(): void;
declare function reset(): void;
declare function save(): void;

// == changes
declare function useContentOf(path: string | undefined): import('@dizyx/nockerl-react').NockerlFileContent | undefined;
declare function useChangeOf(path: string | undefined): import('@dizyx/nockerl-react').NockerlFileChange | undefined;

// == chat
declare function TerminalIcon(): ReactNode;

// == chat-input
interface ComposerProps { onSend: (text: string) => void; onMic: () => void; onAttach: () => void }
declare const pending: { src: string; alt: string }[];
declare function setPending(update: (images: typeof pending) => typeof pending): void;
declare const composer: Pick<import('@dizyx/nockerl-react').NockerlChatInputProps, 'value' | 'onValueChange' | 'onSend' | 'onMic'>;
interface BackgroundJob { id: string; what: string; duration: string; isStopping: boolean }
declare const jobs: BackgroundJob[];
declare function stop(job: BackgroundJob): void;
declare function showInChat(job: BackgroundJob): void;
declare const isWorking: boolean;
declare const isStopping: boolean;
declare function stopReply(): void;
declare const asked: { id: string; command: string } | undefined;
declare function allow(question: { id: string }, howLong: 'once' | 'always'): void;
declare function deny(question: { id: string }): void;
declare function forget(): void;
declare function record(): void;
declare function AgainIcon(): ReactNode;
declare function TerminalIcon(): ReactNode;

// == chip
declare function removeTag(tag: string): void;

// == cluster-grid
interface Node { name: string; online: boolean; gpuLastHour: number[] }

// == cut-card
declare function MicIcon(): ReactNode;

// == code-block
declare const source: string;
declare const output: string;
declare const command: string;
declare const input: string;
declare const problem: string;

// == dev-status-bar
declare function openBranches(): void;
declare function openSearch(): void;

// == dialog
interface Props { open: boolean; name: string; onCancel: () => void; onDelete: () => void }

// == diff
declare const before: string;
declare const after: string;
declare const input: { file_path: string; old_string: string; new_string: string };
declare function PencilIcon(): ReactNode;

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
declare function reload(): void;

// == faceted-background
declare const words: string;
declare function setWords(words: string): void;

// == file-explorer
declare function load(): void;

// == file-viewer
declare function useContentOf(path: string | undefined): import('@dizyx/nockerl-react').NockerlFileContent | undefined;
declare function isInTheProject(path: string): boolean;

// == filter-pill
declare const webIcon: ReactNode;
declare const machinesIcon: ReactNode;
declare function widgetsFor(value: { kind?: string | undefined; group?: string | undefined; projects?: readonly string[] | undefined }): { id: string }[];
declare function Widgets(props: { of: { id: string }[] }): ReactNode;

// == form-layout
declare function save(event: import('react').FormEvent): void;
declare function cancel(): void;

// == icon-button
declare module 'lucide-react';
declare const sessionId: string;
declare function openMenu(): void;
declare function createSession(): void;
declare function send(): void;
declare function stop(): void;
declare function createNote(): void;

// == inbox
declare function markAsRead(id: string): void;
declare function archive(id: string): void;

// == job-row
declare function openMessage(): void;

// == key-value
declare const input: { file_path: string; new_string: string; replace_all: boolean };
declare const session: { id: string; ended?: string };
declare function PencilIcon(): ReactNode;

// == link
declare function DownloadIcon(): ReactNode;
declare function navigate(to: string): void;

// == list-item
interface Session { id: string; name: string; statusLine: string; status: 'success' | 'warning' | 'error' | 'info' | 'idle'; timeAgo: string }
interface SessionListProps { sessions: Session[]; activeId: string; onSelect: (id: string) => void }
interface GroupedSessionsProps { groups: { label: string; sessions: Session[] }[]; activeId: string; onSelect: (id: string) => void }
interface KeyListProps { keys: { id: string; name: string; lastUsed: string }[]; onOpen: (id: string) => void; onTakeAway: (id: string) => void }

// == menu
declare function run(id: string): void;
declare function MoreIcon(): ReactNode;

// == message
declare const reply: string;
declare const textSoFar: string;
declare const sent: { id: string; text: string; waits?: import('@dizyx/nockerl-react').NockerlMessageWaits; reason?: string; until?: string };
declare function takeBack(id: string): void;
declare function readAt(id: string, when: import('@dizyx/nockerl-react').NockerlMessageWaits): void;
declare function retry(): void;
declare function discard(): void;
declare function RetryIcon(): ReactNode;
declare function DiscardIcon(): ReactNode;
declare const note: { text: string; sender: string };
declare function openChat(id: string): void;
declare function BookIcon(): ReactNode;

// == nav-line
declare const folderIcon: ReactNode;
declare const inboxIcon: ReactNode;
declare const pond: import('@dizyx/nockerl-react').NockerlNavStop;
declare function Page(props: { id: string }): ReactNode;
declare function editGroup(name: string): void;

// == photos
type NockerlPhoto = import('@dizyx/nockerl-react').NockerlPhoto;
interface Picture { id: string; address: string; words: string; width: number; height: number }

// == opening-fields
declare const models: import('@dizyx/nockerl-react').RadioOption[];
declare function StarIcon(): ReactNode;
declare function SlidersIcon(): ReactNode;
declare function Sampling(): ReactNode;

// == page-head
declare const tasks: { title: string }[];
declare function TaskList(props: { tasks: { title: string }[] }): ReactNode;
declare function Page(props: { of: string }): ReactNode;
declare const pumps: { name: string; litres: number }[];
declare const pumpIcon: ReactNode;
declare const dropIcon: ReactNode;
declare function open(name: string): void;

// == project-page
declare const tasksIcon: ReactNode;
declare const filesIcon: ReactNode;
declare const aboutIcon: ReactNode;
declare function createSession(): void;
declare function Chat(props: { of: string; style: import('react').CSSProperties }): ReactNode;
declare function Tasks(props: { onOpen?: (id: string) => void }): ReactNode;
declare function Task(props: { id: string }): ReactNode;
declare function Files(): ReactNode;
declare function About(): ReactNode;

// == prose
declare const cleanHtml: string;

// == radio-group
declare const MODELS: { value: string; label: string; description: string }[];
declare const model: string;
declare function setModel(next: string): void;
declare const account: string;
declare function setAccount(next: string): void;

// == recording-hud
interface Recorder { isOn: boolean; phase: import('@dizyx/nockerl-react').NockerlRecordingHudPhase; time: string; levels: number[]; wasPasted: boolean; problem: string; start(): void; finish(): void; cancel(): void }
declare const recorder: Recorder;
declare const composer: Pick<import('@dizyx/nockerl-react').NockerlChatInputProps, 'value' | 'onValueChange' | 'onSend'>;

// == search-field
interface Session { id: string; name: string }
declare function SessionList(props: { sessions: Session[] }): ReactNode;

// == segmented-control
declare function TaskList(): ReactNode;
declare function TaskGrid(): ReactNode;
declare function TaskBoard(): ReactNode;
declare const theme: string;
declare function setTheme(next: string): void;
declare const STAR: string;
declare const harness: string;
declare function setHarness(next: string): void;

// == sessions
declare function Chat(props: { of: string }): ReactNode;
declare const cloudIcon: ReactNode;
declare const leafLogo: ReactNode;
declare const flakeLogo: ReactNode;
declare const tasksIcon: ReactNode;
declare const filesIcon: ReactNode;
declare function createSession(): void;
declare function showActions(id: string): void;
declare function openPm(): void;
declare const isAtTheEnd: boolean;
declare function toTheEnd(): void;

// == session-panel
declare function renameSession(id: string, name: string): void;
declare function startSession(name: string, harness: string, account: string): void;

// == skeleton
interface Session { id: string }
declare function SessionRow(props: { session: Session }): ReactNode;

// == subagents
declare function SearchIcon(): ReactNode;
declare function PencilIcon(): ReactNode;
declare function RefreshIcon(): ReactNode;
declare function refresh(): void;
declare function loadMore(): void;
declare function stop(): void;
declare const stopping: boolean;
declare const whyNot: string | undefined;
declare const task: string;
declare const request: string;
declare const endpoint: string;
declare const path: string;
declare const before: string;
declare const after: string;
declare const texts: Record<'prompt' | 'result' | 'error', string>;

// == system-line
declare function CompactIcon(): ReactNode;
declare function EraserIcon(): ReactNode;
declare const summary: string;
declare const reason: string;

// == table
interface Session { id: string; name: string; state: string; cost: number }
declare function inOrder(sessions: Session[], sort: import('@dizyx/nockerl-react').NockerlTableSort): Session[];

// == tabs
declare function SectionBody(props: { section: string }): ReactNode;
declare function OverviewIcon(): ReactNode;
declare function ActivityIcon(): ReactNode;
declare function FilesIcon(): ReactNode;
declare function SettingsIcon(): ReactNode;
declare const files: { path: string; name: string; unsaved: boolean }[];
declare const openFile: string;
declare function setOpenFile(path: string): void;
declare function closeFile(path: string): void;

// == task-list
declare const kept: string[];
declare function keep(ids: string[]): void;
declare function showMenu(id: string, x: number, y: number): void;

// == task-projects
declare function go(address: string): void;
declare function showMenu(task: string, project: string, x: number, y: number): void;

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

// == tooltip
declare function copyLink(): void;
declare function favorite(): void;

// == tree
declare function useContentOf(path: string | undefined): import('@dizyx/nockerl-react').NockerlFileContent | undefined;

// == widget-grid
declare const onlyErrors: boolean;
declare function save(widgets: import('@dizyx/nockerl-react').NockerlWidgetGridItem[]): Promise<void>;
declare function dataOf(id: string): import('@dizyx/nockerl-react').NockerlWidgetProps;
declare function moreOf(id: string): import('@dizyx/nockerl-react').NockerlWidgetLargeBody[] | undefined;
declare function saveLarge(ids: string[]): Promise<void>;
declare function openCatalog(): void;

// == widgets
declare const changes: { id: string; sign: string; name: string }[];
declare const signs: Record<string, ReactNode>;
declare const days: import('@dizyx/nockerl-react').NockerlPeak[];
interface Answer { title: string; value?: string; says?: string; state?: import('@dizyx/nockerl-react').NockerlWidgetState; body: import('@dizyx/nockerl-react').NockerlWidgetBody }
declare function useWidget(id: string): { answer?: Answer; isLoading: boolean; hasFailed: boolean; ask: () => void; at?: string };
declare function navigate(to: string): void;
declare function emptyCache(id: string): Promise<void>;
declare function CpuIcon(): ReactNode;
declare function TrafficIcon(): ReactNode;

// == window
declare module 'lucide-react';
declare function save(task: { name: string; text: string }): Promise<void>;
interface Props { open: boolean; task: { name: string; text: string }; onClose: () => void; onEdit: () => void }
