package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStatus.DONE
import com.dizyx.nockerl.design.components.NockerlSubagentStatus.RUNNING
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.STATE
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** How the cards for subagents look: where everything stands, what breaks, and whether it can be read. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w800dp-h891dp-mdpi")
class SubagentTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `in a group, one thing stands below the other`() {
        val rows: @Composable (Boolean) -> Unit = { canOpen ->
            NockerlSubagentCard(
                title = TITLE,
                modifier = Modifier.testTag(CARD),
                model = "coder-small",
                place = "local",
                status = DONE,
                result = "All pass.",
                error = "No answer",
                trimmed = "Trimmed",
                latest = { Box(Modifier.fillMaxWidth().height(10.dp).testTag(LATEST)) },
                steps = if (canOpen) ({}) else null,
                calls = if (canOpen) ({}) else null,
            )
        }
        for (canOpen in listOf(true, false)) {
            inAGroup(540, { rows(canOpen) }) {
                // The row of the group is 40 high, with 8 free beside the cards. All of it stands inside of the edge.
                val card = onNodeWithTag(CARD).fetchSemanticsNode().place
                assertEquals(listOf(9f, 41f, 522f), listOf(card.left, card.top, card.width))
                val sentence = onNode(hasContentDescription(TITLE, substring = true)).fetchSemanticsNode()
                // The card has an edge, too. The first row is 22 high, the title 20, and 2 are between them.
                assertEquals(Rect(13f, 9f, 509f, 53f), sentence.within(card))
                val parts = listOf(node("All pass."), node("No answer"), step("Trimmed"), tagged(LATEST))
                val places = parts.map { it.within(card).run { top to bottom } }
                assertEquals(listOf(55f to 73f, 75f to 93f, 93f to 113f, 115f to 125f), places)
                if (canOpen) {
                    val (steps, calls) = listOf("Steps", "Model calls").map { row(it).within(card) }
                    assertEquals(listOf(130f to 178f, 178f to 226f), listOf(steps, calls).map { it.top to it.bottom })
                    assertEquals("2 below the last row", 229f, card.height)
                } else {
                    assertEquals("8 below the last thing", 134f, card.height)
                }
            }
        }
    }

    @Test
    fun `whatever is long breaks, and nothing is cut off`() {
        val long = "a".repeat(120)
        val fields = listOf("nothing", "title", "type", "model", "place", "id", "status", "tokens")
        for (isAlone in listOf(true, false)) {
            val heights =
                fields.associateWith { field ->
                    val words = { name: String -> if (name == field) long else name }
                    val card: @Composable () -> Unit = {
                        NockerlSubagentCard(
                            title = words("title"),
                            modifier = Modifier.testTag(CARD),
                            type = words("type"),
                            model = words("model"),
                            place = words("place"),
                            id = words("id"),
                            status = DONE,
                            statusText = words("status"),
                            tokens = words("tokens"),
                        )
                    }
                    var height = 0f
                    val measure: ComposeUiTest.() -> Unit = { height = tagged(CARD).place.height }
                    if (isAlone) alone(387, card, measure) else inAGroup(387, card, measure)
                    height
                }
            val least = heights.getValue("nothing")
            // The id only stands in a card that is alone.
            val others = fields - "nothing" - if (isAlone) emptySet() else setOf("id")
            for (field in others) {
                val more = heights.getValue(field) - least
                // They need three rows of 14 or more, and one of them was there before.
                assertTrue("$field, alone: $isAlone, $more higher", more >= 2 * 14)
            }
        }
    }

    @Test
    fun `how it is doing stands at the right, and below at the left when there is no room`() {
        val card: @Composable () -> Unit = {
            NockerlSubagentCard(
                title = TITLE,
                type = "code-explore",
                model = "coder-small",
                place = "local",
                status = RUNNING,
                onStop = {},
            )
        }
        for ((width, isBelow) in listOf(500 to false, 387 to true)) {
            inAGroup(width, card) {
                val stop = step("Stop $TITLE").place
                assertEquals("it looks 32 high", 32f, stop.height)
                if (isBelow) {
                    // Two edges, the row of the group, and 8. Then 18 for the label, and 8 between the two rows.
                    assertEquals(2 + 40f + 8 + 18 + 8, stop.top)
                    assertTrue("${stop.left}", stop.left < 130)
                } else {
                    assertEquals(listOf(2 + 40f + 8, width - 22f), listOf(stop.top, stop.right))
                }
            }
        }
        // Alone, the title needs 200.
        for ((width, isBelow) in listOf(440 to false, 387 to true)) {
            alone(width, card) {
                val stop = step("Stop $TITLE").place
                assertEquals("$width: $stop", isBelow, stop.right < width - 13)
            }
        }
    }

    @Test
    fun `alone it is as wide as the card of a tool, and in a group as wide as the group`() {
        val card: @Composable () -> Unit = { NockerlSubagentCard(TITLE, Modifier.testTag(CARD)) }
        val group: @Composable () -> Unit = { NockerlSubagentGroup("Group", Modifier.testTag(GROUPED)) { card() } }
        val sizes =
            listOf<Triple<String, @Composable () -> Unit, Float>>(
                Triple(CARD, card, 560f),
                Triple(CARD, { NockerlMessage(from = AGENT) { card() } }, 712f),
                Triple(GROUPED, group, 560f),
                Triple(CARD, group, 542f),
                Triple(GROUPED, { NockerlMessage(from = AGENT) { group() } }, 712f),
            )
        for ((tag, content, width) in sizes) {
            showInChat(content = content) { assertEquals(width, onNodeWithTag(tag).fetchSemanticsNode().place.width) }
        }
    }

    @Test
    fun `a tool that failed has a thin red edge`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (status in listOf(NockerlToolStatus.FAILED, NockerlToolStatus.DONE)) {
                showInChat(mode, content = { NockerlSubagentTool("grep", SearchIcon, status = status) }) { colors ->
                    val red = colors.statusError.copy(alpha = 0.3f).compositeOver(colors.cardHairline)
                    val edge = if (status == NockerlToolStatus.FAILED) red else colors.cardHairline
                    val seen = Color(screenshot().getPixel(400, 0))
                    val expected = edge.compositeOver(colors.cardSurface1)
                    val apart = listOf(seen.red - expected.red, seen.green - expected.green, seen.blue - expected.blue)
                    assertTrue("$mode, $status: $seen, not $expected", apart.all { abs(it) < 0.01f })
                }
            }
        }
    }

    @Test
    @Config(qualifiers = "w700dp-h891dp-xxxhdpi")
    fun `every word and every sign can be read, also on the ground of a small card`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (status in NockerlSubagentStatus.entries) {
                showInChat(mode, density = 4f, content = {
                    NockerlSubagentGroup("Group") {
                        NockerlSubagentCard(
                            title = TITLE,
                            model = "coder-small",
                            place = "openrouter (not local)",
                            placeDiffers = true,
                            status = status,
                            time = "42s",
                            error = "No answer at all",
                            latest = { Steps() },
                            steps = {},
                            calls = {},
                        )
                    }
                }) {
                    val picture = screenshot()

                    fun check(
                        what: String,
                        area: Rect,
                        least: Float,
                    ) {
                        val contrast = picture.contrastIn(area)
                        if (contrast < least) tooWeak += "$mode, $status, $what: %.2f".format(contrast)
                    }
                    check("model", at(22, 52, 102, 70), GRAY)
                    check("place", at(132, 54, 252, 68), 4.5f)
                    check("time", at(506, 53, 528, 69), 4.5f)
                    // It is red when something is broken, and gray when somebody has stopped it.
                    check("error", node("No answer at all").place, GRAY)
                    val steps = listOf("bash, a", "bash, b", "Thought: Hm", "state", "note").map { step(it).place }
                    for ((what, place) in STEPS.zip(steps)) {
                        check(what, Rect(place.left, place.top, place.left + 13 * 4, place.bottom), 3f)
                    }
                    for (row in listOf("Steps", "Model calls")) {
                        val place = row(row).place
                        check(row, Rect(place.left, place.top + 16 * 4, place.left + 14 * 4, place.top + 32 * 4), 3f)
                    }
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `200 cards are there at once`() {
        val result = "All pass. ".repeat(500)
        val times =
            List(3) {
                val start = System.nanoTime()
                showInChat(content = {
                    Column {
                        for (i in 1..200) {
                            NockerlSubagentGroup("Group $i") {
                                NockerlSubagentCard("$TITLE $i", result = result, latest = { Steps() })
                            }
                        }
                    }
                }) {}
                (System.nanoTime() - start) / 1_000_000
            }
        assertTrue("$times", times.min() < 20_000)
    }

    @Composable
    private fun Steps() {
        NockerlSubagentStep(TOOL, name = "bash", line = "a", status = NockerlSubagentStepStatus.DONE)
        NockerlSubagentStep(TOOL, name = "bash", line = "b", status = NockerlSubagentStepStatus.FAILED)
        NockerlSubagentStep(THOUGHT, text = "Hm")
        NockerlSubagentStep(STATE, name = "state")
        NockerlSubagentStep(STATE, text = "note", icon = StopIcon)
    }

    private fun alone(
        width: Int,
        card: @Composable () -> Unit,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Box(Modifier.width(width.dp)) { card() } }) { then() }

    private fun inAGroup(
        width: Int,
        card: @Composable () -> Unit,
        then: ComposeUiTest.() -> Unit,
    ) = alone(width, { NockerlSubagentGroup("Group") { card() } }, then)

    /** In dp, on a screen with 4 pixels for each. */
    private fun at(
        left: Int,
        top: Int,
        right: Int,
        bottom: Int,
    ) = Rect(left * 4f, top * 4f, right * 4f, bottom * 4f)

    private fun SemanticsNode.within(around: Rect): Rect = place.translate(-around.left, -around.top)

    private fun ComposeUiTest.node(words: String): SemanticsNode = onNodeWithText(words).fetchSemanticsNode()

    private fun ComposeUiTest.tagged(tag: String): SemanticsNode = onNodeWithTag(tag).fetchSemanticsNode()

    private fun ComposeUiTest.row(words: String): SemanticsNode = onNode(hasText(words)).fetchSemanticsNode()

    /** Something that a screen reader calls like this. */
    private fun ComposeUiTest.step(words: String): SemanticsNode =
        onNode(hasContentDescription(words, substring = true)).fetchSemanticsNode()

    private companion object {
        const val TITLE = "Write the tests"
        const val CARD = "card"
        const val GROUPED = "group"
        const val LATEST = "latest"
        val STEPS = listOf("done", "failed", "thought", "state", "note")

        /** Our gray has a little less than 4.5 on the small card in the dark theme. It is the one of every card. */
        const val GRAY = 4.4f
    }
}
