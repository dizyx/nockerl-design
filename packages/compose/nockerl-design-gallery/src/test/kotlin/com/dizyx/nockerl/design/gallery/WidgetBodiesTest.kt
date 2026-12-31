package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What only a card has: a log, a sentence, and pictures. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetBodiesTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private val opened = mutableListOf<String?>()
    private val loaded = mutableSetOf<String>()

    private val log =
        """{ "kind": "log", "more": 40, "lines": [
            { "id": "a", "of": "shop", "at": "9:41 PM", "text": "The order of a book went out, and the letter with it." },
            { "id": "b", "of": "mail", "at": "9:38 PM", "text": "No answer.", "state": "failed" },
            { "of": "website", "text": "Build 214 is live." }] }"""
    private val words =
        """{ "kind": "words", "by": "mail, 9:38 PM", "state": "failed",
            "text": "The letter to the reader could not be sent, because its address is not known any more." }"""
    private val pictures =
        """{ "kind": "pictures", "pictures": [
            { "id": "a", "src": "a.png", "of": "Website", "at": "8:06 PM" },
            { "id": "b", "src": "b.png", "of": "Shop", "at": "7:54 PM" },
            { "id": "c", "src": "c.png", "of": "Mail" }] }"""

    /** A card with nothing but a title above it. */
    private fun shown(
        json: String,
        high: () -> Int? = { SQUARE },
        opens: Boolean = false,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = {
        InCard(high(), SQUARE) {
            NockerlWidget(
                title = "Card",
                body = nockerlWidgetBody(json),
                picture = { src -> Box(Modifier.testTag(src)).also { loaded += src } },
                onOpen = if (opens) ({ opened += it }) else null,
            )
        }
    }, then = then)

    private fun ComposeUiTest.find(words: String): SemanticsNode =
        onNode(hasContentDescription(words, substring = true)).fetchSemanticsNode()

    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(hasClickAction()).fetchSemanticsNodes().map {
            it.config
                .getOrNull(SemanticsProperties.ContentDescription)
                ?.single()
                .orEmpty()
        }

    private fun ComposeUiTest.tap(what: SemanticsNode) {
        onRoot().performTouchInput { click(what.place.center) }
        waitForIdle()
    }

    @Test
    fun `each line of a log is one sentence`() =
        shown(log, high = { 418 }) {
            val said =
                listOf(
                    "Card",
                    "shop, 9:41 PM, The order of a book went out, and the letter with it.",
                    "mail, failed, 9:38 PM, No answer.",
                    "website, Build 214 is live.",
                    "and 40 more",
                )
            assertEquals(said, readingOrder())
        }

    @Test
    fun `the first line of a log is at the top of its card, and as many as have room are there`() {
        val high = mutableIntStateOf(SQUARE)
        shown(log, high = { high.intValue }) {
            assertEquals(
                "above it is 8, and half of the room between two of them",
                36f + 8,
                find("shop,").place.top,
                1f,
            )
            assertEquals(listOf("shop,", "and 42 more"), readingOrder().drop(1).map { it.substringBefore(" 9") })
            high.intValue = 230
            waitForIdle()
            assertEquals(
                listOf("shop,", "mail, failed,", "and 41 more"),
                readingOrder().drop(1).map { it.substringBefore(" 9") },
            )
        }
    }

    @Test
    fun `a line of a log opens by its id, and one without an id is no button`() =
        shown(log, high = { 418 }, opens = true) {
            assertEquals(listOf("Card", "shop", "mail"), buttons().map { it.substringBefore(",") })
            tap(find("mail,"))
            tap(find("website,"))
            assertEquals("a tap on that one opens the card", listOf("b", null), opened)
        }

    @Test
    fun `a sentence is one for a screen reader, too`() =
        shown(words) {
            val text = "The letter to the reader could not be sent, because its address is not known any more."
            assertEquals(listOf("Card", "$text, failed, mail, 9:38 PM"), readingOrder())
        }

    @Test
    fun `who has said it is at the lower edge, also when the sentence has no room for all of its lines`() {
        for (high in listOf(110, SQUARE, 418)) {
            shown(words, high = { high }) { colors ->
                val seen = screenshot()
                val foot = Rect(38f, high - 14f - 16, 120f, high - 14f)
                assertTrue("a card of $high", colors.onCardMuted.toArgb() in seen.colors(foot))
                val between = Rect(18f, foot.top - 5, 185f, foot.top)
                assertEquals("the sentence ends above it, in a card of $high", 1, seen.colors(between).distinct().size)
            }
        }
    }

    @Test
    fun `only pictures that have room are loaded`() {
        val high = mutableIntStateOf(SQUARE)
        shown(pictures, high = { high.intValue }) {
            assertEquals(listOf("Card", "Website, 8:06 PM", "and 2 more"), readingOrder())
            assertEquals(setOf("a.png"), loaded)
            high.intValue = 418
            waitForIdle()
            assertEquals(listOf("Card", "Website, 8:06 PM", "Shop, 7:54 PM", "Mail"), readingOrder())
            assertEquals(setOf("a.png", "b.png", "c.png"), loaded)
        }
    }

    @Test
    fun `pictures share the height, and each one opens by its id`() =
        shown(pictures, high = { 418 }, opens = true) {
            val each = listOf("Website", "Shop", "Mail").map { find(it).place }
            assertEquals(
                "nothing is between two of them",
                listOf(each[1].top, each[2].top),
                each.dropLast(1).map { it.bottom },
            )
            assertEquals("all are equally high", each[0].height, each[2].height, 1f)
            assertEquals("the words of the last one end at the lower edge", 418f - 14 + 5, each[2].bottom, 1f)
            assertEquals(listOf("Card", "Website, 8:06 PM", "Shop, 7:54 PM", "Mail"), buttons())
            tap(find("Shop"))
            assertEquals(listOf<String?>("b"), opened)
        }

    private companion object {
        /** So large is one square of a page on a phone. */
        const val SQUARE = 203
    }
}
