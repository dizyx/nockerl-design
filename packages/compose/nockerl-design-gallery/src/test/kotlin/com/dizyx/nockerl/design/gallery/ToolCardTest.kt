package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolFamily
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.NockerlToolStatus.NEEDS_ANSWER
import com.dizyx.nockerl.design.components.NockerlToolStatus.STOPPED
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** How large the card for a tool is, where everything in its row stands, and whether it can be read. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class ToolCardTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `everything in the row can be read`() {
        val tooWeak = mutableListOf<String>()
        val link = NockerlToolSecondLine("a link", url = "https://a")
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (status in NockerlToolStatus.entries) {
                showInChat(mode, density = 4f, content = {
                    NockerlToolCard(
                        name = "Bash",
                        icon = TerminalIcon,
                        line = "a‮b",
                        labels = listOf("in 10 min"),
                        secondLine = NockerlToolSecondLine("to look at it"),
                        status = status,
                        time = "6s",
                    ) { Text("output") }
                    NockerlToolCard("Bash", TerminalIcon, secondLine = link)
                }) {
                    val picture = screenshot()

                    fun check(
                        what: String,
                        left: Int,
                        top: Int,
                        right: Int,
                        bottom: Int,
                        least: Float = 4.5f,
                    ) {
                        val area = Rect(left * 4f, top * 4f, right * 4f, bottom * 4f)
                        val contrast = picture.contrastIn(area)
                        if (contrast < least) tooWeak += "$mode, $status, $what: %.2f".format(contrast)
                    }
                    // This status is so long that the label has to go below the name, in a row of its own.
                    val more = if (status == NEEDS_ANSWER) 18 else 0
                    // Everything begins inside of the edge. The label is 18 high, and the name stands in its middle. Then
                    // come 2, and the second line with 16.
                    if (more == 0) check("label", 161, 11, 201, 25)
                    check("name", 47, 10, 76, 26)
                    check("line", 83, 10, 91, 26)
                    check("a letter that nobody sees", 94, 13, 132, 23)
                    check("second line", 47, 29 + more, 111, 45 + more)
                    check("time", 344, 20 + more / 2, 363, 34 + more / 2)
                    check("arrow", 382, 19 + more / 2, 398, 35 + more / 2, least = 3f)
                    check("link", 47, 54 + more + 27, 81, 54 + more + 43)
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `each family has its own tile, with a dark sign`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (family in NockerlToolFamily.entries) {
                showInChat(mode, density = 4f, content = {
                    NockerlToolCard("Bash", TerminalIcon, family = family)
                }) { colors ->
                    val expected =
                        when (family) {
                            NockerlToolFamily.SHELL_FS -> colors.family.shellFs
                            NockerlToolFamily.AGENT -> colors.family.agent
                            NockerlToolFamily.SCHEDULING -> colors.family.scheduling
                            NockerlToolFamily.PLANNING -> colors.family.planning
                            NockerlToolFamily.EXTERNAL -> colors.family.external
                            NockerlToolFamily.DEFAULT -> colors.family.default
                        }
                    // The sign is in the middle of the tile, and that is round and 24 dp wide.
                    val sign = Rect(18 * 4f, 18 * 4f, 32 * 4f, 32 * 4f)
                    val (ground, ink) = screenshot().groundAndInk(sign)
                    assertEquals("$mode, $family", listOf(expected, NockerlDarkColors.canvas), listOf(ground, ink))
                    assertTrue("$mode, $family: ${contrast(ground, ink)}", contrast(ground, ink) > 3f)
                }
            }
        }
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `it is as wide as its message, and alone not wider than 560`() {
        val alone: @Composable () -> Unit = {
            NockerlToolCard("Bash", TerminalIcon, Modifier.testTag(CARD), status = DONE)
        }
        val inMessage: @Composable () -> Unit = { NockerlMessage(from = AGENT) { alone() } }
        val sizes =
            listOf(
                // The message is 760 wide at most, and has 12 free at both sides.
                Triple(1280, inMessage, 736f),
                Triple(1280, alone, 560f),
                Triple(387, inMessage, 363f),
                Triple(387, alone, 387f),
            )
        for ((room, content, wide) in sizes) {
            showInChat(content = { Column(Modifier.width(room.dp)) { content() } }) {
                // 48 for a finger, and the edge around it.
                assertEquals("$room", Rect(0f, 0f, wide, 50f), card().run { translate(-left, -top) })
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-mdpi")
    fun `the signs stand in one column, with and without an arrow`() =
        showInChat(content = {
            NockerlToolCard("Bash", TerminalIcon, status = DONE)
            NockerlToolCard("Bash", TerminalIcon, status = DONE) { Text("output") }
        }) { colors ->
            val picture = screenshot()
            // The edge, 12 at the side, the arrow with 16, and 10 between the two.
            val beforeTheArrow = 411 - 1 - 12 - 16 - 10
            for (middle in listOf(25f, 50f + 25f)) {
                val row = picture.colors(Rect(0f, middle, 380f, middle + 1f))
                assertEquals(beforeTheArrow, row.indexOfLast { it != colors.cardSurface1.toArgb() } + 1)
            }
        }

    @Test
    @Config(qualifiers = "w411dp-h891dp-mdpi")
    fun `labels without room go below the name, and a long status below the words`() {
        val label = "on this server"
        val heights =
            listOf<Pair<Float, @Composable () -> Unit>>(
                50f to { Card(labels = listOf("once")) },
                // The edge, 8 above and below, twice 18 for the labels, and 2 between them. Then three times.
                56f to { Card(labels = listOf(label, label, label)) },
                76f to { Card(labels = List(5) { label }) },
                // The name and the second line have 16 each.
                52f to { Card(second = "below") },
                74f to { Card(labels = List(3) { label }, second = "below") },
                // The tile, 4, and the status with 20.
                66f to { Card(statusText = "Stopped by the server, because it needed too long") },
            )
        for ((index, card) in heights.withIndex()) {
            showInChat(content = card.second) { assertEquals("card $index", card.first, card().height) }
        }
    }

    @Composable
    private fun Card(
        labels: List<String> = emptyList(),
        second: String? = null,
        statusText: String? = null,
    ) = NockerlToolCard(
        name = "Bash",
        icon = TerminalIcon,
        modifier = Modifier.testTag(CARD),
        labels = labels,
        secondLine = second?.let { NockerlToolSecondLine(it) },
        status = STOPPED,
        statusText = statusText,
    )

    private fun ComposeUiTest.card(): Rect = onNodeWithTag(CARD).fetchSemanticsNode().place

    private companion object {
        const val CARD = "card"
    }
}
