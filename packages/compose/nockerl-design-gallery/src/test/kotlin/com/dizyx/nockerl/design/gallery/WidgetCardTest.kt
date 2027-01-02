package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Letters
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody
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

/** The card of a page: what a screen reader hears, what a tap opens, and how it looks before and without its number. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetCardTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    /** What the app has heard: an id, and nothing for the whole card. */
    private val opened = mutableListOf<String?>()

    private val rows =
        nockerlWidgetBody(
            """{ "kind": "rows", "rows": [{ "id": "shop", "name": "Shop" },
                { "id": "mail", "name": "Mail", "state": "waits" }, { "name": "Nobody knows which" }] }""",
        )
    private val marks =
        nockerlWidgetBody(
            """{ "kind": "marks", "from": "12 AM", "to": "Now", "marks": [{ "id": "a", "at": 0.5, "label": "1 PM" }] }""",
        )

    /** A card that is one square of a page, or as high as what stands in it. */
    private fun shown(
        high: Int? = SQUARE,
        card: @Composable () -> Unit,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = { InCard(high, SQUARE, card) }, then = then)

    private fun ComposeUiTest.tap(
        x: Float,
        y: Float,
    ) {
        onRoot().performTouchInput { click(Offset(x, y)) }
        waitForIdle()
    }

    private val SemanticsNode.words: String
        get() {
            val name = config.getOrNull(SemanticsProperties.ContentDescription)?.single()
            return name ?: config[SemanticsProperties.Text].single().text
        }

    private fun ComposeUiTest.all(what: SemanticsMatcher): List<String> =
        onAllNodes(what).fetchSemanticsNodes().map { it.words }

    @Test
    fun `a screen reader hears one sentence, and after it what stands in the card`() =
        shown(card = {
            NockerlWidget("Errors", value = "3", says = "today", about = "The last day", state = FAILED, body = rows)
        }) {
            val head = "Errors, 3 today, failed, The last day"
            assertEquals(listOf(head, "Shop", "Mail, waits", "Nobody knows which"), readingOrder())
            assertEquals("one can go from card to card", listOf(head), all(isHeading()))
            assertEquals("nothing in it leads anywhere", emptyList<String>(), all(hasClickAction()))
        }

    @Test
    fun `a tap anywhere opens the card, also one on a graph`() =
        shown(card = { NockerlWidget("Errors", value = "3", body = marks, onOpen = { opened += it }) }) {
            assertEquals(listOf("Errors, 3"), all(hasClickAction()))
            tap(40f, 26f)
            tap(100f, 160f)
            tap(SQUARE - 2f, 100f)
            assertEquals(listOf(null, null, null), opened)
        }

    @Test
    fun `a row opens itself and not the card, and one that nobody knows opens the card`() =
        shown(card = { NockerlWidget("Shops", body = rows, onOpen = { opened += it }) }) {
            assertEquals(listOf("Shops", "Shop", "Mail, waits"), all(hasClickAction()))
            for (name in listOf("Shop", "Mail, waits", "Nobody knows which")) {
                val at = onNode(hasContentDescription(name)).fetchSemanticsNode().place.center
                tap(at.x, at.y)
            }
            assertEquals(listOf("shop", "mail", null), opened)
        }

    @Test
    fun `the app says what leads somewhere`() =
        shown(card = {
            NockerlWidget("Shops", body = rows, onOpen = { opened += it }, canOpen = { it == "mail" })
        }) {
            assertEquals(listOf("Mail, waits"), all(hasClickAction()))
            tap(40f, 26f)
            assertEquals(emptyList<String?>(), opened)
        }

    @Test
    fun `isExternal marks rows and table rows of body and largeBody by their server id`() {
        val asked = mutableListOf<String>()
        val dupRows =
            nockerlWidgetBody(
                """{ "kind": "rows", "rows": [
                    { "id": "ext", "name": "Garden" },
                    { "id": "ext", "name": "Greenhouse" },
                    { "id": "blocked", "name": "Blocked" },
                    { "id": "local", "name": "Local" },
                    { "name": "Nameless" }] }""",
            )
        shown(high = 320, card = {
            NockerlWidget(
                title = "Links",
                body = dupRows,
                onOpen = { opened += it },
                canOpen = { it != "blocked" },
                isExternal = { id ->
                    asked += id
                    id == "ext" || id == "blocked"
                },
            )
        }) {
            assertEquals(
                listOf(
                    "Links",
                    "Garden, leads to another website",
                    "Greenhouse, leads to another website",
                    "Blocked",
                    "Local",
                    "Nameless",
                ),
                readingOrder(),
            )
            assertTrue("isExternal receives server ids without suffixes", asked.all { '\n' !in it && it.isNotEmpty() })
        }

        val tableBody =
            nockerlWidgetBody(
                """{ "kind": "table", "rows": [
                    { "id": "ext", "name": "garden.example", "values": ["41 GB"] },
                    { "id": "blocked", "name": "blocked.example", "values": ["12 GB"] },
                    { "name": "anon.example", "values": ["1 GB"] }] }""",
            )
        shown(card = {
            NockerlWidget(
                title = "Sites",
                body = tableBody,
                onOpen = { opened += it },
                canOpen = { it != "blocked" },
                isExternal = { it == "ext" || it == "blocked" },
            )
        }) {
            assertEquals(
                listOf(
                    "Sites",
                    "garden.example, 41 GB, leads to another website",
                    "blocked.example, 12 GB",
                    "anon.example, 1 GB",
                ),
                readingOrder(),
            )
        }

        // Without onOpen, nothing gets the external sign.
        shown(card = {
            NockerlWidget(title = "Sites", body = tableBody, isExternal = { true })
        }) {
            assertEquals(
                listOf("Sites", "garden.example, 41 GB", "blocked.example, 12 GB", "anon.example, 1 GB"),
                readingOrder(),
            )
        }

        // In largeBody, both rows and table respect isExternal.
        val large =
            nockerlWidgetLargeBody(
                """[
                    { "kind": "rows", "title": "Pages", "rows": [
                        { "id": "ext", "name": "Garden" },
                        { "id": "in", "name": "Home" }] },
                    { "kind": "table", "title": "Hosts", "rows": [
                        { "id": "ext", "name": "pond.example", "values": ["9 GB"] },
                        { "id": "in", "name": "home.example", "values": ["2 GB"] }] }
                ]""",
            )
        val gridItem =
            NockerlWidgetGridItem(
                "card",
                "Sites",
                NockerlWidgetShape.SQUARE,
                grows = NockerlWidgetShape.LARGE,
            )
        showInChat(content = {
            NockerlWidgetGrid(
                widgets = listOf(gridItem),
                large = listOf("card"),
            ) { _, _ ->
                NockerlWidget(
                    title = "Sites",
                    body = tableBody,
                    largeBody = large,
                    onOpen = { opened += it },
                    isExternal = { it == "ext" },
                )
            }
        }) {
            val order = readingOrder()
            assertTrue("large rows external: $order", "Garden, leads to another website" in order)
            assertTrue("large rows local: $order", "Home" in order)
            assertTrue("large table external: $order", "pond.example, 9 GB, leads to another website" in order)
            assertTrue("large table local: $order", "home.example, 2 GB" in order)
        }
    }

    @Test
    fun `what an app puts into it answers by itself`() =
        shown(card = {
            NockerlWidget("Errors", onOpen = { opened += "card" }) {
                NockerlButton("Its own button", onClick = { opened += "button" })
            }
        }) {
            onNodeWithText("Its own button").performClick()
            tap(40f, 26f)
            assertEquals(listOf("button", "card"), opened)
        }

    @Test
    fun `under a finger it gets a little smaller, but not when somebody is on a row or scrolls the page`() =
        shown(high = 1200, card = { NockerlWidget("Shops", body = rows, onOpen = { opened += it }) }) {
            fun wide() = onNode(isHeading()).fetchSemanticsNode().boundsInRoot.width

            fun whileOn(at: Offset): Float {
                onRoot().performTouchInput { down(at) }
                mainClock.advanceTimeBy(400)
                return wide().also {
                    onRoot().performTouchInput { up() }
                    waitForIdle()
                }
            }
            assertEquals(SQUARE * .985f, whileOn(Offset(100f, 26f)), .5f)
            assertEquals("the finger has gone", SQUARE.toFloat(), wide(), .01f)
            val row = onNode(hasContentDescription("Shop")).fetchSemanticsNode().place.center
            assertEquals(SQUARE.toFloat(), whileOn(row), .01f)
            opened.clear()
            onRoot().performTouchInput { swipe(Offset(100f, 700f), Offset(100f, 400f), durationMillis = 300) }
            waitForIdle()
            assertTrue("the page has scrolled", onNode(isHeading()).fetchSemanticsNode().positionInRoot.y < -200)
            assertEquals(emptyList<String?>(), opened)
        }

    @Test
    fun `the keyboard comes to the card first, and Enter opens it`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        shown(card = { NockerlWidget("Shops", body = rows, onOpen = { opened += it }) }) {
            val seen =
                List(3) {
                    onRoot().performKeyInput { pressKey(Key.Tab) }
                    waitForIdle()
                    onAllNodes(isFocused())[0].performKeyInput { pressKey(Key.Enter) }
                    all(isFocused()).single()
                }
            assertEquals(listOf("Shops", "Shop", "Mail, waits"), seen)
            assertEquals(listOf(null, "shop", "mail"), opened)
        }
    }

    @Test
    fun `as long as nothing is known it is quiet, and what is known stays while it loads again`() {
        val body = mutableStateOf<NockerlWidgetBody?>(null)
        shown(card = { NockerlWidget("Shops", isLoading = true, body = body.value) }) { colors ->
            assertEquals(listOf("Shops, loading"), readingOrder())
            val below = Rect(18f, 140f, 185f, 189f)
            assertTrue("quiet lines", screenshot().colors(below).distinct().size > 1)
            body.value = rows
            waitForIdle()
            assertEquals(listOf("Shops", "Shop", "Mail, waits", "Nobody knows which"), readingOrder())
            assertTrue(colors.cardSurface1.toArgb() in screenshot().colors(below))
        }
    }

    @Test
    fun `when it could not load it says so, and somebody can try again`() {
        var tries = 0
        val isLoading = mutableStateOf(false)
        shown(card = {
            NockerlWidget(
                title = "Errors",
                hasFailed = true,
                isLoading = isLoading.value,
                onRetry = { tries++ },
                onOpen = { opened += it },
            )
        }) {
            assertEquals(listOf("Errors, could not load", "Try again"), readingOrder())
            onNodeWithText("Try again").performClick()
            assertEquals(1 to emptyList<String?>(), tries to opened)
            isLoading.value = true
            waitForIdle()
            onNode(hasText("Try again") and hasClickAction()).assertIsNotEnabled()
        }
        shown(card = { NockerlWidget("Errors", hasFailed = true) }) {
            assertEquals(listOf("Errors, could not load"), readingOrder())
        }
    }

    @Test
    fun `an old number stays, with the time that it is from`() =
        shown(card = {
            NockerlWidget(
                "Shops",
                value = "3",
                about = "Today",
                hasFailed = true,
                asOf = "6:40 PM",
                body = rows,
                onRetry = {},
            )
        }) {
            assertEquals(listOf("Shops, 3, from 6:40 PM", "Shop", "Mail, waits", "Nobody knows which"), readingOrder())
            onNodeWithText("Try again").assertDoesNotExist()
        }

    @Test
    fun `what stands in it has all of the height that is left`() {
        fun placeOf(
            high: Int?,
            card: @Composable (content: @Composable () -> Unit) -> Unit,
        ): Pair<Rect, Int> {
            lateinit var all: Pair<Rect, Int>
            shown(high, card = { card { Box(Modifier.testTag("it").size(50.dp)) } }) {
                val head = onNode(isHeading()).fetchSemanticsNode()
                val card = checkNotNull(head.layoutInfo.parentInfo)
                all = onNodeWithTag("it").fetchSemanticsNode().place to card.height
            }
            return all
        }
        val (wide, end) = 167f to SQUARE - 14f
        assertEquals(Rect(18f, 36f, 18 + wide, end) to SQUARE, placeOf(SQUARE) { NockerlWidget("A", content = it) })
        assertEquals(
            "below the number, and below the line",
            Rect(18f, 92f, 18 + wide, end) to SQUARE,
            placeOf(SQUARE) { NockerlWidget("A", value = "3", about = "Today", content = it) },
        )
        assertEquals(
            "without a height, the card is as high as it",
            Rect(18f, 74f, 18 + wide, 124f) to 138,
            placeOf(null) { NockerlWidget("A", value = "3", content = it) },
        )
    }

    @Test
    fun `a number that is wider than its card goes on in a second line`() {
        fun hasTwoLines(number: String): Boolean {
            var has = false
            shown(card = { NockerlWidget("Visitors", value = number) }) { colors ->
                has = colors.onCard.toArgb() in screenshot().colors(Rect(18f, 76f, 185f, 110f))
            }
            return has
        }
        assertEquals(listOf(false, true), listOf("1,204", "1,204,000,000").map(::hasTwoLines))
    }

    @Test
    fun `a sign stands in front of a number that means something, and what the app makes of a word`() {
        fun redIn(
            area: Rect,
            card: @Composable () -> Unit,
        ): Boolean {
            var isThere = false
            shown(card = card) { colors ->
                isThere = screenshot().colors(area).any { it.isLike(colors.statusError) }
            }
            return isThere
        }
        val before = Rect(18f, 38f, 42f, 74f)
        val seen = listOf("3", "0").map { redIn(before) { NockerlWidget("Errors", value = it, state = FAILED) } }
        assertEquals("nothing is wrong with none", listOf(true, false), seen)

        val signed =
            nockerlWidgetBody(
                """{ "kind": "rows", "rows": [{ "id": "a", "sign": "shop", "name": "A", "state": "failed" },
                    { "id": "b", "sign": "something new", "name": "B", "state": "failed" }] }""",
            )
        val (upper, lower) = Rect(18f, 40f, 42f, 112f) to Rect(18f, 114f, 42f, 188f)
        val inRows =
            listOf(upper, lower).map { area ->
                redIn(area) {
                    NockerlWidget("A", body = signed, sign = { word -> Letters("Sh").takeIf { word == "shop" } })
                }
            }
        assertEquals("a word that nobody knows leaves the place to the state", listOf(false, true), inRows)
    }

    private fun Int.isLike(other: Color): Boolean {
        val one = Color(this)
        return listOf(one.red - other.red, one.green - other.green, one.blue - other.blue).all { it in -.04f..<.04f }
    }

    private companion object {
        /** So large is one square of a page on a phone. */
        const val SQUARE = 203
    }
}
