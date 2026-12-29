// Stand-ins for the names that the Kotlin examples in the docs make up, one section for each page.
// `bun run check:examples kotlin` compiles every example with them, and says when one is missing or
// no longer needed. No imports are needed here: the script adds all of Compose.

// == README
fun setContent(content: @Composable () -> Unit) {}
fun save() {}

// == accordion
fun deleteDrafts() {}

// == app-shell
data class Destination(val label: String)
val destinations = listOf(Destination("a"))
var current by mutableStateOf(destinations[0])
@Composable fun SessionList() {}

// == approval-content
fun deny() {}
fun approve() {}
fun submit() {}
fun cancel() {}
val choice: String? = null
@Composable fun CommandPreview(c: String) {}
@Composable fun ReleaseChoices() {}

// == avatar
object R { object drawable { const val avatar_ada = 0 } }

// == badge
val unreadCount = 1
val hasUnseen = true

// == banner
object viewModel {
    fun retry() {}
    fun dismissBanner() {}
}

// == bottom-sheet
val onDismiss: () -> Unit = {}
fun delete() {}
fun share() {}

// == breadcrumbs
val fileName = "x"
fun goBack() {}

// == button
object viewModel {
    fun createSession() {}
}
fun openFiles() {}
fun archiveAll() {}
fun dismiss() {}
fun confirmDelete() {}

// == card
fun openProject() {}

// == message
val reply = ""
val textSoFar = ""
val replyRuns = false
fun copy(text: String) {}
fun openMenu() {}
fun retry() {}
fun discard() {}
data class Sent(val id: String, val text: String, val waits: com.dizyx.nockerl.design.components.NockerlWaits?)
val sent = Sent("", "", null)
fun readAt(id: String, way: com.dizyx.nockerl.design.components.NockerlWaits) {}

// == conversation
@Composable fun Markdown(text: String, style: com.dizyx.nockerl.design.components.NockerlProseStyle) {}

// == chat-input
var draft by mutableStateOf("")
var picksAttachment by mutableStateOf(false)
object viewModel {
    val text = TextFieldState()
    fun sendText() {}
    fun send(s: String) {}
    fun startRecording() {}
    fun removeAttachment(i: Int) {}
    fun stop(job: Job) {}
    fun showInChat(job: Job) {}
    fun stopReply() {}
    fun allow(asked: Asked) {}
    fun alwaysAllow(asked: Asked) {}
    fun deny(asked: Asked) {}
    fun forget() {}
}
data class Asked(val id: String, val command: String)
val asked: Asked? = null
val pendingPainters = listOf<Painter>()
data class Job(val id: String, val what: String, val duration: String, val isStopping: Boolean)
val jobs = listOf<Job>()
val isWorking = true
val isStopping = false

// == checkbox
var accepted by mutableStateOf(false)
val parentState = ToggleableState.Indeterminate
fun setAll(on: Boolean) {}
object option { val selected = true }

// == chip
var active by mutableStateOf("")
fun openTag() {}
fun removeTag() {}
fun toggleOnline() {}

// == cluster-grid
data class Node(val name: String, val gpuTrend: List<Float>)
val nodes = listOf<Node>()

// == code-block
val file = ""
val output = ""
val command = ""
val input = ""
val problem = ""

// == combobox
data class Provider(val name: String)
val providers = listOf(Provider("a"))

// == context-gauge
val used = 82_000
val total = 200_000

// == date-picker
var dueDate by mutableStateOf<Long?>(null)
var from by mutableStateOf<Long?>(null)
var to by mutableStateOf<Long?>(null)
val today = 0L

// == dialog
var confirmDelete by mutableStateOf(true)
data class Session(val name: String)
val session = Session("x")
fun delete(s: Session) {}

// == diff
val before = ""
val after = ""
val path = ""
val oldText = ""
val newText = ""

// == drawer
data class Destination(val label: String)
val destinations = listOf(Destination("a"))
var current by mutableStateOf(destinations[0])
var menuOpen by mutableStateOf(false)
var detailsOpen by mutableStateOf(false)
val session = 1
@Composable fun Chat(modifier: Modifier = Modifier) {}
@Composable fun SessionDetails(s: Int) {}

// == empty-state
fun reload() {}

// == fab
fun createSession() {}
fun createTask() {}
var expanded by mutableStateOf(false)

// == faceted-background
@Composable fun ChatFeed() {}

// == field-validation
var email by mutableStateOf("")
val emailError: String? = null

// == file-upload
fun attach(uris: List<Uri>) {}

// == floating-pills
@Composable fun Chat(session: String) {}
val tasksIcon = Icons.Filled.Check
val filesIcon = Icons.Filled.Check
val cloudIcon = Icons.Filled.Check
fun createSession() {}
fun showActions(session: String) {}

// == form-layout
var name by mutableStateOf("")
var email by mutableStateOf("")
var digest by mutableStateOf(false)
val canSave = true
fun chooseTimeZone() {}
fun cancel() {}
fun save() {}

