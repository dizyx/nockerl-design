package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.ColorPainter
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlApprovalActions
import com.dizyx.nockerl.design.components.NockerlApprovalAnswer
import com.dizyx.nockerl.design.components.NockerlChatAction
import com.dizyx.nockerl.design.components.NockerlChatAside
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlChip
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlPlan
import com.dizyx.nockerl.design.components.NockerlQuestion
import com.dizyx.nockerl.design.components.NockerlRunning
import com.dizyx.nockerl.design.components.NockerlRunningJob
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/** What stands on the line of the message box: what still runs, and "Stop" while a reply is written. */
@ShowkaseComposable(name = "ChatInput · On its line", group = GROUP)
@Preview
@Composable
fun GalleryChatInputLine() = BoxesWithTags()

@ShowkaseComposable(name = "ChatInput · On its line 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputLineFoldable() = BoxesWithTags()

@Composable
private fun BoxesWithTags() {
    ChatStage {
        Box(above = 16, running = Running.copy(jobs = emptyList()))
        Box(running = Running)
        Box(running = Running.copy(time = null))
        Box(running = Running.copy(line = null))
        Box(stops = true)
        Box(text = "Then update the docs, too", running = Running, stops = true)
        Box(running = Running, stops = true, stopping = true)
        Box(text = "A text with\na few lines,\nand two tags", running = Running, stops = true)
    }
}

/** The list: with every kind of row, above several lines, and with more jobs than have room. */
@ShowkaseComposable(name = "ChatInput · What still runs", group = GROUP)
@Preview
@Composable
fun GalleryChatInputRuns() = BoxesThatAreOpen()

@ShowkaseComposable(name = "ChatInput · What still runs 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputRunsFoldable() = BoxesThatAreOpen()

@Composable
private fun BoxesThatAreOpen() {
    val others =
        listOf(
            Jobs[0].copy(line = "Run all tests of the app and of the website, and write down which of them are slow"),
            Jobs[1].copy(stopping = true, onOpen = {}),
            Jobs[2].copy(line = "Look at the numbers", time = "15:30", repeats = true),
        )
    val nine = List(9) { Jobs[it % 2].copy(id = "$it", line = "Job number ${it + 1}") }
    ChatStage {
        Box(above = 160, running = Running.copy(expanded = true), stops = true)
        Box(
            above = 160,
            text = "A text with\na few lines,\nand a list",
            running = NockerlRunning(others, line = "3 running", expanded = true),
        )
        Box(above = 270, running = NockerlRunning(nine, line = "9 running", expanded = true))
    }
}

/** Pictures and a chip keep their distance from the line, and go up with it. And a box that nobody can use. */
@ShowkaseComposable(name = "ChatInput · Above its line", group = GROUP)
@Preview
@Composable
fun GalleryChatInputAbove() = BoxesBelowSomething()

@ShowkaseComposable(name = "ChatInput · Above its line 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputAboveFoldable() = BoxesBelowSomething()

@Composable
private fun BoxesBelowSomething() {
    ChatStage {
        Box(above = 16, photos = 2)
        Box(running = Running, stops = true, photos = 2)
        Box(above = 80, running = Running.copy(jobs = Jobs.take(1), expanded = true), stops = true, photos = 2)
        Box(stops = true, chip = "Reply to: the tests")
        Box(running = Running, stops = true, enabled = false)
    }
}

/** A command that somebody has to allow, something that would get lost, and a question that was put away. */
@ShowkaseComposable(name = "ChatInput · A question", group = GROUP)
@Preview
@Composable
fun GalleryChatInputAsks() = BoxesThatAsk()

@ShowkaseComposable(name = "ChatInput · A question 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputAsksFoldable() = BoxesThatAsk()

@Composable
private fun BoxesThatAsk() {
    ChatStage {
        Box(above = 190, question = Command, stops = true)
        Box(above = 220, text = "Not this one, please", question = Lost, running = Running, stops = true)
        Box(question = Command.copy(expanded = false), running = Running, stops = true)
        Column(Modifier.width(340.dp)) {
            Box(question = Command.copy(expanded = false), running = Running, stops = true)
        }
    }
}

/** A script with much to read. Only that scrolls, and the answers are always in view. */
@ShowkaseComposable(name = "ChatInput · A long question", group = GROUP)
@Preview
@Composable
fun GalleryChatInputAsksMuch() {
    val script = List(80) { "echo \"Line ${it + 1}\"" }.joinToString("\n")
    val question = Command.copy(title = "Run this script?", content = { Code(script) }, riskNote = Lost.riskNote)
    ChatStage { Box(above = 560, question = question) }
}

/** Something short to know, and what the round button does then. */
@ShowkaseComposable(name = "ChatInput · A notice", group = GROUP)
@Preview
@Composable
fun GalleryChatInputNotice() = BoxesWithNotices()

@ShowkaseComposable(name = "ChatInput · A notice 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputNoticeFoldable() = BoxesWithNotices()

@Composable
private fun BoxesWithNotices() {
    val finish = NockerlChatAction(CheckIcon, "Finish the recording") {}
    val again = NockerlChatAction(RefreshIcon, "Try again") {}
    val closed = Command.copy(expanded = false)
    ChatStage {
        Box(above = 16, chip = "0:12", action = finish, stops = true)
        Box(notice = NoText, action = again)
        Box(action = NockerlChatAction(PencilIcon, "Writing down the words", busy = true) {})
        Box(notice = NockerlNotice("No connection", icon = OfflineIcon), running = Running)
        Box(notice = NockerlNotice("The new version is there"), stops = true)
        Box(notice = NoText, question = closed, stops = true)
        Column(Modifier.width(340.dp)) { Box(notice = NoText, question = closed, stops = true) }
    }
}

/** Something quiet to know before somebody writes. In little room the placeholder gives way, and a text takes its place. */
@ShowkaseComposable(name = "ChatInput · Words in the empty field", group = GROUP)
@Preview
@Composable
fun GalleryChatInputAside() {
    ChatStage {
        Box(above = 16, aside = NoZdr)
        Box(aside = NoZdr, photos = 1, running = Running, stops = true)
        Column(Modifier.width(300.dp)) { Box(aside = NoZdr) }
        Box(aside = NoZdr, text = "Leave the login alone")
        Box(aside = NoZdr, enabled = false)
    }
}

/** With more to say, a tap on it opens the box, and a long text scrolls there. */
@ShowkaseComposable(name = "ChatInput · A notice that opens", group = GROUP)
@Preview
@Composable
fun GalleryChatInputTells() = BoxesThatTell()

@ShowkaseComposable(name = "ChatInput · A notice that opens 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputTellsFoldable() = BoxesThatTell()

@Composable
private fun BoxesThatTell() {
    ChatStage {
        Box(above = 16, notice = Unsure)
        Box(above = 124, notice = Unsure.copy(expanded = true))
        Box(above = 104, notice = Offline, running = Running, stops = true)
        Box(above = 290, notice = Offline.copy(fullText = List(9) { Offline.fullText }.joinToString(" ")))
    }
}

/** The plan of a session on the line: closed with all four tags, open with five and twenty steps, beside a question, done, blocked, and narrow. */
@ShowkaseComposable(name = "ChatInput · The plan", group = GROUP, widthDp = 443, heightDp = 1700)
@Preview(widthDp = 443, heightDp = 1700)
@Composable
fun GalleryChatInputPlan() = BoxesWithPlan()

@ShowkaseComposable(name = "ChatInput · The plan 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryChatInputPlanFoldable() = BoxesWithPlan()

@Composable
private fun BoxesWithPlan() {
    ChatStage {
        Box(
            above = 16,
            question = Command.copy(expanded = false),
            plan = NockerlPlan(PlanFive),
            running = Running,
            stops = true,
        )
        Box(above = 288, plan = NockerlPlan(PlanFive, expanded = true), stops = true)
        Box(above = 312, plan = NockerlPlan(PlanTwenty, expanded = true), stops = true)
        Box(above = 216, question = Command, plan = NockerlPlan(PlanFive), stops = true)
        Box(plan = NockerlPlan(PlanDone))
        Box(above = 304, plan = NockerlPlan(PlanBlocked, expanded = true))
        Column(Modifier.width(240.dp)) {
            Box(
                question = Command.copy(expanded = false),
                plan = NockerlPlan(PlanFive),
                running = Running,
                stops = true,
            )
        }
    }
}

/** @param above how much is free above it. What opens has no room of its own. */
@Composable
private fun Box(
    above: Int = 24,
    text: String = "",
    running: NockerlRunning? = null,
    plan: NockerlPlan? = null,
    stops: Boolean = false,
    stopping: Boolean = false,
    photos: Int = 0,
    chip: String? = null,
    enabled: Boolean = true,
    question: NockerlQuestion? = null,
    notice: NockerlNotice? = null,
    action: NockerlChatAction? = null,
    aside: NockerlChatAside? = null,
) {
    val colors = LocalNockerlColors.current
    Spacer(modifier = Modifier.height(above.dp))
    NockerlChatInput(
        value = text,
        onValueChange = {},
        onSend = {},
        onMic = {},
        enabled = enabled,
        onAttach = {},
        attachments = listOf(colors.accentTertiary, colors.accentQuaternary).take(photos).map { ColorPainter(it) },
        contextAccessory = if (chip == null) null else ({ NockerlChip(chip, onClick = {}) }),
        running = running,
        plan = plan,
        onStop = if (stops) ({}) else null,
        stopping = stopping,
        question = question,
        notice = notice,
        action = action,
        aside = aside,
    )
}

@Composable
private fun Code(code: String) = NockerlCodeBlock(code, language = "command", size = NockerlCodeBlockSize.SLIM)

private val Jobs =
    listOf(
        NockerlRunningJob(
            id = "tests",
            line = "Run all tests of the app",
            icon = TerminalIcon,
            time = "4m 12s",
            onStop = {},
        ),
        NockerlRunningJob(
            id = "storage",
            line = "Find all uses of the storage",
            icon = SearchIcon,
            time = "1m 5s",
            onStop = {},
        ),
        NockerlRunningJob(id = "timer", line = "Goes on at 15:30", icon = ClockIcon, time = "in 10 min"),
    )

private val Running = NockerlRunning(Jobs, line = "2 running", time = "15:30")

private val PlanFive =
    listOf(
        NockerlTodoItem("Measure the bed at the wall", NockerlTodoState.DONE, id = "measure"),
        NockerlTodoItem("Look up how wide a rose gets", NockerlTodoState.DONE, id = "width"),
        NockerlTodoItem("Find out how many fit", NockerlTodoState.RUNNING, id = "count"),
        NockerlTodoItem("Draw the three rows", NockerlTodoState.PENDING, id = "draw"),
        NockerlTodoItem("Write the order", NockerlTodoState.PENDING, id = "order"),
    )

private val PlanTwenty =
    List(20) { i ->
        val state =
            when {
                i < 13 -> NockerlTodoState.DONE
                i == 13 -> NockerlTodoState.RUNNING
                else -> NockerlTodoState.PENDING
            }
        NockerlTodoItem("Check greenhouse sensor ${i + 1}", state, id = "step-${i + 1}")
    }

private val PlanDone = PlanFive.map { it.copy(state = NockerlTodoState.DONE) }

private val PlanBlocked =
    PlanFive.map {
        if (it.id == "count") {
            it.copy(state = NockerlTodoState.BLOCKED, detail = "Waiting for the nursery list")
        } else {
            it
        }
    }

private val Command =
    NockerlQuestion(
        id = "command",
        line = "1 question",
        title = "Run this command?",
        content = { Code("bun run test --only storage\nbun run build") },
        actions = {
            val always = NockerlApprovalAnswer("Always allow") {}
            NockerlApprovalActions("Allow", {}, {}, cancelLabel = "Deny", others = listOf(always))
        },
        expanded = true,
    )

private val Lost =
    NockerlQuestion(
        id = "lost",
        line = "3 questions",
        title = "Overwrite a branch on GitHub?",
        at = 2,
        of = 3,
        onMove = {},
        content = { Code("git push --force origin new-login") },
        riskNote = "2 commits of 27 December get lost",
        actions = { NockerlApprovalActions("Allow once", {}, {}, cancelLabel = "Deny", neutral = true) },
        expanded = true,
    )

private val NoZdr = NockerlChatAside("No ZDR", ShieldOffIcon)
private val NoText = NockerlNotice("The recording gave no text", isError = true, onDismiss = {})

private val Unsure =
    NockerlNotice(
        line = "May not have sent",
        isError = true,
        onDismiss = {},
        fullText =
            "The gateway did not answer. Look in the chat whether the message is there, before you send it again.",
    )

private val CheckIcon = drawing("M20 6 9 17l-5-5")
private val OfflineIcon =
    drawing(
        "M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-2-1.5" +
            "M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-11.3-3.8M2 2l20 20",
    )

private val Offline =
    NockerlNotice(
        line = "No connection",
        icon = OfflineIcon,
        fullText = "What you write stays here, and goes out as soon as the connection is back.",
        expanded = true,
    )
