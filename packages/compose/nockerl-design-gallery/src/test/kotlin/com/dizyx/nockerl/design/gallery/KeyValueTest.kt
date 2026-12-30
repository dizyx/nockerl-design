package com.dizyx.nockerl.design.gallery

import android.content.ClipData
import android.content.ClipboardManager
import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.ALIGNED
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.AUTO
import com.dizyx.nockerl.design.components.NockerlKeyValueLayout.STACKED
import com.dizyx.nockerl.design.components.NockerlKeyValueSize
import com.dizyx.nockerl.design.components.NockerlKeyValueSize.COMPACT
import com.dizyx.nockerl.design.components.NockerlKeyValueSize.REGULAR
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** Facts about one thing: what stands there, where, and what can be copied. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class KeyValueTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `every value stands there exactly as it is`() {
        val values =
            listOf(
                null to "Not set",
                "" to "Empty",
                "  two   spaces " to "  two   spaces ",
                false to "false",
                0 to "0",
                listOf("docs.astro.build", "nodejs.org") to "docs.astro.build, nodejs.org",
                arrayOf<Any?>(1, null, true) to "1, null, true",
                emptyList<String>() to "Empty",
                "a\u202Eb" to "a invisible character U+202E b",
                "one\n two" to "one\n two",
            )
        for (mono in listOf(false, true)) {
            showInChat(content = {
                NockerlKeyValue(values.map { (value, _) -> NockerlKeyValueItem("name", value, mono) })
            }) {
                val shown = onAllNodes(hasText("name")).fetchSemanticsNodes().sortedBy { it.place.top }
                val expected = values.map { (_, text) -> listOf("name", text) }
                assertEquals(expected, shown.map { fact -> fact.config[SemanticsProperties.Text].map { it.text } })
            }
        }
    }

    @Test
    fun `what somebody may want to copy has a button for it`() {
        val long = "This text has more than eighty letters, and so many that nobody wants to write it down again."
        val items =
            listOf(
                NockerlKeyValueItem("short", "Large 2.1"),
                NockerlKeyValueItem("long", long),
                NockerlKeyValueItem("id", "sess_3k", mono = true),
                NockerlKeyValueItem("number", 42, mono = true),
                NockerlKeyValueItem("tokens", "128,420 in", mono = true, copyText = "128420"),
                NockerlKeyValueItem("own", "Ada", copyText = "ada@example.com"),
                NockerlKeyValueItem("badge", copyText = "running") { Text("Running") },
                NockerlKeyValueItem("empty", "", mono = true, copyText = "x"),
                NockerlKeyValueItem("nothing", mono = true, copyText = "x"),
            )
        val expected =
            mapOf(
                "long" to long,
                "id" to "sess_3k",
                "number" to "42",
                "tokens" to "128420",
                "own" to "ada@example.com",
                "badge" to "running",
            )
        // In a card, there is only one where somebody has asked for it.
        showInChat(content = { NockerlKeyValue(items, size = COMPACT) }) {
            assertEquals(listOf("tokens", "own", "badge").map { "Copy $it" }, copyButtons())
        }
        showInChat(content = { NockerlKeyValue(items) }) {
            assertEquals(expected.keys.map { "Copy $it" }, copyButtons())
            for ((label, text) in expected) {
                onNodeWithContentDescription("Copy $label").performClick()
                waitForIdle()
                assertEquals(label, text, "${clipboard.primaryClip?.getItemAt(0)?.text}")
            }
        }
        val boxes = listOf(NockerlKeyValueItem("script", "a\nb"), NockerlKeyValueItem("x", "c\nd", copyText = "e"))
        showInChat(content = { NockerlKeyValue(boxes) }) {
            // Several lines have the button of their box. It is called "Copied" for a moment, so the last one is first.
            for ((index, text) in listOf(1 to "e", 0 to "a\nb")) {
                onAllNodes(hasContentDescription("Copy code"))[index].performClick()
                waitForIdle()
                assertEquals(text, "${clipboard.primaryClip?.getItemAt(0)?.text}")
            }
        }
    }

    @Test
    fun `in a card, the labels are as wide as the widest of them, and 96 at most`() {
        val labels = listOf("a", "file_path", "limit")
        val wide = "a very long label that has to break somewhere"
        val names = mapOf(labels to null, labels + wide to 96f, labels + "a\u202Eb" to 96f)
        for ((all, most) in names) {
            show(COMPACT, ALIGNED, 411, *all.map { NockerlKeyValueItem(it, "one") }.toTypedArray()) {
                val values = onAllNodes(hasText("one"), useUnmergedTree = true).fetchSemanticsNodes()
                val widest = most ?: text("file_path").place.width
                assertEquals("$all", setOf(widest + 16), values.map { it.place.left }.toSet())
            }
        }
    }

    @Test
    fun `the label stands beside its value, and above it when there is little room`() {
        val cases =
            listOf(
                Triple(AUTO, 359, true),
                Triple(AUTO, 360, false),
                Triple(ALIGNED, 200, false),
                Triple(STACKED, 411, true),
            )
        for ((layout, width, isStacked) in cases) {
            for (size in NockerlKeyValueSize.entries) {
                show(size, layout, width, NockerlKeyValueItem("a", "one"), NockerlKeyValueItem("b", "two")) {
                    val (label, value, next) = listOf("a", "one", "b").map { text(it).place }
                    // In a card, the labels are only as wide as the widest of them.
                    val widest = listOf(label, next).maxOf { it.width }
                    val (side, line, column) = if (size == REGULAR) Triple(16f, 20f, 112f) else Triple(0f, 18f, widest)
                    val top = if (size == REGULAR) 12f else 0f
                    val between =
                        when {
                            size == REGULAR -> 12f + 1 + 12
                            isStacked -> 8f
                            else -> 4f
                        }
                    val where = "$layout, $width, $size"
                    assertEquals("$where, label", side, label.left)
                    assertEquals("$where, value", if (isStacked) side else side + column + 16, value.left)
                    val valueTop = if (isStacked) top + line + 2 else top
                    assertEquals("$where, value from the top", valueTop, value.top)
                    // The letters of the label may stand up to a pixel lower, to be on the line of the value.
                    val nextTop = valueTop + line + between
                    assertTrue("$where, next: ${next.top}, not $nextTop", next.top - nextTop in 0f..2f)
                }
            }
        }
    }

    @Test
    fun `above its value, a label is a small heading in capitals, and a screen reader says the normal word`() {
        val cases =
            listOf(
                Triple(REGULAR to AUTO, 359, true),
                Triple(REGULAR to AUTO, 360, false),
                Triple(REGULAR to STACKED, 411, true),
                Triple(REGULAR to ALIGNED, 200, false),
                Triple(COMPACT to AUTO, 300, false),
                Triple(COMPACT to STACKED, 411, false),
            )
        for ((kind, width, isHeading) in cases) {
            val (size, layout) = kind
            showInChat(content = {
                Column(Modifier.requiredWidth(411.dp)) {
                    Box(Modifier.width(width.dp)) {
                        NockerlKeyValue(listOf(NockerlKeyValueItem("Status", "one")), size = size, layout = layout)
                    }
                    val small = MaterialTheme.typography.bodySmall
                    val weight = if (size == COMPACT) FontWeight.Light else FontWeight.Normal
                    val style = if (isHeading) small.copy(fontSize = 10.sp) else small
                    Text(
                        text = if (isHeading) "STATUS" else "Status",
                        modifier = Modifier.testTag(TAG),
                        color = LocalNockerlColors.current.onCardMuted,
                        style = style.copy(fontWeight = weight),
                    )
                }
            }) { colors ->
                val picture = screenshot()
                val (label, same) = text("Status").place to onNodeWithTag(TAG).fetchSemanticsNode().place
                assertEquals("$kind, $width", same.width, label.width)
                assertEquals("$kind, $width", picture.inkRows(same, colors), picture.inkRows(label, colors))
                val said = onNode(hasText("one")).fetchSemanticsNode()
                assertEquals(listOf("Status", "one"), said.config[SemanticsProperties.Text].map { it.text })
            }
        }
    }

    /** The rows with letters, each as the places of its pixels that are not the ground. */
    private fun Bitmap.inkRows(
        area: Rect,
        colors: NockerlColors,
    ): List<List<Int>> =
        colors(area)
            .chunked(area.width.toInt())
            .map { row -> row.indices.filter { contrast(Color(row[it]), colors.chatBg) > 2f } }
            .filter { it.isNotEmpty() }

    @Test
    fun `a code box has more room, and a label stands on the first line of its value`() {
        show(COMPACT, ALIGNED, 411, NockerlKeyValueItem("a", "one"), BOX, NockerlKeyValueItem("b", "two")) {
            val (first, box, last) = listOf("one", "x\ny", "two").map { text(it).place }
            // 8 to a box instead of 4. Its first line begins 9 below its edge, and there are 8 below the last one.
            assertEquals(listOf(first.bottom + 8 + 9, box.bottom + 9 + 8), listOf(box.top, last.top))
        }
        show(COMPACT, STACKED, 411, BOX) {
            assertEquals("4 above it, and not 2", text("script").place.bottom + 4 + 9, text("x\ny").place.top)
        }
        show(REGULAR, ALIGNED, 411, NockerlKeyValueItem("picture") { Box(Modifier.size(40.dp).testTag(TAG)) }) {
            val picture = onNodeWithTag(TAG, useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("in the middle of something without letters", picture.center.y, text("picture").place.center.y)
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `the letters of a label and of its value stand on one line`() {
        for (size in NockerlKeyValueSize.entries) {
            val values =
                listOf(
                    NockerlKeyValueItem("words", "one"),
                    NockerlKeyValueItem("mono", "two", mono = true),
                    NockerlKeyValueItem("box", "x\nx"),
                    NockerlKeyValueItem("mark") { NockerlBadge("Done", NockerlBadgeTone.SUCCESS) },
                )
            for (value in values) {
                showInChat(density = 4f, content = { NockerlKeyValue(listOf(value), size = size, layout = ALIGNED) }) {
                    val picture = screenshot()
                    val label = text(value.label).place
                    val words = onAllNodes(LAID_OUT, useUnmergedTree = true).fetchSemanticsNodes().single()
                    val feet = words.place.top + words.lines.firstBaseline
                    // None of these labels has a letter that reaches below the line.
                    val rows = picture.colors(label).chunked(label.width.toInt())
                    val lowest = label.top + rows.indexOfLast { row -> row.toSet().size > 1 } + 1
                    // Round letters like the "o" reach a little below it.
                    assertTrue("$size, ${value.label}: $lowest and $feet", lowest - feet in 0f..1f)
                }
            }
        }
    }

    @Test
    fun `a long text is cut after some lines, and a tap shows all of it`() {
        turnScreenReaderOn()
        var width by mutableIntStateOf(300)
        val long = "word ".repeat(100).trim()
        for (most in listOf(2, 4)) {
            width = 300
            showInChat(content = {
                Box(Modifier.requiredWidth(width.dp)) {
                    NockerlKeyValue(listOf(NockerlKeyValueItem("prompt", long)), layout = STACKED, maxLines = most)
                }
            }) {
                assertEquals(listOf(most, "Collapsed"), listOf(text(long).lines.lineCount, button("Show all").state()))
                button("Show all").performClick()
                waitForIdle()
                val all = text(long).lines
                assertTrue("${all.lineCount}", all.lineCount > 4 && !all.hasVisualOverflow)
                assertEquals("Expanded", button("Show less").state())
                button("Show less").performClick()
                waitForIdle()
                assertEquals(most, text(long).lines.lineCount)
                width = 411 * 5
                waitForIdle()
                assertEquals("with more room, all of it is there", 2, text(long).lines.lineCount)
                assertEquals(listOf("prompt, $long", "Copy prompt"), readingOrder())
            }
        }
        show(COMPACT, STACKED, 411, NockerlKeyValueItem("script", "x\n".repeat(9) + "x")) {
            onNode(hasText("Show all 10 lines")).assertExists()
        }
        for (words in listOf("a word or two", "a longer text than that, for which there is room in four lines")) {
            show(COMPACT, STACKED, 411, NockerlKeyValueItem("short", words)) {
                assertEquals(listOf("short, $words"), readingOrder())
            }
        }
    }

    @Test
    fun `a very long text is not laid out while it is closed, and still says that there is more`() {
        // Thousands of letters that nobody sees are one small label, so everything before the end has room in one line.
        for (long in listOf("word ".repeat(20_000) + "end", "a" + "\u200B".repeat(20_000) + "end")) {
            show(COMPACT, STACKED, 411, NockerlKeyValueItem("prompt", long)) {
                fun text(): String =
                    onNode(hasText("prompt"))
                        .fetchSemanticsNode()
                        .config[SemanticsProperties.Text]
                        .last()
                        .text
                assertTrue(text().length <= 4 * 2_000 && !text().endsWith("end"))
                button("Show all").performClick()
                waitForIdle()
                assertTrue(text().endsWith("end"))
            }
        }
    }

    @Test
    fun `when a long text closes, its button stays below the finger`() {
        val long = "word ".repeat(3_000)
        for (isChat in listOf(false, true)) {
            val list = LazyListState()
            showInChat(content = {
                LazyColumn(Modifier.height(891.dp), list, reverseLayout = isChat) {
                    items(20) { Text("before $it", Modifier.height(100.dp)) }
                    item { NockerlKeyValue(listOf(NockerlKeyValueItem("prompt", long))) }
                    items(20) { Text("after $it", Modifier.height(100.dp)) }
                }
            }) {
                fun goTo(offset: Int) {
                    runOnIdle { runBlocking { list.scrollToItem(20, offset) } }
                    waitForIdle()
                }
                goTo(-300)
                button("Show all").performClick()
                waitForIdle()
                val high = list.layoutInfo.visibleItemsInfo.maxOf { it.size }
                goTo(if (isChat) -300 else high - 500)
                val before = button("Show less").fetchSemanticsNode().place.top
                button("Show less").performClick()
                waitForIdle()
                assertEquals("chat: $isChat", before, button("Show all").fetchSemanticsNode().place.top)
            }
        }
    }

    @Test
    fun `a long name breaks between its words, and is said in one piece`() {
        val (long, first) = "dangerouslyDisableSandbox" to "dangerously"
        show(COMPACT, ALIGNED, 411, NockerlKeyValueItem(long, true), NockerlKeyValueItem(first, true)) {
            onNode(hasText(long) and hasText("true")).assertExists()
            val picture = screenshot()
            // Its first line ends where the first word does, and has no letter of the next one.
            val ends =
                listOf(long, first).map { label ->
                    val line = Rect(text(label).place.topLeft, Size(96f, 16f))
                    val rows = picture.colors(line).chunked(96)
                    rows.maxOf { row -> row.indexOfLast { it != rows[0][0] } }
                }
            assertEquals(ends[1], ends[0])
        }
    }

    @Test
    fun `a screen reader says a label with its value, and then the buttons`() {
        turnScreenReaderOn()
        val long = "word ".repeat(100).trim()
        val items =
            listOf(
                NockerlKeyValueItem("Model", "Large 2.1"),
                NockerlKeyValueItem("newString", "a", mono = true),
                NockerlKeyValueItem("prompt", long),
                NockerlKeyValueItem("Status") { NockerlBadge("Running", NockerlBadgeTone.SUCCESS) },
            )
        showInChat(content = { NockerlKeyValue(items) }) {
            val expected =
                listOf(
                    "Model, Large 2.1",
                    "newString, a",
                    "Copy newString",
                    "prompt, $long",
                    "Copy prompt",
                    "Show all: prompt",
                    "Status, Running",
                )
            assertEquals(expected, readingOrder())
        }
    }

    @Test
    fun `a finger hits both buttons on 48 dp`() {
        val long = "word ".repeat(100).trim()
        val prompt = NockerlKeyValueItem("prompt", long, copyText = long)
        for (away in listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))) {
            show(COMPACT, STACKED, 387, NockerlKeyValueItem("a", "above"), prompt) {
                onNodeWithContentDescription("Copy prompt").performTouchInput { click(center + away) }
                waitForIdle()
                onNodeWithContentDescription("Copied").assertExists()
                button("Show all").performTouchInput { click(center + away) }
                waitForIdle()
                button("Show less").assertExists()
            }
        }
    }

    @Test
    fun `in a card, the copy signs of a list stand in one line with the ones of the code boxes around it`() {
        val facts =
            listOf("one line", "one\nand another").map {
                NockerlKeyValueItem(it.take(3), it, mono = true, copyText = it)
            }
        showInChat(content = {
            Column(Modifier.width(300.dp)) {
                NockerlCodeBlock("make test", filename = "Command")
                NockerlKeyValue(facts, size = COMPACT)
                NockerlCodeBlock("All green.", filename = "Output")
            }
        }) {
            val buttons = onAllNodes(hasContentDescription("Copy ", substring = true) and IS_BUTTON)
            val (command, line, box, output) = buttons.fetchSemanticsNodes().map { it.place.center.x }
            assertEquals("the ones in the list", box, line, 0f)
            // The signs in a normal box are 2 larger, and stand 1 further in.
            assertEquals("above it", command, line, 2f)
            assertEquals("below it", output, line, 2f)
        }
    }

    @Test
    fun `where copy signs are close to each other, the one that is nearest to the finger copies`() {
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        // The third one stands in a box, which has a sign of its own.
        val values = listOf("/a/b.txt", "compose", "one\ntwo", "quick", "main")
        val facts = values.mapIndexed { i, it -> NockerlKeyValueItem("fact $i", it, mono = true, copyText = it) }
        show(COMPACT, ALIGNED, 387, *facts.toTypedArray()) {
            val buttons = onAllNodes(hasContentDescription("Copy ", substring = true) and IS_BUTTON)
            val signs = buttons.fetchSemanticsNodes().map { it.place.center }.sortedBy { it.y }
            assertEquals("$signs", values.size, signs.size)
            assertEquals("22 from one to the next", 22f, signs[1].y - signs[0].y, 0f)
            for (y in signs.first().y.toInt() - 20..signs.last().y.toInt() + 20) {
                val far = signs.map { abs(it.y - y) }
                val (nearest, second) = far.sorted()
                // Half way between two of them, both are right.
                if (second - nearest <= 2) continue
                clipboard.setPrimaryClip(ClipData.newPlainText("", "nothing"))
                onRoot().performTouchInput { click(Offset(signs.first().x, y.toFloat())) }
                waitForIdle()
                val copied =
                    clipboard.primaryClip
                        ?.getItemAt(0)
                        ?.text
                        .toString()
                assertEquals("at $y of ${signs.map { it.y }}", values[far.indexOf(nearest)], copied)
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `labels, values and buttons can be read`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = {
                NockerlCard {
                    NockerlKeyValue(
                        listOf(
                            NockerlKeyValueItem("label", "sess_3k", mono = true),
                            NockerlKeyValueItem("prompt", "word ".repeat(100)),
                            NockerlKeyValueItem("model"),
                        ),
                    )
                }
            }) {
                val picture = screenshot()
                val areas =
                    listOf("label", "sess_3k", "prompt", "Not set").associateWith { text(it).place to 4.5f } +
                        ("copy" to (onNodeWithContentDescription("Copy label").fetchSemanticsNode().place to 3f))
                for ((what, area) in areas) {
                    val contrast = picture.contrastIn(area.first)
                    if (contrast < area.second) tooWeak += "$mode, $what: %.2f".format(contrast)
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    private fun show(
        size: NockerlKeyValueSize,
        layout: NockerlKeyValueLayout,
        width: Int,
        vararg items: NockerlKeyValueItem,
        then: ComposeUiTest.() -> Unit,
    ) {
        val list: @Composable () -> Unit = {
            Box(Modifier.width(width.dp)) { NockerlKeyValue(items.toList(), size = size, layout = layout) }
        }
        showInChat(content = list) { then() }
    }

    /** A single text, and not the whole fact that it is a part of. */
    private fun ComposeUiTest.text(words: String): SemanticsNode =
        onAllNodes(hasText(words), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .first { it.config.getOrNull(SemanticsProperties.Text)?.size == 1 }

    private fun ComposeUiTest.copyButtons(): List<String> =
        onAllNodes(hasContentDescription("Copy ", substring = true))
            .fetchSemanticsNodes()
            .sortedBy { it.place.top }
            .map { it.config[SemanticsProperties.ContentDescription].single() }

    private fun ComposeUiTest.button(words: String): SemanticsNodeInteraction =
        onNode(hasContentDescription(words, substring = true) and IS_BUTTON)

    private fun SemanticsNodeInteraction.state(): String? =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    private companion object {
        const val TAG = "picture"
        val IS_BUTTON = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)
        val LAID_OUT = SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult)
        val BOX = NockerlKeyValueItem("script", "x\ny")
    }
}
