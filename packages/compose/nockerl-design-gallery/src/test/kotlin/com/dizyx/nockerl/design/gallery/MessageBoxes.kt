package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.ColorPainter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlApprovalActions
import com.dizyx.nockerl.design.components.NockerlChatAction
import com.dizyx.nockerl.design.components.NockerlChatAside
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlQuestion
import com.dizyx.nockerl.design.components.NockerlRunning
import com.dizyx.nockerl.design.components.NockerlRunningJob

/** A message box over a chat that can be tapped, and everything that an app can change about it. */
internal class BoxOverChat {
    /** What was called, one after the other. */
    val said = mutableListOf<String>()
    val timer = NockerlRunningJob("timer", "Goes on at 3:30 PM", ClockIcon, time = "in 10 min")
    val tests = job("tests", "Run all tests")
    val search = job("search", "Find all uses")

    var running by mutableStateOf<NockerlRunning?>(NockerlRunning(listOf(tests, search, timer), "2 running", "3:30 PM"))
    var plan by mutableStateOf<NockerlPlan?>(null)
    var stops by mutableStateOf(false)
    var stopping by mutableStateOf(false)
    var text by mutableStateOf("")

    /** With one, the app keeps the text in there, and not in [text]. */
    var draft by mutableStateOf<TextFieldState?>(null)
    var keyboardSends by mutableStateOf(false)
    var photos by mutableStateOf(0)
    var chip by mutableStateOf(false)
    var enabled by mutableStateOf(true)
    var question by mutableStateOf<NockerlQuestion?>(null)
    var notice by mutableStateOf<NockerlNotice?>(null)
    var action by mutableStateOf<NockerlChatAction?>(null)
    var aside by mutableStateOf<NockerlChatAside?>(null)

    /** With one, the app puts the cursor into the field. */
    var cursor by mutableStateOf<FocusRequester?>(null)

    /** Something above the box that belongs to it, like a recording. */
    var above by mutableStateOf<(@Composable () -> Unit)?>(null)

    /** How much higher the box gets, each time that it has said so. */
    val heights = mutableListOf<Float>()

    fun job(
        id: String,
        line: String,
    ) = NockerlRunningJob(id, line, TerminalIcon, time = "4m 12s", onStop = { said += "stop $id" })

    fun now(vararg jobs: NockerlRunningJob) {
        running = running!!.copy(jobs = jobs.toList(), line = "${jobs.size} running")
    }

    @Composable
    fun Chat(wide: Int = 387) {
        Box(Modifier.fillMaxSize()) {
            Spacer(Modifier.fillMaxSize().testTag(BEHIND).clickable { said += "chat" })
            val place = Modifier.align(Alignment.BottomCenter).padding(12.dp).width(wide.dp)
            val attachments = List(photos) { ColorPainter(Color.Magenta) }
            val draft = draft
            if (draft != null) {
                return@Box NockerlChatInput(
                    state = draft,
                    onSend = { said += "send ${draft.text}".trim() },
                    onMic = { said += "mic" },
                    modifier = place,
                    enabled = enabled,
                    attachments = attachments,
                    running = running,
                    plan = plan,
                    action = action,
                    keyboardSends = keyboardSends,
                    aside = aside,
                    focusRequester = cursor,
                )
            }
            NockerlChatInput(
                value = text,
                onValueChange = { text = it },
                onSend = { said += "send" },
                onMic = { said += "mic" },
                modifier = place,
                enabled = enabled,
                onAttach = { said += "attach" },
                attachments = attachments,
                contextAccessory = above ?: if (chip) ({ Spacer(Modifier.size(60.dp, 20.dp).testTag(CHIP)) }) else null,
                running = running,
                plan = plan,
                onStop = if (stops) ({ said += "stop the reply" }) else null,
                stopping = stopping,
                question = question,
                notice = notice,
                action = action,
                keyboardSends = keyboardSends,
                onOpenHeight = { heights += it.value },
                aside = aside,
                focusRequester = cursor,
            )
        }
    }

