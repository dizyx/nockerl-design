// Stand-ins for the names that the Swift examples in the docs make up, one section for each page.
// `bun run check:examples swift` compiles every example with them, and says when one is missing or
// no longer needed. `@State` ends up inside the view, and everything else outside of it.

// == accordion
func deleteDrafts() {}

// == app-shell
func AppSidebar() -> some View { Text("AppSidebar") }
func PageContent() -> some View { Text("PageContent") }

// == badge
let unread = 3

// == banner
func retry() {}
@State var showsBanner = true

// == button
func createSession() {}
func openFiles() {}
func archiveAll() {}
func dismiss() {}
func confirmDelete() {}

// == card
func openSession() {}
enum Plan { case team, solo }
@State var plan = Plan.team

// == chart
struct Cost: Identifiable { let id = 0; let date = Date(); let amount = 1.0 }
let costs = [Cost()]

// == checkbox
@State var accepted = false
let parentState = NockerlCheckedState.mixed
func setAll(_ on: Bool) {}
struct Option { let isSelected = true }
let option = Option()

// == chip
enum Filter { case sessions, agents }
@State var active = Filter.sessions
func removeTag() {}
func openTag() {}

// == code-block
let source = "let a = 1"
let longLine = "x"

// == combobox
struct Project: Identifiable { let id = 0; let name = "x" }
let projects = [Project()]

// == dialog
@State var confirmsClear = false
@State var asksForName = false
@State var name = ""
func deleteAll() {}
func rename(to name: String) {}

// == empty-state
func reload() {}

// == fab
func SessionFeed() -> some View { Text("SessionFeed") }
func createSession() {}

// == faceted-background
func DashboardContent() -> some View { Text("DashboardContent") }

// == field-validation
@State var email = ""
let emailError: String? = nil

// == floating-pills
let levels: [CGFloat] = [0.1]

// == form-layout
@State var name = ""
@State var email = ""
@State var digest = false
let canSave = true
func cancel() {}
func save() {}

// == icon-button
func openMenu() {}
func deleteItem() {}
func send() {}
func createSession() {}

// == installation
func save() {}

// == kbd
func openPalette() {}

// == list
struct Record: Identifiable { let id = 1; let title = "x" }
let records = [Record()]

// == list-item
struct Record { let title = "x" }
let record = Record()
func open(_ r: Record) {}
func delete(_ r: Record) {}

// == markdown-content
let source = "**x**"

// == multi-select
let labels = ["bug", "docs"]

// == panel
func SessionSettings() -> some View { Text("SessionSettings") }

// == progress-bar
let fraction = 0.4

// == radio-group
enum Engine { case cloud, local }
@State var engine = Engine.cloud

// == recording-hud
let levels: [CGFloat] = [0.1]
func cancelRecording() {}

// == search-field
let isSearching = false
func runSearch(_ q: String) {}

// == segmented-control
enum TaskView: CaseIterable { case list, grid; var label: String { "x" } }

// == sidebar
struct Destination: Identifiable, Equatable { let id = 0; let title = "x"; let symbol = "house" }
let destinations = [Destination()]
@State var current = Destination()

// == slider
@State var temperature = 1.0
@State var quality = 1.0

// == stepper
@State var step = 0

// == switch
@State var launchAtLogin = false
@State var notify = false

// == tabs
func SectionBody(_ v: String) -> some View { Text(v) }

// == text-area
@State var prompt = ""
let limit = 10

// == text-field
@State var server = ""
@State var key = ""

// == toast
func PageContent() -> some View { Text("PageContent") }
@State var showsToast = true
func resend() {}

// == tooltip
func copyLink() {}

// == transcript-panel
let askedAt: Int64 = 1
let startedAt: Int64 = 2
let failedAt: Int64 = 3
func retry() {}

// == wizard
func ModelPicker() -> some View { Text("ModelPicker") }
func Summary() -> some View { Text("Summary") }
@State var name = ""
func createSession() {}
