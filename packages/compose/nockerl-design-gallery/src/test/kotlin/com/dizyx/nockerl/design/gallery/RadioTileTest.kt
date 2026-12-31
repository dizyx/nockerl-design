package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlRadioTile
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** The tiles of a radio group: who can be chosen, what they say, and how they stand. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class RadioTileTest {
    private var tiles by mutableStateOf(SampleAccounts)
    private var chosen by mutableStateOf<SampleTile?>(SampleAccounts[1])
    private var wide by mutableStateOf(391.dp)
    private val heard = mutableListOf<String>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `one with a reason can't be chosen by a finger, a key or a screen reader, and the reason is read out`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        show {
            tile("Work").performTouchInput { click() }
            val said = tile("Work").fetchSemanticsNode().config
            assertEquals(
                listOf("Work", "Its owner refuses the login"),
                said.getOrNull(SemanticsProperties.Text)?.map { it.text },
            )
            assertTrue("it says that it is off", SemanticsProperties.Disabled in said)
            assertEquals("a key can't come there", false, SemanticsActions.RequestFocus in said)

            tile("Studio").requestFocus()
            for (key in listOf(Key.DirectionRight, Key.Enter)) onNode(isFocused()).performKeyInput { pressKey(key) }
            waitForIdle()
            assertTrue("$heard", "Work" !in heard)
            tile("Home").performTouchInput { click() }
            assertEquals("Home", heard.last())
        }
    }

    @Test
    fun `a tap on the chosen one is heard, too, so that it can ask once more`() {
        tiles = SamplePlaces[2]
        chosen = tiles[0]
        show {
            tile("Local").performTouchInput { click() }
            assertEquals(listOf("Local"), heard)
        }
    }

    @Test
    fun `the line is yellow from 15 percent left on, and red when nothing is left`() {
        val parts = listOf(0.84f, 1f - 15 / 100f, 0.999f, 1f)
        show { colors ->
            val seen =
                parts.map { used ->
                    tiles = listOf(SampleTile("Home", "left", NockerlRadioTile(used = used)))
                    waitForIdle()
                    val words = place("left")
                    // The line is 4 high, and 8 above these words.
                    screenshot().getPixel(words.left.toInt() + 10, words.top.toInt() - 10)
                }
            val wanted = listOf(colors.accentPrimary, colors.statusWarning, colors.statusWarning, colors.statusError)
            assertEquals(wanted.map { it.toArgb() }, seen)
        }
    }

    @Test
    fun `from 560 on there is more room between them, and the note stands beside the description`() =
        show {
            wide = 540.dp
            waitForIdle()
            assertEquals(8f, tile("Studio").place().left - tile("Home").place().right, 1f)
            assertEquals(place("38% left").bottom, place("until Sun 11 PM").top, 0.5f)
            wide = 560.dp
            waitForIdle()
            assertEquals(12f, tile("Studio").place().left - tile("Home").place().right, 1f)
            assertEquals(place("38% left").top, place("until Sun 11 PM").top, 0.5f)
            assertEquals(
                "it ends where the tile ends",
                tile("Studio").place().right - 13,
                place("until Sun 11 PM").right,
                1f,
            )
            assertEquals("all are as high", 1, tiles.map { tile(it.name).place().height }.distinct().size)
        }

    @Test
    fun `with large letters they stand below each other on a phone, and nothing is cut off`() =
        show(fontScale = 2f) {
            assertEquals(1, tiles.map { tile(it.name).place().left }.distinct().size)
            assertEquals(emptyList<String>(), cutOff())
            for (more in SamplePlaces) {
                tiles = more
                waitForIdle()
                assertEquals(emptyList<String>(), cutOff())
            }
        }

    @Test
    fun `without its label on the screen, the group still says it`() =
        show {
            assertEquals(0, onAllNodes(hasText("Account")).fetchSemanticsNodes().size)
            val group = onNode(hasContentDescription("Account")).fetchSemanticsNode()
            assertTrue(SemanticsProperties.SelectableGroup in group.config)
        }

    private fun show(
        fontScale: Float = 1f,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(fontScale = fontScale, content = {
        Column(Modifier.padding(16.dp).width(wide)) {
            SampleTiles("Account", tiles, chosen, onSelect = {
                heard += it.name
                chosen = it
            })
        }
    }, then = then)

    private fun ComposeUiTest.tile(name: String) = onNode(hasText(name))

    private fun SemanticsNodeInteraction.place(): Rect = fetchSemanticsNode().place

    private fun ComposeUiTest.place(words: String): Rect =
        onNode(hasText(words), useUnmergedTree = true).fetchSemanticsNode().place
}
