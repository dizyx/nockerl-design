package com.dizyx.nockerl.design.gallery

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CleaningServices
import androidx.compose.material.icons.filled.CloseFullscreen
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlSystemLine

/** Lines from the system between messages: with a sign, without one, and one that is too long for a phone. */
@ShowkaseComposable(name = "SystemLine · Between messages", group = GROUP)
@Preview
@Composable
fun GallerySystemLine() = LinesBetweenMessages()

@ShowkaseComposable(name = "SystemLine · Between messages 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySystemLineFoldable() = LinesBetweenMessages()

@ShowkaseComposable(name = "SystemLine · Between messages 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySystemLineTablet() = LinesBetweenMessages()

@Composable
private fun LinesBetweenMessages() {
    ChatStage {
        NockerlMessage(from = AGENT) { Text("All 48 tests pass again.") }
        NockerlSystemLine(text = "Context compacted", icon = Icons.Filled.CloseFullscreen)
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT) { Text("Then commit it.") }
        NockerlSystemLine(text = "Context cleared", icon = Icons.Filled.CleaningServices)
        NockerlSystemLine(text = "Session resumed")
        NockerlSystemLine(
            text = "Context compacted, because the conversation had become too long for the model",
            icon = Icons.Filled.CloseFullscreen,
        )
    }
}

/** Lines with more to say: closed, and as the box that they become. */
@ShowkaseComposable(name = "SystemLine · Opens", group = GROUP)
@Preview
@Composable
fun GallerySystemLineOpens() = LinesThatOpen()

@ShowkaseComposable(name = "SystemLine · Opens 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySystemLineOpensFoldable() = LinesThatOpen()

@Composable
private fun LinesThatOpen() {
    ChatStage {
        NockerlMessage(from = AGENT) { Text("The first half of the list is done.") }
        NockerlSystemLine(
            text = "Context compacted",
            icon = Icons.Filled.CloseFullscreen,
            line = "Earlier conversation summarized",
            time = "3:12 PM",
            fullText = "The first half of the list is done, and two pull requests are open.",
        )
        NockerlSystemLine(
            text = "Check-in",
            icon = Icons.Filled.Schedule,
            line = CHECK_IN,
            time = "3:30 PM",
            fullText = "$CHECK_IN\n\nWhen something is red, say which test it is.",
            defaultExpanded = true,
        )
        NockerlSystemLine(text = "Session resumed", line = "On another machine", time = "3:41 PM")
        NockerlSystemLine(
            text = "Log",
            fullText = (1..40).joinToString("\n") { "Line $it of a text that is long" },
            defaultExpanded = true,
        )
        NockerlSystemLine(text = "Context cleared", icon = Icons.Filled.CleaningServices)
    }
}

private const val CHECK_IN = "Look whether the tests on main are done, and go on with the list."
