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
fun refresh() {}
fun reset() {}
fun save() {}
@Composable fun SessionSettings(modifier: Modifier = Modifier) {}

// == changes
@Composable fun contentOf(path: String): com.dizyx.nockerl.design.components.NockerlFileContent? = null
@Composable fun changeOf(path: String): com.dizyx.nockerl.design.components.NockerlFileChange? = null

// == message
val reply = ""
val textSoFar = ""
val replyRuns = false
fun copy(text: String) {}
fun openMenu() {}
fun retry() {}
fun discard() {}
data class Sent(val id: String, val text: String, val waits: com.dizyx.nockerl.design.components.NockerlWaits?, val reason: String?, val until: String?)
val sent = Sent("", "", null, null, null)
fun takeBack(id: String) {}
fun readAt(id: String, way: com.dizyx.nockerl.design.components.NockerlWaits) {}
data class Note(val text: androidx.compose.ui.text.AnnotatedString, val sender: String)
val note = Note(androidx.compose.ui.text.AnnotatedString(""), "")
fun openChat(id: String) {}
@Composable fun BookIcon() {}

// == chat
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
    fun attach(uris: List<Uri>) {}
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
val messages = listOf<String>()
@Composable fun Message(text: String) {}
val shieldOffIcon = Icons.Filled.Lock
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
val labels = listOf("bug")

// == context-gauge
val used = 82_000
val total = 200_000

// == date-picker
var dueDate by mutableStateOf<Long?>(null)
var from by mutableStateOf<Long?>(null)
var to by mutableStateOf<Long?>(null)
val today = 0L
var hour by mutableStateOf(1)
var minute by mutableStateOf(1)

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
val savedGroundId: String? = null
fun saveGroundId(id: String) {}

// == file-viewer
class Word(val text: String, val isCode: Boolean)
fun isInTheProject(path: String): Boolean = path.isNotEmpty()
@Composable fun contentOf(path: String): com.dizyx.nockerl.design.components.NockerlFileContent? = null
val before = ""
val after = ""
val row: com.dizyx.nockerl.design.components.NockerlPlace? = null
val close: () -> Unit = {}

// == filter-pill
val webIcon = Icons.Filled.Search
val machinesIcon = Icons.Filled.Settings
class Shown(val name: String)
fun widgetsFor(value: com.dizyx.nockerl.design.components.NockerlFilterValue): List<Shown> = listOf()
@Composable fun Widget(it: Shown) {}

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
var bold by mutableStateOf(false)

// == inbox
object viewModel {
    fun markAsRead(id: String) {}
    fun archive(id: String) {}
}
fun openChat(id: String) {}
fun openReport(id: String) {}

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

// == link
val recipe = "x"
fun goBack() {}

// == list-item
data class Task(val id: String, val title: String, val icon: ImageVector, val color: Color, val statusName: String)
val task = Task("", "", Icons.Filled.Edit, Color.Red, "")
fun open(task: Task) {}
var backup by mutableStateOf("DeepInfra")
var vibrate by mutableStateOf(true)
fun openTokens() {}
data class Group(val title: String, val tasks: List<Task>)
val groups = listOf<Group>()

// == menu
object viewModel {
    fun run(what: String) {}
    fun run(what: String, m: Message) {}
}
data class Message(val text: String)
val message = Message("")
fun open(m: Message) {}

// == nav-line
val pond = NockerlNavStop("pond", "Pond")
val inboxIcon = Icons.Filled.Email
val folderIcon = Icons.Filled.Menu
@Composable fun Page(id: String) {}
fun editGroup(name: String) {}

// == page-head
data class Pump(val name: String, val litres: Int)
val pumps = listOf<Pump>()
val pumpIcon = Icons.Filled.Menu
fun open(name: String) {}
@Composable fun Page(id: String) {}
data class Task(val title: String)
val tasks = listOf<Task>()
@Composable fun TaskList(tasks: List<Task>) {}

// == pagination
val tasks = listOf<Task>()
data class Task(val title: String)
val total = 5
fun loadMore() {}

// == photos
data class Picture(val id: String, val words: String, val width: Int, val height: Int, val isLoading: Boolean, val hasFailed: Boolean, val painter: Painter)
fun loadAgain(id: String) {}

// == progress-bar
val done = 1
val total = 2

// == project-page
val tasksIcon = Icons.Filled.Check
val filesIcon = Icons.Filled.Check
val aboutIcon = Icons.Filled.Check
fun createSession() {}
@Composable fun Chat(session: String, messages: LazyListState, around: PaddingValues) {}
@Composable fun Tasks(end: Dp, onOpen: (String) -> Unit = {}) {}
@Composable fun TaskPage(id: String, end: Dp) {}
@Composable fun Files(end: Dp) {}
@Composable fun About(end: Dp) {}

// == prose
val guide = "https://example.com"
val screenPainter: Painter = ColorPainter(Color.Gray)

// == number-tiles
var values by mutableStateOf(mapOf<String, Double>())

