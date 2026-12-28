package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolFamily.SHELL_FS
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE

/** Gallery entries for what an agent **thinks**. The content is the same as in the pictures of the web. */

/** Closed and open, beside a text and a tool. The last one has nothing to open. */
@ShowkaseComposable(name = "Thinking · In a message", group = GROUP)
@Preview
@Composable
fun GalleryThinking() = ThinkingInAMessage()

@ShowkaseComposable(name = "Thinking · In a message 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryThinkingFoldable() = ThinkingInAMessage()

@ShowkaseComposable(name = "Thinking · In a message 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryThinkingTablet() = ThinkingInAMessage()

@Composable
private fun ThinkingInAMessage() {
    ChatStage {
        NockerlMessage(from = AGENT, status = NockerlMessageStatus.WORKING, meta = listOf("14s")) {
            NockerlThinking(detail = "12 words", text = "The file is short, so I read all of it.")
            Text("The reconnect loop never gives up. I look at its test first.")
            NockerlToolCard(
                name = "Read",
                icon = FileIcon,
                line = "src/net/backoff.test.ts",
                family = SHELL_FS,
                status = DONE,
                time = "0.4s",
            ) { Text("Output") }
            NockerlThinking(label = "Reasoning", detail = "61 words", text = THOUGHTS, defaultExpanded = true)
            NockerlThinking()
        }
    }
}

/** Twice as large. The title breaks when it has no room, and is never cut off. */
@ShowkaseComposable(name = "Thinking · Large font", group = GROUP)
@Preview
@Composable
fun GalleryThinkingLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                NockerlThinking(detail = "1,204 words", text = "Is there a test for it?", defaultExpanded = true)
            }
        }
    }
}

private const val THOUGHTS =
    "The wait doubles with every attempt, and nothing stops it. After ten attempts that is seventeen minutes, and " +
        "nobody waits that long.\n\nI could cap it at 30 seconds. Then the first attempts stay as quick as they are, " +
        "and the server still gets its rest. Is there a test for it? I look at backoff.test.ts before I change " +
        "anything."
