package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Letters
import com.dizyx.nockerl.design.components.NockerlWidgetState.DONE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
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

/** The rows of a card: what a screen reader says, where the color of a state stands, and how many of them have room. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetRowsTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private val opened = mutableListOf<String>()

    /** Each is 26 high, with the least room around it. */
    private fun pictures(many: Int) = List(many) { NockerlWidgetRow("$it", "Picture ${it + 1}", state = DONE) }

    /** @param high how much room the rows have. What is free above the first one comes on top. */
    private fun shown(
        rows: List<NockerlWidgetRow>,
        high: Int? = null,
        more: Int = 0,
        opens: Boolean = false,
        fontScale: Float = 1f,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(fontScale = fontScale, content = {
        InCard(high?.plus(ABOVE)) {
            NockerlWidgetRows(
                rows = rows,
                more = more,
                onOpen = if (opens) ({ opened += it }) else null,
                contentDescription = "Rows",
            )
        }
    }, then = then)

    private val SemanticsNode.words get() = config[SemanticsProperties.ContentDescription].single()
    private val SemanticsNode.text get() = config[SemanticsProperties.Text].single().text

    private fun ComposeUiTest.placed(what: SemanticsMatcher): List<SemanticsNode> =
        onAllNodes(what).fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }

    /** Where each of the pictures is. */
    private fun ComposeUiTest.places(): List<Rect> =
        placed(hasContentDescription("Picture", substring = true)).map { it.place }

    @Test
    fun `it is a list with a name, and every row is one sentence`() {
        val rows =
            listOf(
                NockerlWidgetRow("site", "Website", state = DONE, end = "5 hours"),
                NockerlWidgetRow("mail", "Mail", says = "Two letters wait", state = WAITS),
                NockerlWidgetRow("shop", "Shop", Letters("Sh"), end = "4 min", state = FAILED),
                NockerlWidgetRow("files", "Files"),
            )
        shown(rows) {
            val said = listOf("Website, done, 5 hours", "Mail, waits, Two letters wait", "Shop, failed, 4 min", "Files")
            assertEquals(said, readingOrder())
            onNode(hasContentDescription("Rows")).assertExists()
        }
    }

    @Test
    fun `small mountains take the place of the words, and a screen reader says the name and what they show`() {
        val rows =
            listOf(
                NockerlWidgetRow("a", "Shop", Letters("Sh"), values = listOf(4, 1200, 7)),
                NockerlWidgetRow("b", "shop.example", end = "18 GB", values = listOf(5, 5, 5)),
                NockerlWidgetRow("c", "Website", Letters("We"), values = listOf(3)),
                NockerlWidgetRow("d", "Photos", Letters("Ph"), values = emptyList()),
            )
        val said =
            listOf(
                "Shop, between 4 and 1,200, 7 at the end",
                "shop.example, 18 GB, always 5",
                "Website, always 3",
                "Photos",
            )
        shown(rows) { assertEquals(said, readingOrder()) }
    }

    @Test
    fun `with large letters a name comes first, and what stands at the end is only said`() {
        val rows =
            listOf("Bookshop" to "2 hours", "Go" to "3 h").map { (it, end) ->
                NockerlWidgetRow(it, it, state = DONE, end = end)
            }
        for ((letters, isThere) in listOf(1f to true, 1.3f to true, 2f to false)) {
            shown(rows, fontScale = letters) {
                val end = onNode(hasText("2 hours"), useUnmergedTree = true).fetchSemanticsNode()
                assertEquals("letters $letters times as large", isThere, end.layoutInfo.isPlaced)
                assertEquals(listOf("Bookshop, done, 2 hours", "Go, done, 3 h"), readingOrder())
            }
        }
    }

    @Test
    fun `where the color of a state stands depends on what else is in the row`() {
        /** In front, in the name, or at the end. */
        fun redIn(row: NockerlWidgetRow): List<String> {
            val places = mutableListOf<String>()
            shown(listOf(row)) { colors ->
                val reds = setOf(colors.statusError.toArgb(), colors.onCardError.toArgb())
                val seen = screenshot()
                val high = seen.height.coerceAtMost(60).toFloat()
                val parts =
                    mapOf(
                        "sign" to Rect(0f, 0f, 24f, high),
                        "name" to Rect(34f, 0f, 80f, high),
                        "end" to Rect(100f, 0f, 171f, high),
                    )
                places += parts.filterValues { area -> seen.colors(area).any { it in reds } }.keys
            }
            return places
        }
        val row = NockerlWidgetRow("a", "Mail", state = FAILED)
        assertEquals("without a sign of its own, the row begins with it", listOf("sign", "name"), redIn(row))
        assertEquals("also with something at its end", listOf("sign", "name"), redIn(row.copy(end = "4 min")))
        val signed = row.copy(sign = Letters("Sh"))
        assertEquals("with a sign it ends with it", listOf("end"), redIn(signed))
        assertEquals("both have the color", listOf("sign", "end"), redIn(signed.copy(end = "4 min")))
        assertEquals("nothing has failed", emptyList<String>(), redIn(signed.copy(end = "4 min", state = null)))
    }

    @Test
    fun `all of a row is a button, also beside its words, and one that leads nowhere is none`() {
        val rows = pictures(3).mapIndexed { i, row -> row.copy(canOpen = i != 1) }
        shown(rows, high = 144, opens = true) {
            val (first, second, last) = places()
            assertEquals("nothing is between two of them", first.bottom, second.top, 1f)
            onRoot().performTouchInput {
                click(Offset(170f, first.bottom - 1))
                click(Offset(85f, first.bottom + 20))
                click(Offset(1f, last.top + 1))
            }
            assertEquals(listOf("0", "2"), opened)
            assertEquals(2, onAllNodes(hasClickAction()).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `as many as have room are there, and the last line says how many more there are`() {
        fun there(
            many: Int,
            high: Int? = 111,
            more: Int = 0,
        ): Pair<Int, String?> {
            var seen = 0 to null as String?
            shown(pictures(many), high, more) {
                val rows = placed(hasContentDescription("Picture", substring = true)).sortedBy { it.place.top }
                assertEquals("they are in order", List(rows.size) { "Picture ${it + 1}, done" }, rows.map { it.words })
                val line = placed(hasText("and ", substring = true)).singleOrNull()
                seen = rows.size to line?.text
            }
            return seen
        }
        assertEquals(4 to null, there(4))
        assertEquals(3 to "and 2 more", there(5))
        assertEquals(3 to "and 1,194 more", there(3, more = 1194))
        assertEquals(3 to "and 11 more", there(4, more = 10))
        assertEquals("without a height, all of them are there", 40 to null, there(40, high = null))
        assertEquals("and the line, when there are more", 9 to "and 4 more", there(9, high = null, more = 4))
        assertEquals("a high page shows all of them", 200 to null, there(200, high = 9000))
    }

    @Test
    fun `of two hundred, nobody waits for the ones that have no room`() =
        shown(pictures(200), high = 111) {
            val made = onAllNodes(hasContentDescription("Picture", substring = true)).fetchSemanticsNodes()
            assertEquals(3 to 24, places().size to made.size)
            assertTrue("and 197 more" in readingOrder())
        }

    @Test
    fun `the free room is the same between all of them, and only a few begin at the top of a high card`() {
        fun middles(
            many: Int,
            high: Int,
        ): List<Float> {
            lateinit var all: List<Float>
            shown(pictures(many), high) { all = places().map { it.center.y - ABOVE } }
            return all
        }
        // 111 - 2 * 26 is 59, and a third of it stands above, between and below them.
        middles(2, 111).zip(listOf(32.7f, 78.3f)).forEach { (is_, should) -> assertEquals(should, is_, 1f) }
        assertEquals(listOf(26f, 70f, 114f, 158f), middles(4, 328))
        val five = middles(5, 328)
        assertEquals("five share all of it", five[0], 328 - five[4], 1f)
    }

    @Test
    fun `when its card gets lower or higher, the list does so, too`() {
        val high = mutableIntStateOf(111)
        showInChat(content = { InCard(high.intValue + ABOVE) { NockerlWidgetRows(pictures(200)) } }) {
            assertEquals(3, places().size)
            high.intValue = 900
            waitForIdle()
            assertEquals("33 and their line are 878 high", 33, places().size)
            assertTrue("and 167 more" in readingOrder())
            high.intValue = 60
            waitForIdle()
            assertEquals(1, places().size)
        }
    }

    @Test
    fun `the keyboard goes from row to row, and never to one that has no room`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        shown(pictures(24), high = 111, opens = true) {
            val seen =
                List(5) {
                    onRoot().performKeyInput { pressKey(Key.Tab) }
                    waitForIdle()
                    onAllNodes(isFocused()).fetchSemanticsNodes().singleOrNull()?.words
                }
            assertEquals(
                listOf("Picture 1, done", "Picture 2, done", "Picture 3, done"),
                seen.filterNotNull().distinct(),
            )
            onAllNodes(isFocused())[0].performKeyInput { pressKey(Key.Enter) }
            assertEquals(1, opened.size)
        }
    }

    @Test
    fun `a row that leads to another website says so, and only when it opens`() {
        val rows =
            listOf(
                NockerlWidgetRow("a", "Garden", external = true),
                NockerlWidgetRow("b", "Pond", end = "4 min", external = true),
            )
        // Without anything that opens, there is no other page.
        shown(rows) { assertEquals(listOf("Garden", "Pond, 4 min"), readingOrder()) }
        shown(rows, opens = true) {
            val said = listOf("Garden, leads to another website", "Pond, 4 min, leads to another website")
            assertEquals(said, readingOrder())
        }
    }

    @Test
    fun `the sign of a row that leads out stands behind its name, and the name gives way`() {
        /** How wide the name is, and where the ink of the row ends. */
        fun seen(
            name: String,
            external: Boolean,
        ): Pair<Float, Int> {
            var its = 0f to 0
            shown(listOf(NockerlWidgetRow("a", name, external = external)), opens = true) { colors ->
                val word = onNode(hasText(name), useUnmergedTree = true).fetchSemanticsNode().place
                val all = screenshot()
                val ground = colors.chatBg.toArgb()
                // How far to the right there is something to see.
                var end = 0
                for (x in 0..170) {
                    if (all.colors(Rect(x.toFloat(), word.top, x + 1f, word.bottom)).any { it != ground }) end = x
                }
                its = word.width to end
            }
            return its
        }
        val (wideWithout, shortWithout) = seen("Garden", false)
        val (wideWith, shortWith) = seen("Garden", true)
        assertEquals("the name is as wide as before", wideWithout, wideWith, 0.5f)
        // The sign is 14 wide, and 7 of room stands between it and the name.
        assertTrue("the sign stands behind the name", shortWith - shortWithout in 15..24)
        val long = "The heating of the greenhouse in winter, and a second sensor"
        val (wideLong, longWith) = seen(long, true)
        val (wideLongWithout, _) = seen(long, false)
        assertTrue("the name gives way to the sign", wideLong < wideLongWithout - 20f)
        assertTrue("and the sign is there, at the end of the row", longWith in 168..171)
    }

    private companion object {
        /** Free above the first row. */
        const val ABOVE = 6
    }
}
