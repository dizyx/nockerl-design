package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlApprovalActions
import com.dizyx.nockerl.design.components.NockerlApprovalAnswer
import com.dizyx.nockerl.design.components.NockerlAvatar
import com.dizyx.nockerl.design.components.NockerlAvatarSize
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBanner
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlCard
import com.dizyx.nockerl.design.components.NockerlChangedFile
import com.dizyx.nockerl.design.components.NockerlChanges
import com.dizyx.nockerl.design.components.NockerlChatAside
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.PAGE
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCutCard
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.components.NockerlGroundChoice
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlInbox
import com.dizyx.nockerl.design.components.NockerlJumpToLatest
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.ALIGNED
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.STACKED
import com.dizyx.nockerl.design.components.NockerlKeyValueSize.COMPACT
import com.dizyx.nockerl.design.components.NockerlListItem
import com.dizyx.nockerl.design.components.NockerlMenu
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageSender
import com.dizyx.nockerl.design.components.NockerlMessageStatus.FAILED
import com.dizyx.nockerl.design.components.NockerlMessageStatus.WORKING
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlNavStop
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlNumberTiles
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPane
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlPhotos
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlProjectPage
import com.dizyx.nockerl.design.components.NockerlProseHeading
import com.dizyx.nockerl.design.components.NockerlProsePicture
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseQuote
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseTask
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlQuestion
import com.dizyx.nockerl.design.components.NockerlRadioGroup
import com.dizyx.nockerl.design.components.NockerlRadioOrientation
import com.dizyx.nockerl.design.components.NockerlRadioVariant
import com.dizyx.nockerl.design.components.NockerlRecordingHud
import com.dizyx.nockerl.design.components.NockerlRecordingHudPhase.ERROR
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSelectChosen
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSlider
import com.dizyx.nockerl.design.components.NockerlSpinner
import com.dizyx.nockerl.design.components.NockerlStep
import com.dizyx.nockerl.design.components.NockerlStepper
import com.dizyx.nockerl.design.components.NockerlStepperOrientation.VERTICAL
import com.dizyx.nockerl.design.components.NockerlSubagentCall
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.SAID
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlSwitch
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.components.NockerlTaskList
import com.dizyx.nockerl.design.components.NockerlTaskProjects
import com.dizyx.nockerl.design.components.NockerlTaskRange
import com.dizyx.nockerl.design.components.NockerlTaskRow
import com.dizyx.nockerl.design.components.NockerlTaskSign
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.NockerlToolStatus.RUNNING
import com.dizyx.nockerl.design.components.NockerlToolStatus.STOPPED
import com.dizyx.nockerl.design.components.NockerlTree
import com.dizyx.nockerl.design.components.NockerlWaits.NEXT_STEP
import com.dizyx.nockerl.design.components.nockerlPanelRow
import com.dizyx.nockerl.design.tokens.NockerlGround
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * A thin line beside a list of steps is as high as the list. For that, Compose asks everything in the
 * list how high it would like to be, before it exists. Some layouts cannot say it, and the app crashes.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class AskedBeforehandTest {
    @Before
    fun host() = declareHostActivity()

    private val parts =
        mapOf<String, @Composable () -> Unit>(
            "code" to { NockerlCodeBlock(code = SCRIPT, filename = "Input") },
            "code with broken lines" to { NockerlCodeBlock(code = SCRIPT, filename = "Command", wrap = true) },
            "without a bar" to { NockerlCodeBlock(code = SCRIPT, wrap = true) },
            "with numbers" to { NockerlCodeBlock(code = SCRIPT, showLineNumbers = true, firstLine = 98, wrap = true) },
            "in a card" to { NockerlCodeBlock(code = SCRIPT, filename = "Command", size = SLIM, wrap = true) },
            "in a card without a name" to { NockerlCodeBlock(code = SCRIPT, size = SLIM, wrap = true) },
            "cut off" to { NockerlCodeBlock(code = SCRIPT, maxLines = 2, wrap = true) },
            "cut off in a card" to { NockerlCodeBlock(code = SCRIPT, size = SLIM, maxLines = 2, wrap = true) },
            "opened" to { NockerlCodeBlock(code = SCRIPT, maxLines = 2, expanded = true, wrap = true) },
            "one short line" to { NockerlCodeBlock(code = "bun test", wrap = true) },
            "a message" to { NockerlMessage(from = AGENT) { NockerlCodeBlock(code = SCRIPT, wrap = true) } },
            "a message with its line" to {
                NockerlMessage(AGENT, status = FAILED, meta = listOf("12:41"), onCopy = {}, actions = listOf(AGAIN)) {
                    Text("It is enough.")
                }
            },
            "a reply before its first word" to { NockerlMessage(AGENT, status = WORKING) {} },
            "a message that waits" to {
                NockerlMessage(USER, waits = NEXT_STEP, onWaitsChange = {}, statusText = REASON) { Text("Wait") }
            },
            "a message from somewhere else" to { FromPm { Text("Yes.") } },
            "a long one from there" to { FromPm { NockerlProseText(AnnotatedString(LINES)) } },
            "one with a heading, a list and code" to {
                FromPm {
                    NockerlProseHeading(AnnotatedString("Left to do"), level = 2)
                    NockerlProsePoint("1.") { Text(REASON) }
                    NockerlCodeBlock(code = SCRIPT, filename = "Command", wrap = true)
                }
            },
            "one with a table" to { FromPm { NockerlProseTable(listOf("File"), List(6) { listOf("$it.ts") }) } },
            "a line from the system" to { NockerlSystemLine("Context compacted") },
            "one with more to say" to
                { NockerlSystemLine("Check-in", line = REASON, time = "3:30 PM", fullText = SCRIPT) },
            "an open one" to { NockerlSystemLine("Check-in", line = REASON, defaultExpanded = true) { Text(SCRIPT) } },
            "an open one with a long text" to {
                NockerlSystemLine("Check-in", fullText = LINES, defaultExpanded = true)
            },
            "one about a job" to { NockerlSystemLine("Job runs", status = RUNNING) },
            "an open one that can be copied" to
                {
                    NockerlSystemLine(
                        "Check-in",
                        line = REASON,
                        fullText = SCRIPT,
                        defaultExpanded = true,
                        onCopy = {},
                    )
                },
            "a long text that can be copied" to
                { NockerlSystemLine("Check-in", fullText = LINES, defaultExpanded = true, onCopy = {}) },
            "something of the app that can be copied" to
                { NockerlSystemLine("Check-in", defaultExpanded = true, onCopy = {}) { Text(SCRIPT) } },
            "the sessions of a project" to { Bar(GreenhouseSessions) },
            "the sessions of a project with harness logos" to { Bar(harnessSessions()) },
            "the sessions of a project with a panel" to {
                NockerlSessionChipsBar(
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    title = "Greenhouse",
                    onAdd = {},
                    tools = GreenhouseTools,
                    panelAbout = "new",
                    onPanelClose = {},
                    panel = { SampleNewPanel() },
                )
            },
            "a session panel" to { SampleNewPanel() },
            "an existing session panel" to { SampleExistingPanel(confirm = false) },
            "a fork session panel with marked rows" to {
                NockerlSessionChipsBar(
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    title = "Greenhouse",
                    onAdd = {},
                    panelAbout = "main",
                    onPanelClose = {},
                    panel = {
                        NockerlSessionPanel(
                            title = "Fork",
                            onStart = {},
                            page = "fork",
                            foot = { Text("Another one") },
                        ) {
                            NockerlTextArea(
                                value = SCRIPT,
                                onValueChange = {},
                                label = "First",
                                showLabel = false,
                                minLines = 1,
                                restLines = 2,
                                onMic = {},
                                modifier = Modifier.nockerlPanelRow("one"),
                            )
                        }
                    },
                )
            },
            "a text" to { NockerlProseText(AnnotatedString(SCRIPT)) },
            "a text with the names of files" to { NamesOfFiles { _, _ -> } },
            "a heading" to { NockerlProseHeading(AnnotatedString(SCRIPT), level = 2) },
            "a point" to { NockerlProsePoint("1.") { Text("Run this:") } },
            "a task" to { NockerlProseTask(done = true) { Text("Tests") } },
            "a quote" to { NockerlProseQuote { Text("It is enough.") } },
            "a picture" to { NockerlProsePicture(SamplePhonePainter, "The garden screen") },
            "a picture before it arrives" to { NockerlProsePicture(UnknownPainter, "Still loading") },
            "a picture in a message of the user" to {
                NockerlMessage(from = USER) {
                    Text("Look:")
                    NockerlProsePicture(SamplePhonePainter, "The garden screen")
                }
            },
            "a table" to { NockerlProseTable(listOf("File", "Lines"), listOf(listOf("backoff.ts", "12"))) },
            "an inbox" to { NockerlInbox(HutInbox.messages, onArchive = {}, onSearch = {}) },
            "an inbox with a row for several messages" to
                { NockerlInbox(listOf(HutInbox.failed), onRead = {}, firstOpen = "reports") },
            "an inbox that found nothing" to { NockerlInbox(emptyList(), search = "snow", onSearch = {}) },
            "the tasks of a project" to { NockerlTaskList("Tasks", HutTasks.all, more = HutTasks.more, onOpen = {}) },
            "a task with a long name" to { NockerlTaskRow(HutTasks.all[2].copy(waits = true, note = REASON)) },
            "the line of a project" to { NockerlTaskRange(HutTasks.all) },
            "the sign of a task" to { NockerlTaskSign(NockerlTaskState.DONE) },
            "the tasks of all projects" to { NockerlTaskProjects("Tasks", GardenTasks.all, onOpen = { _, _ -> }) },
            "a table with much to say" to {
                val rows = listOf(listOf("backoff.ts", REASON), listOf(REASON, "12"))
                NockerlProseTable(listOf("File", "What it does"), rows)
            },
            "a table that scrolls" to { NockerlProseTable(List(9) { "Column" }, listOf(List(9) { REASON })) },
            "a plain table" to { Settings() },
            "a tool" to { NockerlToolCard("Bash", TerminalIcon, line = SCRIPT, status = RUNNING, time = "6s") },
            "a tool without a status" to { NockerlToolCard("Bash", TerminalIcon, line = "bun test") },
            "a tool with a short name" to { NockerlToolCard("Bash", TerminalIcon, status = DONE) },
            "a tool with labels" to {
                NockerlToolCard("Wake-up", ClockIcon, labels = List(3) { "on this server" }, status = DONE)
            },
            "a tool with a second line" to {
                NockerlToolCard("Fetch", GlobeIcon, secondLine = NockerlToolSecondLine(SCRIPT), status = DONE)
            },
            "a tool whose status goes below" to {
                NockerlToolCard("Bash", TerminalIcon, line = "bun test", status = STOPPED, statusText = REASON)
            },
            "an open tool" to {
                NockerlToolCard("Bash", TerminalIcon, line = SCRIPT, expanded = true) { Text("Text") }
            },
            "thinking" to { NockerlThinking(detail = "12 words", text = SCRIPT) },
            "thinking, open" to { NockerlThinking(detail = REASON, text = SCRIPT, defaultExpanded = true) },
            "thinking that can be copied" to { NockerlThinking(text = SCRIPT, defaultExpanded = true, onCopy = {}) },
            "letters that nobody sees" to { NockerlCodeBlock(code = "a\u202Eb ".repeat(20), wrap = true) },
            "facts" to { NockerlKeyValue(FACTS) },
            "facts in a card" to { NockerlKeyValue(FACTS, size = COMPACT) },
            "facts with the labels above" to { NockerlKeyValue(FACTS, size = COMPACT, layout = STACKED) },
            "facts with the labels beside" to { NockerlKeyValue(FACTS, layout = ALIGNED) },
            "a long label above a short value" to { NockerlKeyValue(FACTS.subList(2, 3), layout = STACKED) },
            "a subagent" to { Subagent() },
            "subagents together" to { NockerlSubagentGroup("Spawning 2 subagents", facts = "42s") { Subagent() } },
            "subagents before the first is there" to { NockerlSubagentGroup("Spawning 2 subagents") },
            "a step" to { NockerlSubagentStep(THOUGHT, text = SCRIPT) },
            "what a subagent should do" to { NockerlSubagentStep(TASK, text = SCRIPT) },
            "a tool of a subagent" to { NockerlSubagentTool("grep", SearchIcon, input = SCRIPT, result = "a") },
            "a tool that shows a change" to {
                NockerlSubagentTool("Edit", SearchIcon, inputContent = { NockerlDiff(SCRIPT, CHANGED, size = SLIM) })
            },
            "what a subagent says" to { NockerlSubagentStep(SAID, text = SCRIPT, onCopy = {}) },
            "a model call" to {
                NockerlSubagentCall("coder-small", line = REASON, facts = REASON, defaultExpanded = true) { Text("a") }
            },
            "a model call with a record" to {
                NockerlSubagentCall("coder-small", defaultExpanded = true, record = { Text("a") }) { Settings() }
            },
            "a diff" to { NockerlDiff(SCRIPT, CHANGED, path = "scripts/test.sh", language = "sh", isNew = true) },
            "a diff in a card" to { NockerlDiff(SCRIPT, CHANGED, path = "a.sh", showLineNumbers = false, wrap = true) },
            "a diff with folded lines" to { NockerlDiff(LINES, "$LINES\n$SCRIPT") },
            "a diff with a short line" to { NockerlDiff("a", "b", wrap = true) },
            "a diff that is cut off" to { NockerlDiff("", LINES, size = SLIM, maxLines = 3) },
            "a diff that was not compared" to { NockerlDiff("", "a\n".repeat(5_001), size = SLIM, maxLines = 2) },
            "a diff as a page" to { NockerlDiff(SCRIPT, CHANGED, path = "scripts/test.sh", size = PAGE) },
            "what has changed in a project" to
                { NockerlChanges(ChangesFixtures.SAMPLE, onOpen = { _, _ -> }, open = "pictures/pump.png") },
            "what has changed in many files" to { NockerlChanges(ChangesFixtures.SIXTY, onOpen = { _, _ -> }) },
            "what has changed in no files" to { NockerlChanges(emptyList<NockerlChangedFile>(), onOpen = { _, _ -> }) },
            "the files of a project" to {
                NockerlTree(TreeFixtures.FILES, TreeFixtures.OPEN, {}, "All files", selectedId = "packages/garden.ts")
            },
            "the files of a project with a folder that loads and an empty one" to {
                NockerlTree(TreeFixtures.MORE, TreeFixtures.MORE_OPEN, {}, "All files")
            },
            "a menu around its button" to { NockerlMenu(expanded = false, {}, emptyList(), {}) { Text("More") } },
            "photos" to { NockerlPhotos(Photos.of(Photos.TEN)) },
            "one photo" to { NockerlPhotos(Photos.of(listOf(Photos.WINDOW))) },
            "one photo that has not loaded" to
                { NockerlPhotos(Photos.of(listOf(Photos.WINDOW)) { it.copy(hasFailed = true) }) },
            "answers" to {
                NockerlApprovalActions(
                    "Allow",
                    {},
                    {},
                    others = listOf(NockerlApprovalAnswer("Always allow this one") {}),
                )
            },
            "answers that look the same" to { NockerlApprovalActions("Allow once", {}, {}, neutral = true) },
            "a message box that asks something" to {
                val question = NockerlQuestion("1", "1 question", "Run this?", actions = {}, content = { Text(SCRIPT) })
                NockerlChatInput("A text", {}, {}, {}, question = question, onStop = {})
            },
            "a message box whose notice is open" to {
                val notice = NockerlNotice(SCRIPT, fullText = REASON, expanded = true)
                NockerlChatInput("A text", {}, {}, {}, notice = notice)
            },
            "a message box with a plan" to {
                val steps =
                    listOf(
                        NockerlTodoItem("Measure the bed at the wall", NockerlTodoState.DONE, id = "1"),
                        NockerlTodoItem("Find out how many fit", NockerlTodoState.RUNNING, id = "2"),
                        NockerlTodoItem("Write the order", NockerlTodoState.PENDING, id = "3"),
                    )
                NockerlChatInput("A text", {}, {}, {}, plan = NockerlPlan(steps, expanded = true), onStop = {})
            },
            "a message box with words in its empty field" to
                { NockerlChatInput("", {}, {}, {}, aside = NockerlChatAside("No ZDR", ClockIcon)) },
            "a message box with its text in a state" to
                { NockerlChatInput(remember { TextFieldState("A text") }, {}, {}) },
            "segments" to { NockerlSegmented(listOf("List", "Grid"), "List", onSelect = {}, label = { it }) },
            "segments with signs, and one with many words" to {
                NockerlSegmented(listOf("a", REASON, "b"), "a", {}, { it }, segmentIcon = { ClockIcon })
            },
            "a spinner" to { NockerlSpinner(track = true) },
            "a switch" to { NockerlSwitch(true, {}) },
            "a switch with its words" to
                { NockerlSwitch(true, {}, label = SCRIPT, description = REASON, loading = true) },
            "one of several" to
                { NockerlRadioGroup("Where", listOf(SCRIPT, REASON), SCRIPT, {}, { it }, invalid = true) },
            "one of several cards" to
                {
                    NockerlRadioGroup(
                        label = "Where",
                        options = listOf(SCRIPT, REASON),
                        selected = SCRIPT,
                        onSelect = {},
                        optionLabel = { it },
                        optionDescription = { REASON },
                        variant = NockerlRadioVariant.CARD,
                        orientation = NockerlRadioOrientation.HORIZONTAL,
                    )
                },
            "tiles with a line, a sign and a reason" to
                { SampleTiles(SCRIPT, SampleAccounts + SamplePlaces[2], null, showLabel = true, invalid = true) },
            "a select that loads" to { SampleModelSelect(emptyList(), SampleModels[0], isLoading = true) },
            "a select that could not load" to
                { SampleModelSelect(emptyList(), null, errorText = REASON, onRetry = {}) },
            "a quiet select" to {
                NockerlSelect(
                    label = "Account",
                    options = SampleForkAccounts,
                    selected = SampleForkAccounts[0],
                    onSelect = {},
                    optionLabel = { it.name },
                    optionSecondary = { it.secondary },
                    optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                    quiet = true,
                )
            },
            "a field that is open" to { SampleOpeningFields(SampleFields, "work") },
            "several numbers" to { NockerlNumberTiles("Sampling", SampleNumbers, { _, _ -> }, {}) },
            "a slider" to { NockerlSlider(3f, {}, "Quality", valueRange = 0f..6f, ticks = true) },
            "an error of a recording" to
                { NockerlRecordingHud(phase = ERROR, errorMessage = SCRIPT, animate = false, showCancel = true) },
            "a text area" to
                { NockerlTextArea(SCRIPT, {}, label = "Instructions", helperText = REASON) },
            "a field for a prompt" to
                {
                    NockerlTextArea(
                        value = SCRIPT,
                        onValueChange = {},
                        label = "What should it do?",
                        minLines = 1,
                        onMic = {},
                        accessory = { Text("Studio") },
                        corner = { Text("X") },
                    )
                },
            "a field that records" to
                {
                    NockerlTextArea(
                        value = "",
                        onValueChange = {},
                        label = "What should it do?",
                        minLines = 1,
                        onMic = {},
                        recording = sampleRecording(NockerlFieldRecordingPhase.RECORDING),
                    )
                },
            "a field whose recording failed" to
                {
                    NockerlTextArea(
                        value = SCRIPT,
                        onValueChange = {},
                        label = "What should it do?",
                        minLines = 1,
                        onMic = {},
                        recording = sampleRecording(NockerlFieldRecordingPhase.ERROR, errorMessage = REASON),
                    )
                },
            "a field at rest" to
                {
                    NockerlTextArea(
                        value = LINES,
                        onValueChange = {},
                        label = "What should it do?",
                        minLines = 1,
                        restLines = 2,
                        onMic = {},
                        accessory = { Text("Studio") },
                        corner = { Text("X") },
                    )
                },
            "the way back to the newest message" to { NockerlJumpToLatest({}, count = 3) },
            "a banner" to { NockerlBanner(SCRIPT, title = REASON, actionLabel = "Try again", onAction = {}) },
            "steps below each other" to {
                NockerlStepper(List(2) { NockerlStep(REASON, SCRIPT) }, 1, orientation = VERTICAL)
            },
            "bars" to { NockerlBarList(BARS, over = SCRIPT) },
            "bars that open" to { NockerlBarList(BARS, onOpen = {}) },
            "a line of peaks" to { NockerlPeakChart(PEAKS) },
            "peaks that open" to { NockerlPeakChart(PEAKS, onOpen = {}) },
            "peaks without words" to { NockerlPeakChart(PEAKS, height = 24.dp) },
            "mountains" to { NockerlPeakChart(MONTH) },
            "mountains that open" to { NockerlPeakChart(MONTH, onOpen = {}) },
            "mountains without words" to { NockerlPeakChart(MONTH, height = 24.dp) },
            "the head of a page" to { NockerlPageHead(PumpWords, open = "pumps", actions = { Text("New") }) },
            "a way back" to { NockerlPageHead(PumpWords, open = "pumps", back = "Pumps", onBack = {}) },
            "a head with a search" to { NockerlPageHead(PumpWords, open = "pumps", search = "tap", onSearch = {}) },
            "the frame of an app" to
                { NockerlNavLine(listOf(NockerlNavStop("pond", "Pond")), "pond", {}) { LazyColumn {} } },
            "a pane" to
                { NockerlPane(GreenhouseTools, open = "tasks", onDismiss = {}) { _, end -> Below(end) } },
            "a pane with something open in it" to
                { NockerlPane(GreenhouseTools, open = "tasks", back = REASON) { _, end -> Below(end) } },
            "the page of a project" to {
                NockerlProjectPage(
                    name = "Greenhouse",
                    sessions = GreenhouseSessions,
                    open = "main",
                    onOpen = {},
                    tools = GreenhouseTools,
                    tool = "tasks",
                    toolPage = { _, _ -> LazyColumn {} },
                    below = { Text(REASON) },
                ) { _, _ -> LazyColumn {} }
            },
            "the page of a project with a panel" to {
                NockerlProjectPage(
                    name = "Greenhouse",
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    onAdd = {},
                    tools = GreenhouseTools,
                    panelAbout = "pm",
                    onPanelClose = {},
                    panel = { SampleExistingPanel(confirm = false) },
                ) { _, _ -> LazyColumn {} }
            },
            "the filter of a page" to { FilteredPage(expanded = false) },
            "the open filter of a page" to { FilteredPage(expanded = true) },
            "the choice of a ground" to { NockerlGroundChoice(NockerlGround.PLATES, onChange = {}) },
            "a cut card" to { NockerlCutCard(parts = sampleCutCardParts()) },
            "an open cut card" to { NockerlCutCard(parts = sampleCutCardParts(), defaultOpen = "voice") },
            "a list item" to { NockerlListItem(primary = "Backup", secondary = REASON, chevron = true, onClick = {}) },
            "a card with a head and a foot" to {
                NockerlCard(
                    title = "Session settings",
                    note = REASON,
                    icon = ClockIcon,
                    count = 3,
                    actions = {
                        NockerlIconButton(ClockIcon, "Refresh", onClick = {}, size = 32.dp)
                        NockerlIconButton(SearchIcon, "Search", onClick = {}, size = 32.dp)
                    },
                    foot = {
                        Text("Unsaved changes", Modifier.weight(1f))
                        NockerlButton("Save", onClick = {}, size = NockerlButtonSize.SM)
                    },
                ) { Text(SCRIPT) }
            },
            "a closed expandable card" to {
                NockerlCard(
                    title = "Context window",
                    note = "Closed",
                    expandable = true,
                    defaultExpanded = false,
                    foot = { Text("Foot") },
                ) { Text(SCRIPT) }
            },
            "an open expandable card" to {
                NockerlCard(
                    title = "Context window",
                    note = "Open",
                    expandable = true,
                    defaultExpanded = true,
                    foot = { Text("Foot") },
                ) { Text(SCRIPT) }
            },
        )

    @Test
    fun `every part says beforehand how high it will be`() = asked(parts, 1f, 1.3f, 2f)

    @Test
    fun `it does so when it gets all of the room, too`() = asked(parts, 1f, takesAll = true)

    /** Some parts are never wider than their words can be read. They have to ask for that width, and not for all the room. */
    @Test
    @Config(qualifiers = "w1280dp-h800dp-xxhdpi")
    fun `and on a wide screen`() = asked(parts, 1f, takesAll = true)

    @Test
    fun `it does so again when somebody has opened something in it`() {
        val show = hasContentDescription("Show all: prompt")
        opened(show) { NockerlKeyValue(FACTS, size = COMPACT) }
        opened(hasContentDescription("Show all: PM")) { FromPm { NockerlProseText(AnnotatedString(LINES)) } }
        opened(hasText("Expand", substring = true)) { NockerlDiff(LINES, "$LINES\n$SCRIPT", size = SLIM) }
        opened(hasContentDescription("Task") and CLOSED) { NockerlSubagentStep(TASK, text = SCRIPT, onCopy = {}) }
        opened(hasContentDescription("Says", substring = true) and CLOSED) {
            NockerlSubagentStep(SAID, text = SCRIPT, onCopy = {})
        }
        opened(hasContentDescription("Record: coder-small") and CLOSED) {
            NockerlSubagentCall("coder-small", defaultExpanded = true, record = { Text(SCRIPT) })
        }
        opened(hasContentDescription(REASON, substring = true) and CLOSED) {
            NockerlSubagentGroup("Group") {
                NockerlSubagentCard("Write the tests", result = REASON.repeat(9), onCopy = {})
            }
        }
        val actions = List(4) { NockerlMessageAction("Load some more") {} }
        opened(hasText("Steps") and CLOSED) {
            NockerlSubagentCard("Write the tests", steps = { Text("a") }, stepsActions = actions)
        }
        opened(hasText("Context window") and CLOSED) {
            NockerlCard(
                title = "Context window",
                note = "Closed",
                expandable = true,
                defaultExpanded = false,
                foot = { Text("Foot") },
            ) { Text(SCRIPT) }
        }
    }

    @Composable
    private fun FilteredPage(expanded: Boolean) =
        NockerlFilterPill(
            count = 24,
            says = "widgets",
            value = NockerlFilterValue(kind = "code"),
            onChange = {},
            kinds = FilterKinds,
            groups = FilterGroups,
            projects = FilterProjects,
            expanded = expanded,
        ) { free -> Text(LINES, Modifier.padding(bottom = free)) }

    @Composable
    private fun Settings() =
        NockerlProseTable(listOf("Setting", "Value"), listOf(listOf("reasoning_effort", "low")), plain = true)

    private fun opened(
        button: SemanticsMatcher,
        part: @Composable () -> Unit,
    ) {
        showInChat(density = 2.625f, content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Beside(Modifier.testTag("alone"), takesAll = false, part)
                Beside(Modifier.height(IntrinsicSize.Min).testTag("asked"), takesAll = false, part)
                // What a finger hits can reach a little below the last part. Without some room there, `performScrollTo`
                // never ends.
                Box(Modifier.height(50.dp))
            }
        }) {
            val closed = onNodeWithTag("alone").fetchSemanticsNode().size
            repeat(2) {
                onAllNodes(button)[0].performScrollTo().performClick()
                waitForIdle()
            }
            val (alone, asked) = listOf("alone", "asked").map { onNodeWithTag(it).fetchSemanticsNode().size }
            assertEquals(alone, asked)
            assertTrue("$alone, and $closed before", alone.height > closed.height)
        }
    }

    @Composable
    private fun FromPm(note: @Composable () -> Unit) =
        NockerlMessage(OTHER, sender = NockerlMessageSender("PM", of = "Bookshop")) { note() }

    @Composable
    private fun Subagent() =
        NockerlSubagentCard(
            title = "Find all uses of the storage",
            type = "code-explore",
            model = "coder-small",
            place = "openrouter (not local)",
            id = "b41c7d20",
            status = NockerlSubagentStatus.RUNNING,
            tokens = "8.4k tok",
            prompt = REASON.repeat(3),
            result = REASON.repeat(3),
            resultContent = { Text(REASON) },
            error = REASON,
            trimmed = REASON,
            stepsFact = REASON,
            onStop = {},
            stopError = REASON,
            latest = { NockerlSubagentStep(TOOL, name = "bash", line = SCRIPT) },
            steps = {},
            calls = {},
            onCopy = {},
        )

    @Composable
    private fun Below(end: Dp) = Text(REASON, Modifier.padding(bottom = end))

    private companion object {
        const val SCRIPT =
            "cd packages/compose\n" +
                "./gradlew :app:testDebugUnitTest --tests \"com.nockerl.app.chat.*\" --no-daemon --stacktrace\n" +
                "cat /home/patrick/projects/dashboard/packages/web/src/net/reconnect.ts"
        const val REASON = "Stopped by the server, because it needed more time than it should"
        val CLOSED = hasStateDescription("Collapsed")
        val CHANGED = SCRIPT.replace("--stacktrace", "--info")
        val LINES = (1..30).joinToString("\n")
        val AGAIN = NockerlMessageAction("Try again") {}
        val BARS = listOf("Backlog", REASON, "To do").mapIndexed { i, name -> NockerlBarRow("$i", name, i) }
        val PEAKS = BARS.map { NockerlPeak(it.id, it.label, it.value) }
        val MONTH = List(30) { NockerlPeak("$it", "Dec ${it + 1}", it) }
        val UnknownPainter =
            object : Painter() {
                override val intrinsicSize = Size.Unspecified

                override fun DrawScope.onDraw() = Unit
            }
        val FACTS =
            listOf(
                NockerlKeyValueItem("file_path", "/home/patrick/projects/dashboard/packages/web/src", mono = true),
                NockerlKeyValueItem("new_string", SCRIPT),
                NockerlKeyValueItem("dangerouslyDisableSandbox", true),
                NockerlKeyValueItem("prompt", "Find every place that reads or writes localStorage. ".repeat(9)),
                NockerlKeyValueItem("status") { NockerlBadge("Running", NockerlBadgeTone.SUCCESS) },
                NockerlKeyValueItem("owner") {
                    NockerlAvatar(name = "Ada Lovelace", size = NockerlAvatarSize.XS)
                    Text("Ada Lovelace")
                },
                NockerlKeyValueItem("picture") { Box(Modifier.size(40.dp)) },
                NockerlKeyValueItem("model"),
            )
    }
}