// == icon-button
fun openMenu() {}
fun createSession() {}
fun send() {}
fun stop() {}
fun copyMessage() {}

// == installation
fun setContent(content: @Composable () -> Unit) {}
fun save() {}

// == job-row
fun openNotification() {}

// == key-value
data class Session(val id: String, val ended: String?)
val session = Session("", null)
val path = ""
val newText = ""
val replacesAll = false

// == list-item
data class Task(val id: String, val title: String, val icon: ImageVector, val color: Color, val statusName: String)
val task = Task("", "", Icons.Filled.Edit, Color.Red, "")
fun open(task: Task) {}
fun openThemePicker() {}

// == list
data class Task(val id: String, val title: String, val icon: ImageVector, val color: Color, val statusName: String)
data class Group(val title: String, val tasks: List<Task>)
val groups = listOf<Group>()
fun open(task: Task) {}

// == long-press-pop
data class Message(val text: String)
val message = Message("")
fun open(m: Message) {}
fun copy(m: Message) {}
fun delete(m: Message) {}

// == menu
val wrapLines = true
fun onRename() {}
fun onEdit() {}
fun onFork() {}
fun onToggleWrap() {}
fun onDelete() {}

// == multi-select
val labels = listOf("bug")

// == nav-line
val pond = NockerlNavStop("pond", "Pond")
val inboxIcon = Icons.Filled.Email
val folderIcon = Icons.Filled.Menu
fun newSession() = "new"
@Composable fun Page(id: String) {}

// == otp-input
var code by mutableStateOf("")
val codeError: String? = null

// == pagination
val tasks = listOf<Task>()
data class Task(val title: String)
val total = 5
fun loadMore() {}

// == panel
@Composable fun SessionSettings(modifier: Modifier = Modifier) {}

// == photos
data class Picture(val id: String, val words: String, val width: Int, val height: Int, val isLoading: Boolean, val painter: Painter)

// == progress-bar
val done = 1
val total = 2

// == prose
val guide = "https://example.com"

// == radio-group
data class Engine(val label: String, val description: String? = null)
val engines = listOf(Engine("a"))
var selected by mutableStateOf<Engine?>(null)

// == recording-hud
val levels = listOf(0.1f)
fun cancelRecording() {}
var draft by mutableStateOf("")
fun send() {}
object recorder {
    val isOn = true
    val time = "0:07"
    val levels = listOf(0.1f)
    fun start() {}
    fun finish() {}
    fun cancel() {}
}

// == search-field
val isSearching = false
fun runSearch() {}

// == segmented-control
enum class TaskView(val display: String) { LIST("List"), GRID("Grid") }

// == select
data class Provider(val name: String)
val providers = listOf(Provider("a"))

// == sidebar
data class Destination(val label: String)
val destinations = listOf(Destination("a"))
var current by mutableStateOf(destinations[0])
var drawerOpen by mutableStateOf(false)

// == slider
var temperature by mutableFloatStateOf(1f)
var quality by mutableFloatStateOf(3f)
var low by mutableFloatStateOf(20f)
var high by mutableFloatStateOf(70f)
fun save(value: Float) {}

// == stepper
var step by mutableStateOf(0)

// == subagents
val isStopping = false
val task = ""
val request = ""
val endpoint = ""
fun stop() {}
fun refresh() {}
fun loadMore() {}

// == switch
var pushEnabled by mutableStateOf(false)
var haptics by mutableStateOf(false)

// == system-line
val summary = ""

// == table
data class Session(val id: String, val name: String, val tokens: String)
val sessions = listOf<Session>()
fun open(s: Session) {}

// == tabs
@Composable fun SectionBody(name: String) {}

// == text-area
var prompt by mutableStateOf("")
val limit = 10

// == text-field
var email by mutableStateOf("")
val emailError: String? = null
val isLoading = false

// == thinking
val thoughts = ""
val words = 0
val answer = ""

// == time-picker
var hour by mutableStateOf(1)
var minute by mutableStateOf(1)

// == toast
var showsToast by mutableStateOf(true)
fun resend() {}

// == tool-card
val command = ""
val script = ""
val output = ""

// == toolbar
var bold by mutableStateOf(false)
fun openMenu() {}

// == timeline
data class Event(val id: String, val title: String, val state: com.dizyx.nockerl.design.components.NockerlJobState, val time: String)
val events = listOf<Event>()

// == tooltip
fun copyLink() {}

// == top-bar
fun search() {}

// == transcript-panel
class Said(val id: String, val sentAt: Long, val from: com.dizyx.nockerl.design.components.NockerlMessageFrom, val text: String)
val messages = listOf<Said>()
fun nameOfTheDay(firstMoment: Long) = "Saturday"

// == wizard
var name by mutableStateOf("")
@Composable fun ModelPicker() {}
@Composable fun Summary() {}
fun createSession() {}
