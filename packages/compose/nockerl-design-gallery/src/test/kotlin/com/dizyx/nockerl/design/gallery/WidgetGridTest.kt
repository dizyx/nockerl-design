package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.tokens.NockerlColors
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * A page with widgets in an app: where each one stands, what a filter does, and that only the ones near the window exist. A page
 * is written as a word: small letters are squares, `T` is a tall one and `W` a wide one.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetGridTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private var widgets by mutableStateOf("")
    private var shown by mutableStateOf<String?>(null)
    private var wide by mutableIntStateOf(412)
    private var hasPlus by mutableStateOf(false)
    private val scroll = ScrollState(0)
    private val asked = mutableListOf<String>()
    private var added = 0
    private lateinit var input: InputModeManager

    /** What the app knows about each of them. It throws for one that it does not know any more. */
    private var names by mutableStateOf(emptyMap<String, String>())

    private fun put(page: String) {
        names = page.associate { "$it" to "Widget $it" }
        widgets = page
    }

    private fun shapeOf(id: Char) =
        when (id) {
            'T' -> NockerlWidgetShape.TALL
            'W' -> NockerlWidgetShape.WIDE
            else -> NockerlWidgetShape.SQUARE
        }

    @Composable
    private fun One(id: String) {
        asked += id
        var taps by rememberSaveable { mutableIntStateOf(0) }
        Box(Modifier.fillMaxSize().testTag(id).clickable { taps++ }) { Text("${names.getValue(id)}: $taps") }
    }

    private fun shows(
        page: String,
        fontScale: Float = 1f,
        direction: LayoutDirection = LayoutDirection.Ltr,
        widget: @Composable (String) -> Unit = { One(it) },
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) {
        put(page)
        showInChat(
            fontScale = fontScale,
            content = {
                input = LocalInputModeManager.current
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    Column(Modifier.width(wide.dp).verticalScroll(scroll)) {
                        Spacer(Modifier.height(ABOVE.dp))
                        NockerlWidgetGrid(
                            widgets = widgets.map { NockerlWidgetGridItem("$it", "Widget $it", shapeOf(it)) },
                            modifier = Modifier.testTag("page"),
                            shown = shown?.map { "$it" },
                            onAdd = if (hasPlus) ({ added++ }) else null,
                            widget = { id, _ -> widget(id) },
                        )
                    }
                }
            },
            then = then,
        )
    }

    private fun ComposeUiTest.placeOf(id: String): Rect = onNodeWithTag(id).fetchSemanticsNode().place

    /** The keyboard comes to it. */
    private fun ComposeUiTest.reach(id: String) {
        runOnIdle { input.requestInputMode(InputMode.Keyboard) }
        onNodeWithTag(id).requestFocus()
        onNodeWithTag(id).assertIsFocused()
    }

    /** The ones that exist. */
    private fun ComposeUiTest.there(): String =
        widgets.filter {
            onAllNodes(
                SemanticsMatcher.expectValue(SemanticsProperties.TestTag, "$it"),
            ).fetchSemanticsNodes().isNotEmpty()
        }

    private fun Bitmap.at(
        x: Int,
        y: Int,
    ) = getPixel(x, y)

    @Test
    fun `two of them beside each other on a phone, and each one at the first place that has room`() {
        hasPlus = true
        shows("aTbWc") {
            val places = listOf("a", "T", "b", "W", "c").map { placeOf(it) }
            val expected =
                listOf(
                    Rect(0f, 80f, 200f, 280f),
                    Rect(212f, 80f, 412f, 492f),
                    Rect(0f, 292f, 200f, 492f),
                    Rect(0f, 504f, 412f, 704f),
                    Rect(0f, 716f, 200f, 916f),
                )
            assertEquals(expected, places)
            val plus = onNodeWithContentDescription("Add a widget")
            assertEquals("the plus is the last one", Rect(212f, 716f, 412f, 916f), plus.fetchSemanticsNode().place)
            plus.performClick()
            assertEquals(1, added)
            hasPlus = false
            waitForIdle()
            assertEquals(
                "without anything to add there is none, and the page keeps its height",
                836f,
                placeOf("page").height,
            )
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w1100dp-h970dp-land-mdpi")
    fun `in a wide window more of them stand beside each other, and all have the same width`() {
        wide = 1064
        shows("abcdef") {
            assertEquals(listOf(0f, 216f, 432f, 648f, 864f, 0f), widgets.map { placeOf("$it").left })
            assertEquals(200f, placeOf("e").width)
        }
    }

    @Test
    fun `with large letters a square is higher than wide, so that seven lines have room`() =
        shows("ab", fontScale = 2f) {
            val (width, height) = placeOf("a").run { width to height }
            assertEquals(200f, width)
            assertTrue("$height", height > 230)
        }

    @Test
    fun `what a filter takes away fades as a picture, and the others glide`() =
        shows("abcd") { colors ->
            mainClock.autoAdvance = false
            // In the same moment, the app forgets two of them.
            put("ad")
            mainClock.advanceTimeByFrame()
            assertEquals("nobody jumps", Rect(212f, 292f, 412f, 492f), placeOf("d"))
            assertEquals("nobody hears of them any more", "ad", there())
            mainClock.advanceTimeBy(64)
            val between = placeOf("d")
            assertTrue("$between", between.top > 80f && between.top < 292f)
            assertTrue("the page gets lower with them", placeOf("page").height in 201f..411f)
            mainClock.advanceTimeBy(1000)
            assertEquals(Rect(212f, 80f, 412f, 280f), placeOf("d"))
            assertEquals(200f, placeOf("page").height)
        }

    @Test
    fun `one that goes is still seen for a moment, and then nothing of it is left`() {
        val body: @Composable (String) -> Unit = { NockerlWidget("Widget $it") }
        shows("ab", widget = body) { colors ->
            val (card, page) = colors.cardSurface1.toArgb() to colors.chatBg.toArgb()
            assertEquals(card, screenshot().at(312, 180))
            mainClock.autoAdvance = false
            shown = "a"
            // Frame by frame, as a phone does it: the page hears about it in the first one.
            val after = List(14) { mainClock.advanceTimeByFrame().let { screenshot().at(312, 180) } }
            assertTrue("a part of it is there", after[5] != card && after[5] != page)
            val light = after.map { it and 0xff }
            assertEquals("each frame has less of it", light.sortedDescending(), light)
            assertEquals(page, after.last())
        }
    }

    @Test
    fun `only the ones near the window exist, and each one comes back as somebody has left it`() {
        val all = ('a'..'z').joinToString("") + ('0'..'9').joinToString("")
        shows(all) {
            assertEquals("the window and half of one more", all.take(14), there())
            assertEquals("nobody asks for the others", all.take(14).toSet(), asked.map { it.single() }.toSet())
            val high = placeOf("page").height
            repeat(3) { onNodeWithTag("a").performClick() }
            runBlocking { scroll.scrollTo(scroll.maxValue) }
            waitForIdle()
            assertTrue(there(), "9" in there() && "a" !in there())
            assertEquals("the page is as high as before", high, placeOf("page").height)
            runBlocking { scroll.scrollTo(0) }
            waitForIdle()
            onNodeWithText("Widget a: 3").assertExists()
            reach("a")
            runBlocking { scroll.scrollTo(scroll.maxValue) }
            waitForIdle()
            onNodeWithTag("a").assertIsFocused()
        }
    }

    @Test
    fun `a screen reader and the keyboard come by in the order that one sees`() {
        hasPlus = true
        // The last square has gone up beside the first one.
        shows("aWc") {
            assertEquals(
                listOf("Widget a: 0", "Widget c: 0", "Widget W: 0", "Add a widget"),
                readingOrder(),
            )
            reach("a")
            for (next in listOf("c", "W")) {
                onRoot().performKeyInput { pressKey(Key.Tab) }
                onNodeWithTag(next).assertIsFocused()
            }
            onRoot().performKeyInput { pressKey(Key.Tab) }
            onNodeWithContentDescription("Add a widget").assertIsFocused()
        }
    }

    @Test
    fun `whoever has the focus keeps it when all of them get other places`() =
        shows("abcd") {
            reach("d")
            widgets = "dbca"
            waitForIdle()
            onNodeWithTag("d").assertIsFocused()
            assertEquals(Rect(0f, 80f, 200f, 280f), placeOf("d"))
            assertEquals("only one has it", 1, onAllNodes(isFocused()).fetchSemanticsNodes().size)
        }

    @Test
    fun `from right to left the first one stands at the right, and they glide the right way`() =
        shows("abc", direction = LayoutDirection.Rtl) {
            assertEquals(212f, placeOf("a").left)
            mainClock.autoAdvance = false
            shown = "ac"
            mainClock.advanceTimeByFrame()
            assertEquals("the third one begins where it was", 212f, placeOf("c").left)
            mainClock.advanceTimeBy(80)
            assertTrue("${placeOf("c")}", placeOf("c").left > 0f && placeOf("c").left < 212f)
            mainClock.advanceTimeBy(1000)
            assertEquals(0f, placeOf("c").left)
        }

    /** A card with nothing but its title, and something as large as the rest of it. */
    private val empty: @Composable (String) -> Unit = { id ->
        NockerlWidget("Widget $id") { Box(Modifier.fillMaxSize().testTag("in $id")) }
    }

    @Test
    fun `on a phone everything in a card stands a little closer to its edge`() =
        shows("ab", widget = empty) {
            assertEquals("16 beside it, 14 above and 12 below", Rect(16f, 114f, 184f, 268f), placeOf("in a"))
        }

    @Test
    @Config(sdk = [35], qualifiers = "w1000dp-h970dp-land-mdpi")
    fun `what counts is how wide the page is, and not how wide its window`() =
        shows("abc", widget = empty) {
            assertEquals(Rect(16f, 114f, 184f, 268f), placeOf("in a"))
            wide = 632
            waitForIdle()
            assertEquals("18 beside it, 16 above and 14 below", Rect(450f, 116f, 614f, 266f), placeOf("in c"))
            wide = 412
            waitForIdle()
            assertEquals(Rect(16f, 326f, 184f, 480f), placeOf("in c"))
        }

    private companion object {
        /** So much stands above the page. */
        const val ABOVE = 80
    }
}
