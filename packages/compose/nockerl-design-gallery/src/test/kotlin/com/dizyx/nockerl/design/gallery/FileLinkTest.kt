package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.appendNockerlFileLink
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** The name of a file in a text. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class FileLinkTest {
    private var wide by mutableStateOf(400.dp)
    private val opened = mutableListOf<NockerlPlace>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `whoever copies it gets the path with its lines, in quotes`() =
        show(NockerlFileName("beds/wall.kt", 12, 15)) {
            val text = text().fetchSemanticsNode().config[SemanticsProperties.Text].single()
            assertEquals("See \"beds/wall.kt:12-15\", it says how.", text.text)
        }

    @Test
    fun `its sign never stands alone at the end of a line`() =
        show(NockerlFileName("server/src/beds/the-bed-at-the-wall.kt")) {
            for (now in 60..400 step 4) {
                wide = now.dp
                waitForIdle()
                val lines = text().fetchSemanticsNode().lines
                val (sign, name) = lines.getLineForOffset(QUOTE) to lines.getLineForOffset(QUOTE + 1)
                assertEquals("$now wide", sign, name)
            }
        }

    @Test
    fun `it opens with a tap on its sign or on its words, and not beside it`() =
        show(NockerlFileName("beds/wall.kt")) {
            val name = name()
            for ((x, times) in listOf(name.left + 4 to 1, name.right - 4 to 2, name.left - 8 to 2)) {
                text().performTouchInput { click(Offset(x, name.center.y)) }
                assertEquals("at $x of $name", times, opened.size)
            }
            assertEquals("both times it says the same place", 1, opened.distinct().size)
        }

    @Test
    fun `a finger on it and the keyboard at it can be seen`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        show(NockerlFileName("beds/wall.kt")) {
            val corner = text().fetchSemanticsNode().positionInRoot
            val name = name().translate(corner)
            // Its ground, left of the sign, and the line around it for the keyboard.
            val (ground, ring) = Offset(name.left + 3, name.center.y) to Offset(name.left - 3, name.center.y)
            val rests = screenshot()
            text().performTouchInput { down(name.center - corner) }
            mainClock.advanceTimeBy(500)
            assertNotEquals("its ground", rests.at(ground), screenshot().at(ground))
            text().performTouchInput { up() }
            waitForIdle()
            assertEquals("and back", rests.at(ground), screenshot().at(ground))
            val link = text().onChildren().onFirst()
            link.requestFocus()
            waitForIdle()
            val reached = screenshot().at(ring)
            assertTrue("a cyan line: $reached", reached.blue - reached.red > 0.3f)
            link.assertIsFocused()
            val before = opened.size
            link.performKeyInput { pressKey(Key.Enter) }
            assertEquals("Enter opens it", before + 1, opened.size)
        }
    }

    private fun show(
        file: NockerlFileName,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Link(file) }) { then() }

    @Composable
    private fun Link(file: NockerlFileName) =
        Box(Modifier.padding(20.dp).width(wide)) {
            val text =
                buildAnnotatedString {
                    append("See ")
                    appendNockerlFileLink(file) { opened += it }
                    append(", it says how.")
                }
            NockerlProseText(text)
        }

    private fun ComposeUiTest.text() = onNodeWithText("See", substring = true, useUnmergedTree = true)

    /** Where the name stands in its text, with the room around it. */
    private fun ComposeUiTest.name(): Rect =
        text().fetchSemanticsNode().lines.run {
            val last = layoutInput.text.lastIndexOf('"')
            getBoundingBox(QUOTE).run { Rect(left, top, getBoundingBox(last).right, bottom) }
        }

    private fun Bitmap.at(place: Offset) = Color(getPixel(place.x.toInt(), place.y.toInt()))

    private companion object {
        /** Where the first quote stands. */
        const val QUOTE = 4
    }
}
