package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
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
        )

    @Test
    fun `the rest unfolds and folds up again, and nothing jumps`() {
        for ((name, card) in long) {
            show(card) { isAsked ->
                val (closed, open) = heights(listOf(20, 20)).let { it.first() to it[20] }
                assertTrue("$name, $isAsked: $closed, $open", open > closed + 200)
                assertEquals("$name, $isAsked: closed again", closed, height())
            }
        }
    }

    @Test
    fun `whoever changes his mind on the way sees it turn around`() {
        for ((name, card) in long) {
            show(card) { isAsked ->
                val heights = heights(listOf(7, 20))
                assertTrue("$name, $isAsked: it was on its way: $heights", heights[7] > heights.first() + 20)
                assertEquals("$name, $isAsked: closed again", heights.first(), heights.last())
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

    /** Taps on the button, and looks at so many pictures after each tap. In none of them it goes further than a third. */
    private fun ComposeUiTest.heights(taps: List<Int>): List<Float> {
        val button = hasClickAction() and (hasText("Show", substring = true) or hasText("word", substring = true))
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
        val steps = heights.zipWithNext { one, other -> abs(other - one) }
        assertTrue("it jumps: $heights", steps.max() < (heights.max() - heights.min()) / 3)
        return heights
    }

    private companion object {
        const val BOX = "box"
        val LINES = (1..30).joinToString("\n") { "line $it" }
        val WORDS = "word ".repeat(200).trim()
    }
}
