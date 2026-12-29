package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.painter.ColorPainter
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlChip
import com.dizyx.nockerl.design.components.NockerlRunning
import com.dizyx.nockerl.design.components.NockerlRunningJob
import com.dizyx.nockerl.design.components.NockerlToolFamily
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
            Jobs[2].copy(line = "Look at the numbers", time = "3:30 PM", repeats = true),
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

/** @param above how much is free above it. What opens has no room of its own. */
@Composable
private fun Box(
    above: Int = 24,
    text: String = "",
    running: NockerlRunning? = null,
    stops: Boolean = false,
    stopping: Boolean = false,
    photos: Int = 0,
    chip: String? = null,
    enabled: Boolean = true,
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
        onStop = if (stops) ({}) else null,
        stopping = stopping,
    )
}

private val Jobs =
    listOf(
        NockerlRunningJob(
            id = "tests",
            line = "Run all tests of the app",
            icon = TerminalIcon,
            family = NockerlToolFamily.SHELL_FS,
            time = "4m 12s",
            onStop = {},
        ),
        NockerlRunningJob(
            id = "storage",
            line = "Find all uses of the storage",
            icon = SearchIcon,
            family = NockerlToolFamily.AGENT,
            time = "1m 5s",
            onStop = {},
        ),
        NockerlRunningJob(id = "timer", line = "Goes on at 3:30 PM", icon = ClockIcon, time = "in 10 min"),
    )

private val Running = NockerlRunning(Jobs, line = "2 running", time = "3:30 PM")