    /** Whether a command may run. What somebody answers stands in [said]. */
    fun asks(
        id: String,
        of: Int = 1,
        content: String = "bun run test",
        riskNote: String? = null,
    ) = NockerlQuestion(
        id = id,
        line = "$of question" + if (of > 1) "s" else "",
        title = "Run this command?",
        content = { Text(content) },
        actions = {
            NockerlApprovalActions(
                "Allow",
                { said += "allow $id" },
                { said += "deny $id" },
                cancelLabel = "Deny",
            )
        },
        riskNote = riskNote,
        of = of,
        onMove = { said += "to $it" },
        onExpandedChange = { said += if (it) "opens" else "closes" },
    )

    companion object {
        const val BEHIND = "behind"
        const val CHIP = "chip"
    }
}

private val OpensSomething = SemanticsMatcher.keyIsDefined(SemanticsProperties.StateDescription)

/** The tag for what runs, the one for a plan, and the one for a question. */
internal val RunningTag =
    OpensSomething and !hasContentDescription("question", substring = true) and
        !hasContentDescription("Plan,", substring = true)
internal val PlanTag = OpensSomething and hasContentDescription("Plan,", substring = true)
internal val QuestionTag = OpensSomething and hasContentDescription("question", substring = true)

/** A notice that only has its words. */
internal val NoticeTag =
    hasContentDescription("No connection", substring = true) and !hasContentDescription("Dismiss", substring = true)

/** The tag with "Stop" for the reply. */
internal val StopTag = hasContentDescription("Stop the reply") or hasContentDescription("Stopping the reply")

/** Where one sees a tag. A finger can hit more: 4 beside it, 16 above it and 10 below, or 26 above it in an open box. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.pill(tag: SemanticsMatcher): Rect {
    val node = onNode(tag).fetchSemanticsNode()
    val dp = node.layoutInfo.density.density
    val states =
        onAllNodes(
            OpensSomething,
        ).fetchSemanticsNodes().map { it.config[SemanticsProperties.StateDescription] }
    val (above, below) = if ("Expanded" in states) 26 to 0 else 16 to 10
    return node.place.run { Rect(left + 4 * dp, top + above * dp, right - 4 * dp, bottom - below * dp) }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.runningTag(): SemanticsNodeInteraction = onNode(RunningTag)

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.planTag(): SemanticsNodeInteraction = onNode(PlanTag)

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.stopTag(): SemanticsNodeInteraction = onNode(StopTag)

/** Where somebody writes, also in a box that is off. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.field(): SemanticsNodeInteraction =
    onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText))

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.isOpen(tag: SemanticsMatcher = RunningTag): Boolean =
    onNode(tag).fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription) == "Expanded"

/** What a screen reader reads for each job in the list. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.jobs(): List<String> {
    val named = SemanticsMatcher.keyIsDefined(SemanticsProperties.ContentDescription) and !OpensSomething
    val rows = onAllNodes(named and !hasContentDescription("Stop", substring = true)).fetchSemanticsNodes()
    val seen = rows.filter { it.layoutInfo.isPlaced && it.place.bottom <= messageRow() + 1 }
    return seen.map { it.config[SemanticsProperties.ContentDescription].single() }
}

/** The row of a job, by its first words. */
internal fun job(line: String): SemanticsMatcher =
    hasContentDescription(line, substring = true) and !hasContentDescription("Stop", substring = true)

/** Where the message row begins. It has 6 above its field. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.messageRow(): Float =
    field().fetchSemanticsNode().run { place.top - 6 * layoutInfo.density.density }

/** How far the edge has gone up above the message row, by the place of the tag that stands in it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.lift(tag: SemanticsMatcher = RunningTag): Float = messageRow() - pill(tag).center.y

/** One picture further. What the app has changed before is in it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.frame(): ComposeUiTest {
    waitForIdle()
    mainClock.advanceTimeByFrame()
    waitForIdle()
    return this
}
