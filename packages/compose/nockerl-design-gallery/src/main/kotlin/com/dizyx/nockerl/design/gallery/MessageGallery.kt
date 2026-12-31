package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessagePosition.FIRST
import com.dizyx.nockerl.design.components.NockerlMessagePosition.LAST
import com.dizyx.nockerl.design.components.NockerlMessagePosition.MIDDLE
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlWaits
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.NockerlSize

/**
 * Gallery entries for the parts of a **chat**. They stand on the ground of the chat, and the ones
 * that show how wide something gets are taken on a phone, on an opened foldable and on a tablet.
 *
 * @see ChatStage
 */

/** The same few messages on every screen: replies in one width, the user's own as wide as their words. */
@ShowkaseComposable(name = "Message · Conversation", group = GROUP)
@Preview
@Composable
fun GalleryMessageConversation() = Conversation()

@ShowkaseComposable(name = "Message · Conversation 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryMessageConversationFoldable() = Conversation()

@ShowkaseComposable(name = "Message · Conversation 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryMessageConversationTablet() = Conversation()

/** Every state, with what an app says beside it. The dot and the ring stand still in a picture. */
@ShowkaseComposable(name = "Message · Every state", group = GROUP)
@Preview
@Composable
fun GalleryMessageStates() {
    ChatStage {
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENDING, meta = listOf("10:24 AM")) {
            Text("Use exponential backoff.")
        }
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT, meta = listOf("10:25 AM")) {
            Text("Cap the retry count at 3.")
        }
        NockerlMessage(from = USER, status = NockerlMessageStatus.UNSURE, actions = listOf(Retry, Discard)) {
            Text("Add a metric for it, too.")
        }
        NockerlMessage(
            from = USER,
            status = NockerlMessageStatus.NOT_SENT,
            statusText = "Not sent: no connection",
            actions = listOf(Retry.copy(enabled = false), Discard),
        ) {
            Text("Then try it once more.")
        }
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.WORKING, meta = listOf("12s")) {
            Text("I look at the reconnect loop first.")
        }
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.NEEDS_ANSWER, meta = listOf("2m 10s")) {
            Text("The branch is ready. May I push it?")
        }
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.STOPPED, meta = listOf("10:30 AM")) {
            Text("I look at the reconnect loop first.")
        }
        NockerlMessage(
            from = AGENT,
            status = NockerlMessageStatus.FAILED,
            statusText = "Reply failed: the gateway closed the connection",
            onCopy = {},
            actions = listOf(Retry),
        ) {
            Text("I look at the reconnect loop first.")
        }
    }
}

/** Replies without a single word: one that is written, one below another reply, one that waits, and one that has failed. */
@ShowkaseComposable(name = "Message · Before the first word", group = GROUP)
@Preview
@Composable
fun GalleryMessageBeforeTheFirstWord() {
    ChatStage {
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT) { Text("Do all tests pass?") }
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.WORKING, meta = listOf("4s")) {}
        NockerlMessage(from = AGENT, position = FIRST) { Text("Yes, all 48 of them.") }
        NockerlMessage(from = AGENT, position = LAST, status = NockerlMessageStatus.WORKING) {}
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.NEEDS_ANSWER) {}
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.FAILED, actions = listOf(Retry)) {}
    }
}

/** Messages that were sent while a reply is still being written. The last one is about to be read. */
@ShowkaseComposable(name = "Message · While a reply is written", group = GROUP)
@Preview
@Composable
fun GalleryMessageWaits() {
    ChatStage {
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.WORKING) {
            Text("I look at the three places where the storage is used, and then")
        }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NEXT_STEP,
            onWaitsChange = {},
        ) { Text("Leave the login alone") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.WHEN_DONE,
            onWaitsChange = {},
        ) { Text("And add a test for it") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NEXT_STEP,
            onWaitsChange = {},
            meta = listOf("3:20 PM"),
            actions = listOf(Discard),
        ) { Text("With the time, and with something of the app") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NEXT_STEP,
            onWaitsChange = {},
            waitsReason = "subagents still work",
        ) { Text("Now was not possible") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NEXT_STEP,
            onWaitsChange = {},
            meta = listOf("3:20 PM"),
            onTakeBack = {},
        ) { Text("One that can be taken back") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NEXT_STEP,
            onWaitsChange = {},
            meta = listOf("3:20 PM"),
            waitsUntil = "Sunday, 11 PM",
            onTakeBack = {},
        ) { Text("One that waits for a moment") }
        NockerlMessage(from = USER, waits = NockerlWaits.WHEN_DONE) { Text("Nothing to choose") }
        NockerlMessage(
            from = USER,
            waits = NockerlWaits.NOW,
            onWaitsChange = {},
        ) { Text("Stop, that is the wrong file") }
    }
}

