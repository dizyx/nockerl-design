package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.text.AnnotatedString
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessageSender
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** "Show all" of everything that has it, picture by picture. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class UnfoldingTest {
    private val long: Map<String, @Composable () -> Unit> =
        mapOf(
            "code" to { NockerlCodeBlock(LINES, filename = "Output", maxLines = 4) },
            "code that breaks" to { NockerlCodeBlock(LINES, filename = "Output", maxLines = 4, wrap = true) },
            "a diff" to { NockerlDiff("", LINES, maxLines = 4) },
            "a text" to { NockerlKeyValue(listOf(NockerlKeyValueItem("prompt", WORDS)), maxLines = 4) },
            // There the text itself is the button, and "Show less" stands below it.
            "a text in a group" to { NockerlSubagentGroup("Group") { NockerlSubagentCard("One", result = WORDS) } },
            "a message from somewhere else" to
                {
                    NockerlMessage(
                        OTHER,
                        sender = NockerlMessageSender("PM"),
                    ) { NockerlProseText(AnnotatedString(WORDS)) }
                },
            "one that an app draws by itself" to
                { NockerlMessage(OTHER, sender = NockerlMessageSender("PM")) { Text(WORDS) } },
        )

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the rest unfolds and folds up again, and turns around on the way, and nothing jumps`() {
        for ((name, card) in long) {
            show(card) { isAsked ->
                val heights = heights(listOf(20, 20, 7, 20))
                val (closed, open) = heights.first() to heights[20]
                val seen = "$name, $isAsked: $heights"
                assertTrue(seen, open > closed + 200)
                assertEquals("closed again, $seen", closed, heights[40])
                assertTrue("on its way, $seen", heights[47] > closed + 20 && heights[47] < open - 20)
                assertEquals("and back, $seen", closed, heights.last())
                val steps = heights.zipWithNext { one, other -> abs(other - one) }
                assertTrue("no picture goes further than a third, $seen", steps.max() < (open - closed) / 3)
            }
        }
    }

    /** Alone, and in a row that asks beforehand how high it will be. */
    private fun show(
        card: @Composable () -> Unit,
        then: ComposeUiTest.(isAsked: Boolean) -> Unit,
    ) {
        for (isAsked in listOf(false, true)) {
            showInChat(content = {
                Row(
                    Modifier.testTag(BOX).then(if (isAsked) Modifier.height(IntrinsicSize.Min) else Modifier),
                ) { card() }
            }) {
                mainClock.autoAdvance = false
                then(isAsked)
            }
        }
    }

    private fun ComposeUiTest.height(): Float = onNodeWithTag(BOX).fetchSemanticsNode().place.height

    /** Taps on the button, and looks at so many pictures after each tap. */
    private fun ComposeUiTest.heights(taps: List<Int>): List<Float> {
        val says = listOf("Show", "word").map { hasContentDescription(it, substring = true) }
        val button = hasClickAction() and (hasText("Show", substring = true) or says.first() or says.last())
        val heights = mutableListOf(height())
        for (pictures in taps) {
            onNode(button).performTouchInput {
                down(Offset(centerX, centerY))
                up()
            }
            repeat(pictures) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                heights += height()
            }
        }
        return heights
    }

    private companion object {
        const val BOX = "box"
        val LINES = (1..30).joinToString("\n") { "line $it" }
        val WORDS = "word ".repeat(200).trim()
    }
}