// == opening-fields
class SomeModel(val name: String)
var model by mutableStateOf(SomeModel("a"))
var open by mutableStateOf<String?>(null)
val starIcon = Icons.Filled.Check
val slidersIcon = Icons.Filled.Check
@Composable fun Models(chosen: SomeModel, onChoose: (SomeModel) -> Unit) {}
@Composable fun Sampling() {}

// == radio-group
data class Engine(val label: String, val description: String? = null)
val engines = listOf(Engine("a"))
var selected by mutableStateOf<Engine?>(null)
data class Account(val name: String, val left: Int, val until: String, val problem: String? = null)
val accounts = listOf(Account("a", 1, "a"))
var account by mutableStateOf<Account?>(null)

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
enum class Harness(val display: String) { CLOUD("Cloud agent"), NOCKERL("Nockerl AI") }
var harness by mutableStateOf(Harness.CLOUD)

// == select
data class Provider(val name: String)
val providers = listOf(Provider("a"))

data class Model(val name: String, val about: String, val icon: ImageVector?, val isProject: Boolean)
data class ProjectModels(val model: String)
val project = ProjectModels("a")
val models = listOf(Model("a", "b", null, true))
var model: Model? = null
val isLoading = false
val error: String? = null
fun load() {}

// == session-panel
fun renameSession(id: String, name: String) {}
fun startSession(name: String, harness: String, account: String) {}

// == sessions
@Composable fun Chat(session: String) {}
val tasksIcon = Icons.Filled.Check
val filesIcon = Icons.Filled.Check
val cloudIcon = Icons.Filled.Check
val leafLogo = Icons.Filled.Check
val flakeLogo = Icons.Filled.Check
fun createSession() {}
fun showActions(session: String) {}
fun toTheEnd() {}

val isAtTheEnd = false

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
var name by mutableStateOf("")
@Composable fun ModelPicker() {}
@Composable fun Summary() {}
fun createSession() {}

// == subagents
val isStopping = false
val whyNot: String? = null
val task = ""
val path = ""
val before = ""
val after = ""
val request = ""
val endpoint = ""
val texts = emptyMap<com.dizyx.nockerl.design.components.NockerlSubagentText, String>()
fun copy(text: String) {}
fun stop() {}
fun refresh() {}
fun loadMore() {}

// == switch
var pushEnabled by mutableStateOf(false)
var haptics by mutableStateOf(false)

// == system-line
val summary = ""
val reason = ""
fun copy(text: String) {}

// == table
data class Session(val id: String, val name: String, val tokens: String)
val sessions = listOf<Session>()
fun open(s: Session) {}

// == tabs
@Composable fun SectionBody(name: String) {}

// == task-list
object viewModel {
    val unfolded = listOf<String>()
    fun keepUnfolded(ids: List<String>) {}
    fun showMenu(id: String) {}
}

// == task-projects
fun openTask(project: String, task: String) {}
fun openTasks(project: String) {}
fun showMenu(project: String, task: String) {}

// == text-area
var prompt by mutableStateOf("")
var task by mutableStateOf("")
val fieldRecording: com.dizyx.nockerl.design.components.NockerlFieldRecording? = null
fun startRecording() {}

// == text-field
var email by mutableStateOf("")
val emailError: String? = null
val isLoading = false
var code by mutableStateOf("")
val codeError: String? = null

// == thinking
val thoughts = ""
val words = 0
val answer = ""
fun copy(text: String) {}

// == toast
var showsToast by mutableStateOf(true)
fun resend() {}

// == tool-card
val command = ""
val script = ""
val output = ""

// == tooltip
fun copyLink() {}

// == top-bar
fun search() {}

// == transcript-panel
class Said(val id: String, val sentAt: Long, val from: com.dizyx.nockerl.design.components.NockerlMessageFrom, val text: String)
val messages = listOf<Said>()
fun nameOfTheDay(firstMoment: Long) = "Saturday"

// == tree
@Composable fun contentOf(path: String): com.dizyx.nockerl.design.components.NockerlFileContent? = null

// == widget-grid
class DataOfWidget(val title: String, val value: String?, val body: com.dizyx.nockerl.design.components.NockerlWidgetBody?)
@Composable fun rememberDataOf(id: String) = DataOfWidget(id, null, null)

// == window
class TaskToShow(val name: String, val text: String)
val task = TaskToShow("", "")
val onClose = {}
val onEdit = {}

// == widgets
val cpu = Icons.Filled.Menu
val traffic = Icons.Filled.Menu
val signs = mapOf("rocket" to Icons.Filled.Menu)
val days = listOf(com.dizyx.nockerl.design.components.NockerlPeak("d1", "Dec 20", 31f))
suspend fun emptyCache(id: String) {}
@Composable fun Photo(address: String) {}
class Answer(val title: String, val value: String?, val says: String?, val body: String)
class AskedWidget(val answer: Answer?, val isLoading: Boolean, val hasFailed: Boolean, val at: String?) { fun ask() {} }
@Composable fun rememberWidget(id: String) = AskedWidget(null, true, false, null)
