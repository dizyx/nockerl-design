package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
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
import com.dizyx.nockerl.design.tokens.NockerlTheme
import kotlinx.coroutines.runBlocking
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

    /** What stands above the text in each of them, and never moves while somebody reads it. */
    private fun above(name: String): SemanticsMatcher =
        when (name) {
            "a diff" -> hasContentDescription("Copy code")
            "a text" -> hasText("prompt")
            "a text in a group" -> hasContentDescription("One", substring = true) and !hasClickAction()
            else -> (hasText("Output") or hasContentDescription("PM", substring = true)) and !hasClickAction()
        }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `what somebody has read stays where it is, and the rest comes below it, in every kind of list`() {
        for ((name, card) in long) {
            staysBelowTheFinger(
                Button,
                rounds = listOf("opens"),
                what = above(name),
                card = card,
            )
        }
    }

    @Test
    fun `at the end of a chat it opens and closes, and the chat still ends there`() {
        for ((name, card) in long) {
            val list = LazyListState()
            showInChat(content = {
                LazyColumn(
                    modifier = Modifier.height(891.dp),
                    state = list,
                    contentPadding = PaddingValues(bottom = 110.dp),
                    reverseLayout = true,
                ) {
                    item { Box(Modifier.testTag(BOX)) { card() } }
                    items(40) { Text("before $it", Modifier.height(100.dp)) }
                }
            }) {
                val closed = height()
                onNode(Button).performTouchInput { click(Offset(centerX, 5f)) }
                waitForIdle()
                assertTrue("$name: all of it is there", height() > closed + 200)
                runOnIdle { runBlocking { list.scrollToItem(0) } }
                waitForIdle()
                val before = onNode(Button).fetchSemanticsNode().place.bottom
                mainClock.autoAdvance = false
                onNode(Button).performTouchInput { click(Offset(centerX, 5f)) }
                repeat(20) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    val end = onNodeWithTag(BOX).fetchSemanticsNode().place.bottom
                    assertEquals("$name, picture $it: the end of the chat stays", 891f - 110, end, 1f)
                }
                assertEquals("$name: closed again", closed, height())
                val after = onNode(Button).fetchSemanticsNode().place.bottom
                if (name != "a text in a group") assertEquals("$name: the button", before, after, 1f)
            }
        }
    }

    @Test
    fun `with the animations of the system off all of it is there at once, and nothing moves`() {
        for ((name, card) in long) {
            runComposeUiTest(effectContext = AnimationScale(0f)) {
                val list = LazyListState()
                setContent {
                    NockerlTheme {
                        LazyColumn(Modifier.height(891.dp), list, reverseLayout = true) {
                            around { Box(Modifier.testTag(BOX)) { card() } }
                        }
                    }
                }
                runOnIdle { runBlocking { list.scrollToItem(20, -300) } }
                waitForIdle()
                val (closed, top) = onNodeWithTag(BOX).fetchSemanticsNode().place.run { height to top }
                onNode(Button).performTouchInput { click(Offset(centerX, 5f)) }
                waitForIdle()
                val open = onNodeWithTag(BOX).fetchSemanticsNode().place
                assertTrue("$name: all of it is there", open.height > closed + 200)
                assertEquals("$name: it begins where it began", top, open.top, 1f)
            }
        }
    }

    @Test
    fun `the rest unfolds and folds up again, and turns around on the way, and nothing jumps`() {
        val apart = mutableListOf<String>()
        for ((name, card) in long) {
            show(card) { isAsked ->
                val (heights, own) = heights(listOf(20, 20, 7, 20))
                // A message only guesses how high its first lines are, so there can be a little room below it.
                val free = heights.first() - own.first()
                val differ = heights.indices.filter { abs(heights[it] - own[it] - free) > 1 }
                if (differ.isNotEmpty()) apart += "$name, $isAsked: " + differ.map { Triple(it, heights[it], own[it]) }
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
        assertEquals("less high than the row around it, on the way", emptyList<String>(), apart)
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
                ) { Box(Modifier.testTag(CARD)) { card() } }
            }) {
                mainClock.autoAdvance = false
                then(isAsked)
            }
        }
    }

    private fun ComposeUiTest.height(tag: String = BOX): Float = onNodeWithTag(tag).fetchSemanticsNode().place.height

    /** Taps on the button, and looks at so many pictures after each tap: how high the row is, and what is in it. */
    private fun ComposeUiTest.heights(taps: List<Int>): Pair<List<Float>, List<Float>> {
        val (heights, own) = mutableListOf(height()) to mutableListOf(height(CARD))
        for (pictures in taps) {
            onNode(Button).performTouchInput {
                down(Offset(centerX, centerY))
                up()
            }
            repeat(pictures) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                heights += height()
                own += height(CARD)
            }
        }
        return heights to own
    }

    private companion object {
        const val BOX = "box"
        const val CARD = "card"
        private val Says = listOf("Show", "word").map { hasContentDescription(it, substring = true) }
        val Button = hasClickAction() and (hasText("Show", substring = true) or Says.first() or Says.last())
        val LINES = (1..30).joinToString("\n") { "line $it" }
        val WORDS = "word ".repeat(200).trim()
    }
}
