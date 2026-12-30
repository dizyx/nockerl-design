package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.width
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCheckbox
import com.dizyx.nockerl.design.components.NockerlCheckboxSize
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProseHeading
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseQuote
import com.dizyx.nockerl.design.components.NockerlProseStyle
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseTask
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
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

/**
 * How a formatted text looks: what can be read, where the boxes behind code are, how wide a table is,
 * and what stays where it is while the text is being written. The screen is 411 by 891 dp.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class ProseTest {
    private var pieces by mutableIntStateOf(0)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `everything in a text can be read, wherever the text is`() {
        val grounds: Map<String, @Composable (@Composable () -> Unit) -> Unit> =
            mapOf(
                "reply" to { NockerlMessage(from = AGENT) { it() } },
                "user" to { NockerlMessage(from = USER) { it() } },
                SOMEWHERE_ELSE to { NockerlMessage(from = OTHER) { it() } },
                "quote" to { NockerlMessage(from = AGENT) { NockerlProseQuote { it() } } },
                "page" to { Column(Modifier.background(LocalNockerlColors.current.canvas)) { it() } },
            )
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for ((ground, on) in grounds) {
                showInChat(mode, density = 4f, content = { on { Kinds() } }) {
                    if (ground == SOMEWHERE_ELSE) onNodeWithContentDescription("Show all").performClick()
                    waitForIdle()
                    val picture = screenshot()
                    for (kind in KINDS) {
                        val contrast = picture.contrastIn(text(kind).letters)
                        if (contrast < 4.5f) tooWeak += "$mode, $ground, $kind: %.2f".format(contrast)
                    }
                    // A full box, and the edge of an empty one, beside the ground at the left.
                    for ((task, inside) in listOf("Done" to 3 * 4, "Not done" to 1)) {
                        val box = sign(task).place
                        val (away, on) =
                            listOf(-2 * 4, inside).map {
                                Color(picture.getPixel(box.left.toInt() + it, box.center.y.toInt()))
                            }
                        val contrast = contrast(away, on)
                        if (contrast < 3f) tooWeak += "$mode, $ground, a box, $task: %.2f".format(contrast)
                    }
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `everything in a table can be read, also in its first row`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = {
                NockerlMessage(from = AGENT) {
                    val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                    val link = prose.asLink("code link", prose::asCode)
                    val cells = listOf(AnnotatedString("words"), prose.asLink("link"), prose.asCode("code"), link)
                    NockerlProseTable(cells, listOf(cells.map { it + AnnotatedString(" ") }), style = prose)
                }
            }) {
                val picture = screenshot()
                for (kind in listOf("words", "link", "code", "code link").flatMap { listOf(it, "$it ") }) {
                    val contrast = picture.contrastIn(text(kind).letters)
                    if (contrast < 4.5f) tooWeak += "$mode, '$kind': %.2f".format(contrast)
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `code in a link is cyan like the link, and in gray words it is gray`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = { NockerlMessage(from = AGENT) { Kinds() } }) {
                val picture = screenshot()
                val inks = KINDS.associateWith { picture.groundAndInk(text(it).letters).second }
                for (link in listOf("link", "code link")) {
                    val ink = inks.getValue(link)
                    assertTrue("$mode, $link is $ink", ink.blue - ink.red > 0.2f)
                }
                for (gray in listOf("deleted code", "finished code")) {
                    val away = contrast(inks.getValue("code"), inks.getValue(gray))
                    assertTrue("$mode, $gray, away from the full ink: $away", away > 1.3f)
                }
            }
        }
    }

    @Test
    fun `the box behind code has the same room at both sides, and a normal space to the words`() {
        for (scale in listOf(1f, 2f)) {
            showInChat(density = 4f, fontScale = scale, content = { Sentence("on ", "nnn", " no") }) {
                val box = boxIn("on nnn no")
                val inside = listOf(box.ink.first - box.sides.first, box.sides.last - box.ink.last)
                val outside = listOf(box.sides.first - box.before, box.after - box.sides.last)
                for ((where, room) in listOf("inside" to inside, "outside" to outside)) {
                    val inDp = room.map { it / (4 * scale) }
                    assertEquals("$scale, $where, at both sides", inDp[0], inDp[1], 0.8f)
                    assertTrue("$scale, $where: $inDp", inDp.all { it in 2.5f..5f })
                }
            }
        }
    }

    @Test
    fun `brackets, quote marks and commas don't stand on the box behind code`() {
        for ((left, right) in listOf("(" to ")", "\"" to "\"", "[" to ",", ":" to ".")) {
            showInChat(density = 4f, content = { Sentence("n$left", "nnn", "${right}n") }) {
                val box = boxIn("n${left}nnn${right}n")
                assertTrue("$left $box", box.before < box.sides.first)
                assertTrue("$right $box", box.after > box.sides.last)
            }
        }
    }

    @Test
    fun `at the start of a text, the box begins where the text begins`() =
        showInChat(density = 4f, content = { Box(Modifier.padding(start = 10.dp)) { Sentence("", "nnn", " no") } }) {
            assertEquals(text("nnn no").place.left, boxIn("nnn no").sides.first.toFloat(), 1f)
        }

    @Test
    fun `code that breaks has a box in each of its rows, and the rows don't touch`() =
        showInChat(density = 4f, content = {
            Box(Modifier.width(200.dp)) { Sentence("See ", "packages/compose/nockerl-design-components/src/main", ".") }
        }) { colors ->
            val picture = screenshot()
            val lines = text("See packages/compose/nockerl-design-components/src/main.").lines
            assertTrue("it breaks", lines.lineCount > 2)
            for (line in 1 until lines.lineCount) {
                // Between the first two letters of the row, where the box is without any ink.
                val beside = lines.getBoundingBox(lines.getLineStart(line)).right.toInt()
                val (top, bottom) = lines.getLineTop(line).toInt() to lines.getLineBottom(line).toInt()
                val column = (top until bottom).map { picture.getPixel(beside, it) }
                val ground = colors.chatBg.toArgb()
                assertEquals("above row $line", ground, column.first())
                assertEquals("below row $line", ground, column.last())
                assertEquals("in row $line", wash(colors.chatBg, colors.onCanvas), column[column.size / 4], 2)
            }
        }

    @Test
    fun `while a text is being written, nothing moves that is there already`() {
        val words = "Run `bun` and then look at `packages/compose/src/main` and at `backoff.ts` once more".split(" ")
        for (first in listOf(0, 1)) {
            pieces = 1
            showInChat(density = 4f, content = {
                NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(TAG)) {
                    NockerlProseText(nockerlProseStyle().withCode(words.drop(first).take(pieces).joinToString(" ")))
                }
            }) {
                val seen =
                    (1..words.size - first).map { count ->
                        pieces = count
                        waitForIdle()
                        val written = words.subList(first, first + count).joinToString(" ")
                        val node = text(written.replace("`", ""))
                        val start = node.lines.run { getBoundingBox(0).left to getLineTop(0) }
                        Triple(tagged().width, node.place.topLeft, start)
                    }
                assertEquals("starts with code: ${first == 1}", 1, seen.toSet().size)
            }
        }
    }

    @Test
    fun `the words of all points begin at the same place, and their numbers end at the same one`() {
        val marks = listOf("9.", "10.", "99.")
        for (density in NockerlProseDensity.entries) {
            for (scale in listOf(1f, 2f)) {
                showInChat(density = 4f, fontScale = scale, content = { Points(density, marks + "•") }) {
                    val starts = (marks + "•").map { text("after $it").place.left }
                    assertEquals("$density, $scale", 1, starts.toSet().size)
                    val ends = marks.map { text(it).letters.right }
                    assertEquals("$density, $scale: $ends", ends.max(), ends.min(), 1f)
                }
            }
        }
    }

    @Test
    fun `the words of a list begin at 28, and a dot and a number end where the web ends them`() {
        for ((density, letters) in listOf(NockerlProseDensity.COMPACT to 14f, NockerlProseDensity.COMFORTABLE to 16f)) {
            showInChat(density = 4f, content = { Points(density, listOf("•", "9.")) }) {
                val start = tagged().left / 4 + 12
                val (point, words) = listOf("•", "9.").map { text("after $it").place }
                assertEquals("$density", listOf(start + 28, start + 28), listOf(point.left / 4, words.left / 4))
                val number = text("9.")
                assertEquals("$density, one space", 4 + 0.2f * letters, (words.left - number.place.right) / 4, 0.3f)
                val look = number.lines.layoutInput.style
                assertEquals(listOf(400, "tnum"), listOf(look.fontWeight?.weight, look.fontFeatureSettings))
                // The dot has no words. It takes 0.32 of a letter, and two spaces are behind it.
                val picture = screenshot()
                val beside = Rect(point.left - 24 * 4, point.top, point.left, point.bottom)
                val ground = picture.groundAndInk(beside).first
                val row = picture.colors(beside).chunked(24 * 4)
                val dot = (0 until 24 * 4).filter { x -> row.any { contrast(Color(it[x]), ground) > 2f } }
                assertEquals("$density, a dot", 4 + (0.43f + 0.16f) * letters, 24 - dot.average().toFloat() / 4, 0.4f)
            }
        }
    }

    @Test
    fun `the box of a task is a small checkbox where a number stands, and its words begin where all others do`() {
        for (density in NockerlProseDensity.entries) {
            for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
                showInChat(mode, density = 4f, content = {
                    NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(TAG)) {
                        val prose = nockerlProseStyle(density)
                        NockerlProsePoint("1.", style = prose) { Text("a point", style = prose.text) }
                        for (done in listOf(true, false)) {
                            NockerlProseTask(done, style = prose) { Text("is $done", style = prose.text) }
                            val state = ToggleableState(done)
                            NockerlCheckbox(state, null, Modifier.testTag("$done"), size = NockerlCheckboxSize.SM)
                        }
                    }
                }) { colors ->
                    val picture = screenshot()
                    val start = tagged().left / 4 + 12
                    for (done in listOf(true, false)) {
                        val box = sign(if (done) "Done" else "Not done").place
                        val (left, width, height) = listOf(box.left, box.width, box.height).map { it / 4 }
                        assertEquals(listOf(start + 4, 16f, 16f), listOf(left, width, height))
                        assertEquals("8 behind it", start + 28, text("is $done").place.left / 4)
                        assertEquals("as in another list", text("a point").place.left, text("is $done").place.left)
                        val other = onNodeWithTag("$done").fetchSemanticsNode().place.topLeft
                        // Without the round corners, where the ground shines through. The check of a checkbox is
                        // larger, so of a full one only the upper edge is compared. The edge of an empty one is as
                        // gray as the numbers of a list.
                        val inside = if (done) Rect(8f, 0f, 56f, 12f) else Rect(8f, 8f, 56f, 56f)
                        val (one, two) = listOf(box.topLeft, other).map { picture.colors(inside.translate(it)) }
                        for ((a, b) in one.zip(two)) assertEquals("$mode, $done", a, b, steps = 2)
                        if (!done) {
                            val edge = picture.getPixel(box.left.toInt() + 1, box.center.y.toInt())
                            val gray = colors.onCardMuted.compositeOver(colors.cardSurface1).toArgb()
                            assertEquals("$mode, its edge", gray, edge, steps = 12)
                            continue
                        }
                        // The check is 8 by 5.5, with a line of 1.5 around that.
                        val rows = picture.colors(box.deflate(2 * 4f)).chunked(12 * 4)
                        val isInk = { pixel: Int -> contrast(Color(pixel), colors.accentPrimary) > 2.5f }
                        val columns = (0 until 12 * 4).filter { x -> rows.any { isInk(it[x]) } }
                        assertEquals("$mode, wide", 9.5f, (columns.last() - columns.first() + 1) / 4f, 0.5f)
                        assertEquals("$mode, high", 7f, rows.count { it.any(isInk) } / 4f, 0.5f)
                    }
                }
            }
        }
    }

    @Test
    fun `what is done is struck out, also code and links in it, but not a list below it`() {
        val both = TextDecoration.combine(listOf(TextDecoration.Underline, TextDecoration.LineThrough))
        showInChat(density = 4f, content = {
            NockerlMessage(from = AGENT) {
                val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                NockerlProseTask(done = true, style = prose) {
                    Text("words")
                    // Also when an app names the style, as a parser does.
                    NockerlProseText(prose.asCode("code"), style = prose.text)
                    NockerlProseText(prose.asLink("link"), style = prose.text)
                    val point = AnnotatedString("point")
                    NockerlProsePoint("•", style = prose) { NockerlProseText(point, style = prose.text) }
                    NockerlProseTask(done = false, style = prose) { Text("to do") }
                    NockerlProseTask(done = true, style = prose) { Text("done, too") }
                }
                val open = prose.asLink("open")
                NockerlProseTask(done = false, style = prose) { NockerlProseText(open, style = prose.text) }
            }
        }) {
            fun shown(words: String) = text(words).lines.layoutInput

            fun line(words: String) = shown(words).style.textDecoration ?: TextDecoration.None

            fun ofLink(words: String): TextDecoration? {
                val link = shown(words).text.run { getLinkAnnotations(0, length) }.single()
                val styles = link.item.styles
                return styles?.style?.textDecoration
            }
            for (words in listOf("words", "code", "link", "done, too")) {
                assertEquals(words, TextDecoration.LineThrough, line(words))
            }
            for (words in listOf("point", "to do", "open")) assertEquals(words, TextDecoration.None, line(words))
            assertEquals(listOf(both, TextDecoration.Underline), listOf("link", "open").map(::ofLink))
        }
    }

    @Test
    fun `a heading has one weight, and a screen reader can jump to it`() {
        showInChat(density = 4f, content = {
            NockerlMessage(from = AGENT) {
                val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                val words =
                    buildAnnotatedString {
                        withStyle(prose.strong) { append("All of it, ") }
                        append(prose.asLink("a link"))
                        append(prose.asCode(" code"))
                    }
                for (level in 1..6) NockerlProseHeading(words, level, style = prose)
            }
        }) {
            val headings = onAllNodes(isHeading(), useUnmergedTree = true).fetchSemanticsNodes()
            val shown = headings.map { it.lines.layoutInput }
            assertEquals(listOf(200, 200, 300, 500, 500, 500), shown.map { it.style.fontWeight?.weight })
            for (heading in shown) {
                val words = heading.text
                assertEquals("All of it, a link code", words.text)
                val link = words.getLinkAnnotations(0, words.length).single().item
                val ofLink = link.styles?.style
                assertEquals(
                    listOf(null),
                    (words.spanStyles.map { it.item } + ofLink).map { it?.fontWeight }.distinct(),
                )
                assertEquals(TextDecoration.Underline, ofLink?.textDecoration)
            }
        }
    }

    @Test
    fun `bold words in a quote have the full ink, also in a list and with code in them`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = {
                NockerlMessage(from = AGENT) {
                    val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)

                    fun strong(words: AnnotatedString) =
                        buildAnnotatedString { withStyle(prose.strong) { append(words) } }
                    NockerlProseQuote {
                        NockerlProseText(AnnotatedString("gray"), style = prose.text)
                        NockerlProseText(strong(AnnotatedString("bold")), style = prose.quote)
                        NockerlProseText(strong(prose.asCode("bold code")), style = prose.quote)
                        NockerlProsePoint("•", style = prose) { NockerlProseText(strong(AnnotatedString("in a list"))) }
                    }
                    val outside = strong(AnnotatedString("outside"))
                    NockerlProseTask(done = true, style = prose) { NockerlProseText(outside) }
                }
            }) { colors ->
                val picture = screenshot()
                val full = listOf("bold", "bold code", "in a list")
                for (words in full + "gray" + "outside") {
                    val ink = picture.groundAndInk(text(words).letters).second
                    assertEquals("$mode, $words", if (words in full) colors.onCard else colors.onCardMuted, ink)
                }
            }
        }
    }

    @Test
    fun `the thin lines of a quote and of a table have room of their own`() =
        showInChat(density = 4f, content = {
            Column(Modifier.width(300.dp)) {
                val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                NockerlProseQuote(Modifier.testTag(TAG)) { Text("a quote", style = prose.quote) }
                NockerlProseTable(listOf("one", "two"), listOf(listOf("three", "four")), style = prose)
            }
        }) {
            // 32 at the left, 12 above and below, and a line of 1 around that.
            val words = text("a quote").place
            assertEquals(listOf(33f, 13f, 20f + 2 * 13), listOf(words.left, words.top, tagged().height).map { it / 4 })
            // 12 at the sides and 8 above and below, a line of 1 around all of them, and one between two of them.
            val (one, two, three) = listOf("one", "two", "three").map { text(it).place }
            assertEquals(listOf(13f, 13f), listOf(one.left, three.left).map { it / 4 })
            assertEquals(12f + 1 + 12, (two.left - one.right) / 4)
            assertEquals(8f + 1 + 8, (three.top - one.bottom) / 4)
        }

    @Test
    fun `a long number stays in its bubble`() {
        for (density in NockerlProseDensity.entries) {
            for (scale in listOf(1f, 2f)) {
                for (mark in listOf("10.", "100.", "1000.")) {
                    showInChat(density = 4f, fontScale = scale, content = { Points(density, listOf(mark)) }) {
                        val (number, words) = text(mark).letters to text("after $mark").letters
                        assertTrue("$density, $scale, $mark: $number", number.left >= tagged().left)
                        assertTrue("$density, $scale, $mark: $number, $words", number.right < words.left)
                    }
                }
            }
        }
    }

    @Test
    fun `a table is as wide as its text, from the first cell on, and no word in it is cut off`() {
        val rows = listOf(listOf("backoff.ts", "12", LONG), listOf("reconnect.ts", "214", "Uses it"))
        for (column in listOf(220, 387, 730)) {
            for (count in 0..2) {
                showInChat(content = {
                    Column(Modifier.requiredWidth(column.dp)) {
                        NockerlProseTable(listOf("File", "Lines", "What"), rows.take(count), Modifier.testTag(TAG))
                    }
                }) {
                    assertEquals("$column, $count rows", column.toFloat(), tagged().width)
                    assertEquals("$column, $count rows", emptyList<String>(), cutOff())
                    // Its cells fill all of it. On 220 dp they need more than that, and it scrolls.
                    val end = onNodeWithText("What").fetchSemanticsNode().place.right
                    if (column > 220) assertEquals("$column, $count rows", tagged().right - 1, end, 0f)
                }
            }
        }
    }

    @Test
    fun `where a text is only as wide as its words, they stand in one row, also with code in them`() {
        val texts =
            listOf("`a`", "see `backoff.ts`", "`a` or `b`, (`c`)", "it is `n`.", "\"`x`\" `y` `z`", "a normal one") +
                (1..58).map { "A `${"n".repeat(it % 5 + 1)}` ${"i".repeat(it % 9)} (`${it * 37}`)," }
        for (dp in listOf(1f, 2f, 2.625f, 3f, 3.5f)) {
            for (group in texts.chunked(16)) {
                // In a table that scrolls, this is a cell. In a chat it is a short message of the user.
                for (isTable in listOf(true, false)) {
                    showInChat(density = dp, content = {
                        val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                        val cells = group.map { prose.withCode(it) }
                        if (isTable) {
                            NockerlProseTable(
                                emptyList(),
                                listOf(cells),
                                Modifier.width(300.dp),
                                style = prose,
                            )
                        }
                        if (!isTable) {
                            NockerlMessage(
                                from = USER,
                            ) { for (cell in cells) NockerlProseText(cell, style = prose.text) }
                        }
                    }) {
                        val broken = group.filter { text(it.replace("`", "")).lines.lineCount > 1 }
                        assertEquals("$dp pixels for each dp, a table: $isTable", emptyList<String>(), broken)
                    }
                }
            }
        }
    }

    @Test
    fun `a table without words in its first row has none, and a short row is filled up`() =
        showInChat(density = 4f, content = {
            Column(Modifier.width(300.dp)) {
                NockerlProseTable(listOf("", ""), listOf(listOf("one", "two"), listOf("three")), Modifier.testTag(TAG))
            }
        }) { colors ->
            // Two rows of 24 dp and 8 dp above and below each, a line between them, and one around them. So there is no
            // empty row for a head.
            assertEquals((2 * (24 + 2 * 8) + 1 + 2) * 4f, tagged().height)
            val seen = screenshot().colors(tagged())
            assertTrue("no head", colors.cardSurface3.toArgb() !in seen)
        }

    @Test
    fun `with a font twice as large nothing is cut off, and the box of a task grows with it`() {
        val sizes =
            listOf(1f, 2f).map { scale ->
                var size = 0
                showInChat(density = 2f, fontScale = scale, content = {
                    NockerlMessage(from = AGENT) {
                        Kinds()
                        NockerlProseQuote { Sentence("A quote with ", "code/that/needs/more/than/one/row", " in it") }
                    }
                }) {
                    assertEquals("$scale", emptyList<String>(), cutOff())
                    val (picture, place) = screenshot() to sign("Done").place
                    val column = place.left.toInt() + 6
                    val ground = picture.getPixel(place.right.toInt() - 1, place.top.toInt())
                    val rows = place.top.toInt() until place.bottom.toInt()
                    val drawn = rows.filter { picture.getPixel(column, it) != ground }
                    size = drawn.size
                    val middle = text("finished").place.center.y
                    assertEquals("$scale, beside its words", middle, drawn.average().toFloat(), 2f)
                }
                size
            }
        // 16 dp beside letters of 14, and 2 pixels for each dp.
        assertEquals("$sizes", 32, sizes[0])
        assertTrue("$sizes", sizes[1] > 1.7f * sizes[0])
    }

    /** Each kind of words in a text of its own, which is called like it. */
    @Composable
    private fun Kinds() {
        val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
        Text("words", style = prose.text)
        NockerlProseText(prose.asLink("link"), style = prose.text)
        NockerlProseText(prose.asCode("code"), style = prose.text)
        NockerlProseText(prose.asLink("code link", prose::asCode), style = prose.text)
        NockerlProseText(buildAnnotatedString { withStyle(prose.deleted) { append("deleted") } }, style = prose.text)
        NockerlProseText(
            buildAnnotatedString { withStyle(prose.deleted) { append(prose.asCode("deleted code")) } },
            style = prose.text,
        )
        Text("heading", style = prose.h4)
        NockerlProsePoint("10.", style = prose) { Text("point") }
        NockerlProseTask(done = true, style = prose) { Text("finished") }
        NockerlProseTask(done = true, style = prose) { NockerlProseText(prose.asCode("finished code")) }
        NockerlProseTask(done = false, style = prose) { Text("open") }
    }

    @Composable
    private fun Points(
        density: NockerlProseDensity,
        marks: List<String>,
    ) = NockerlMessage(from = AGENT, bubbleModifier = Modifier.testTag(TAG)) {
        val prose = nockerlProseStyle(density)
        for (mark in marks) NockerlProsePoint(mark, style = prose) { Text("after $mark") }
        NockerlProseTask(done = true, style = prose) { Text("after a task") }
    }

    @Composable
    private fun Sentence(
        before: String,
        code: String,
        after: String,
    ) {
        val colors = LocalNockerlColors.current
        CompositionLocalProvider(LocalContentColor provides colors.onCanvas) {
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
            NockerlProseText(
                buildAnnotatedString {
                    append(before)
                    append(prose.asCode(code))
                    append(after)
                },
                style = prose.text,
            )
        }
    }

    /** What stands between two backticks is code. */
    private fun NockerlProseStyle.withCode(words: String) =
        buildAnnotatedString {
            for ((index, part) in words.split("`").withIndex()) {
                if (index % 2 ==
                    1
                ) {
                    append(asCode(part))
                } else {
                    append(part)
                }
            }
        }

    /** Columns of pixels: where the box is, where the letters in it are, and where those beside it end and begin. */
    private data class Drawn(
        val before: Int,
        val sides: IntRange,
        val ink: IntRange,
        val after: Int,
    )

    /** The box behind the "nnn" in these [words]. */
    private fun ComposeUiTest.boxIn(words: String): Drawn {
        val picture = screenshot()
        val node = text(words)
        val ground = picture.getPixel(picture.width - 1, picture.height - 1)
        val rows = node.place.top.toInt() until node.place.bottom.toInt()
        // Close to the upper edge of the line there is the box, but no letter.
        val edge = rows.first + rows.count() / 8
        val sides = (0 until picture.width).filter { picture.getPixel(it, edge) != ground }

        fun inkOf(letter: Int): List<Int> {
            val place = node.lines.getBoundingBox(letter).translate(node.positionInRoot)
            val columns = place.left.toInt()..place.right.toInt()
            return columns.filter { x -> rows.any { contrast(Color(picture.getPixel(x, it)), Color(ground)) > 4f } }
        }
        val code = words.indexOf("nnn").let { it until it + 3 }
        return Drawn(
            before = (code.first - 1 downTo 0).firstOrNull { words[it] != ' ' }?.let { inkOf(it).last() } ?: -1,
            sides = sides.first()..sides.last(),
            ink = inkOf(code.first).first()..inkOf(code.last).last(),
            after = inkOf((code.last + 1 until words.length).first { words[it] != ' ' }).first(),
        )
    }

    private fun wash(
        ground: Color,
        ink: Color,
    ): Int = ink.copy(alpha = 0.1f).compositeOver(ground).toArgb()

    private fun assertEquals(
        what: String,
        expected: Int,
        actual: Int,
        steps: Int,
    ) {
        val (one, other) = Color(expected) to Color(actual)
        val away = listOf(one.red - other.red, one.green - other.green, one.blue - other.blue).maxOf { abs(it) * 255 }
        assertTrue("$what: ${Integer.toHexString(expected)} and ${Integer.toHexString(actual)}", away <= steps)
    }

    private fun ComposeUiTest.tagged(): Rect = onNodeWithTag(TAG).fetchSemanticsNode().place

    private fun ComposeUiTest.text(words: String) = onNodeWithText(words, useUnmergedTree = true).fetchSemanticsNode()

    /** The first one with this name. */
    private fun ComposeUiTest.sign(name: String) =
        onAllNodesWithContentDescription(name, useUnmergedTree = true).onFirst().fetchSemanticsNode()

    private companion object {
        const val TAG = "tag"
        const val SOMEWHERE_ELSE = "a message from somewhere else"
        const val LONG = "The cap and the random part, so that not every client comes back at the same moment"
        val KINDS =
            listOf("words", "link", "code", "code link", "deleted", "deleted code", "heading", "10.", "point") +
                listOf("finished", "finished code", "open")
    }
}

internal fun NockerlProseStyle.asCode(words: String) = buildAnnotatedString { withStyle(code) { append(words) } }

/** A link, with code in it when [inner] is [asCode]. */
internal fun NockerlProseStyle.asLink(
    words: String,
    inner: (String) -> AnnotatedString = { AnnotatedString(it) },
) = buildAnnotatedString { withLink(LinkAnnotation.Url("https://design.nockerl.ai", link)) { append(inner(words)) } }
