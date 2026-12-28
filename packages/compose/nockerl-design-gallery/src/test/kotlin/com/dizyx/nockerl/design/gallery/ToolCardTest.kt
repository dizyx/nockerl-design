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
                    // The first row of words is 16 high, the second one, too. 2 are between them.
                    check("name", 46, 8, 75, 24)
                    check("line", 82, 8, 90, 24)
                    check("a letter that nobody sees", 93, 11, 131, 21)
                    // This status is so long that the label has to go below the name.
                    if (status != NEEDS_ANSWER) check("label", 160, 10, 200, 22)
                    check("second line", 46, 26, 110, 42)
                    check("time", 345, 18, 364, 32)
                    check("arrow", 383, 17, 399, 33, least = 3f)
                    check("link", 46, 50 + 26, 80, 50 + 42)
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
                    val sign = Rect(17 * 4f, 17 * 4f, 31 * 4f, 31 * 4f)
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
                assertEquals("$room", Rect(0f, 0f, wide, 48f), card().run { translate(-left, -top) })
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
            // 12 at the side, the arrow with 16, and 10 between the two.
            val beforeTheArrow = 411 - 12 - 16 - 10
            for (middle in listOf(24f, 48f + 24f)) {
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
                48f to { Card(labels = listOf("once")) },
                // 8 above and below, twice 16, and 2 between them. Then three times.
                50f to { Card(labels = listOf(label, label, label)) },
                68f to { Card(labels = List(5) { label }) },
                50f to { Card(second = "below") },
                68f to { Card(labels = List(3) { label }, second = "below") },
                // The tile, 4, and the status with 20.
                64f to { Card(statusText = "Stopped by the server, because it needed too long") },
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