/** Several in a row from the same side are closer together, and the corners between them are small. */
@ShowkaseComposable(name = "Message · Runs", group = GROUP)
@Preview
@Composable
fun GalleryMessageRuns() {
    ChatStage {
        NockerlMessage(from = AGENT, position = FIRST) { Text("Reading the reconnect loop.") }
        NockerlMessage(from = AGENT, position = MIDDLE) { Text("The wait is capped at 30 seconds.") }
        NockerlMessage(from = AGENT, position = LAST, onCopy = {}, meta = Done) { Text("Running the tests again.") }
        NockerlMessage(from = USER, position = FIRST) { Text("Nice.") }
        NockerlMessage(from = USER, position = MIDDLE) { Text("Add a metric for the reconnects, too.") }
        NockerlMessage(from = USER, position = LAST, status = NockerlMessageStatus.SENT) { Text("And a test.") }
    }
}

/** Photos above the text, and a message that is chosen, from both sides. */
@ShowkaseComposable(name = "Message · Photos and selected", group = GROUP)
@Preview
@Composable
fun GalleryMessagePhotosAndSelected() {
    ChatStage {
        NockerlMessage(from = USER, media = { Photos() }) { Text("The two dots are not in one line.") }
        NockerlMessage(from = USER, selected = true) { Text("Do the tests pass?") }
        NockerlMessage(from = AGENT, selected = true, onCopy = {}, meta = Done) { Text("Yes, all 48.") }
    }
}

/** Everything is twice as large. Nothing is cut off, and the line below a message breaks. */
@ShowkaseComposable(name = "Message · Large font", group = GROUP)
@Preview
@Composable
fun GalleryMessageLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(
                from = USER,
                status = NockerlMessageStatus.NOT_SENT,
                statusText = "Not sent: no connection",
                actions = listOf(Retry, Discard),
            ) {
                Text("Cap the retry count at 3.")
            }
            NockerlMessage(from = AGENT, onCopy = {}, meta = Done) { Text("Done. All 48 tests pass again.") }
        }
    }
}

@Composable
private fun Conversation() {
    ChatStage {
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT, meta = listOf("10:25 AM")) {
            Text("Cap the retry count at 3.")
        }
        NockerlMessage(from = AGENT, onCopy = {}, meta = Done) {
            Text(
                "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the " +
                    "wait at 30 seconds and add a little randomness, so that not every client comes back at the " +
                    "same moment.",
            )
            NockerlThinking(detail = "42 words", text = "Is there a test for it?")
            Text("The tests run now.")
        }
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT, meta = listOf("10:28 AM")) {
            Text("Do the tests pass?")
        }
        NockerlMessage(from = AGENT, onCopy = {}, meta = listOf("10:28 AM", "Large 2.1", "4s")) { Text("Yes, all 48.") }
        NockerlMessage(
            from = USER,
            status = NockerlMessageStatus.NOT_SENT,
            statusText = "Not sent: no connection",
            actions = listOf(Retry, Discard),
        ) {
            Text(
                "Then write a short note for the others about what you changed and why, and how they can try it " +
                    "on their own machines.",
            )
        }
    }
}

/**
 * The ground of a chat, as wide as the screen, with its column in the middle. The messages bring
 * the space above them along, so there is none at the top.
 */
@Composable
internal fun ChatStage(content: @Composable ColumnScope.() -> Unit) {
    Box(
        modifier = Modifier.fillMaxWidth().background(LocalNockerlColors.current.chatBg),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier =
                Modifier
                    .padding(start = 12.dp, end = 12.dp, bottom = 16.dp)
                    .widthIn(max = NockerlSize.chatColumnMax),
            content = content,
        )
    }
}

@Composable
private fun Photos() {
    val colors = LocalNockerlColors.current
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        for (color in listOf(colors.accentTertiary, colors.accentQuaternary)) {
            Box(modifier = Modifier.size(96.dp).background(color, NockerlPanelShape))
        }
    }
}

private val Done = listOf("10:26 AM", "Large 2.1", "1m 12s")

private val Retry = NockerlMessageAction("Retry", Icons.Filled.Refresh) {}

private val Discard = NockerlMessageAction("Discard", Icons.Outlined.Delete) {}

/** The width of an opened foldable and of a tablet. Without one, a picture has the width of a phone. */
internal const val FOLDABLE = 850
internal const val TABLET = 1280
