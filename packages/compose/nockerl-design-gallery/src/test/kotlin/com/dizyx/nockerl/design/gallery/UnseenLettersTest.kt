package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import android.graphics.Bitmap
import android.icu.text.UnicodeSet
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.dragAndDrop
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.withKeyDown
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCodeKind
import com.dizyx.nockerl.design.components.NockerlCodePiece
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import com.dizyx.nockerl.design.tokens.ThemeMode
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

/**
 * Letters that nobody sees have a label with their number, wherever a card shows what a tool was given. They have no
 * effect on the text around them any more.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class UnseenLettersTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `every one of them has a label`() {
        val changesTheDirection = "61C 200E 200F 202A 202B 202C 202D 202E 2066 2067 2068 2069"
        val hasNoWidth = "AD 34F 115F 1160 180E 200B 200C 200D 2060 2064 206F 3164 FEFF FFA0"
        val meansSomethingForAnother = "FE00 FE0E FE0F FFF0 FFF9 1D173 E0001 E0041 E007F E0100 E01EF E0FFF"
        val controlsOrSeparates = "0 7 B D 1B 7F 85 9F 2028 2029"
        val letters =
            listOf(changesTheDirection, hasNoWidth, meansSomethingForAnother, controlsOrSeparates)
                .flatMap { it.split(" ") }
                .map { it.toInt(radix = 16) }
        val code = letters.joinToString("\n") { "a${text(it)}b" }
        val said = letters.map { "a invisible character U+${"%04X".format(it)} b" }
        assertEquals(said, heard { NockerlCodeBlock(code) }.lines())
    }

    @Test
    fun `a normal text has none, in any language, and an emoji stays whole`() {
        val texts =
            listOf(
                "Größe, „gut“ …",
                "مرحبا שלום こんにちは 漢字 हिन्दी",
                // Spaces that are wider or narrower.
                "a\u00A0b\u2009c\u3000d",
                "e\u0301 a\u0308",
                "☎\uFE0E 1\uFE0F\u20E3 #\uFE0F\u20E3 👩🏽\u200D💻 ❤\uFE0F❤\uFE0F\u200D🔥",
            )
        // Every emoji that Unicode recommends: families, flags, colors of skin, and the ones of England and Scotland.
        val emojis = UnicodeSet("[:RGI_Emoji:]").toList()
        assertTrue("${emojis.size}", emojis.size > 3_000)
        val code = (texts + emojis.chunked(50).map { it.joinToString("") }).joinToString("\n")
        assertEquals(code, heard { NockerlCodeBlock(code) })
        assertEquals("a tab and line breaks", "    if (a) {\n}", heard { NockerlCodeBlock("\tif (a) {\r\n}\r\n") })
    }

    @Test
    fun `several in a row have one label, also behind an emoji`() {
        val hidden = text(0xE0048) + text(0xE0049)
        assertEquals(
            "Hi 👋 2 invisible characters, the first is U+E0048 , ❤\uFE0F 2 invisible characters, the first is U+FE0F !",
            heard { NockerlCodeBlock("Hi 👋$hidden, ❤\uFE0F\uFE0F\u200D!") },
        )
        assertEquals(
            "a carriage return in front of a line break is the end of a line",
            "a invisible character U+000D \nb",
            heard { NockerlCodeBlock("a\r\r\nb\r\n") },
        )
    }

    /** Every place, with this text in it. */
    private fun places(text: String): Map<String, @Composable () -> Unit> =
        mapOf(
            "a name" to { NockerlToolCard(text, TerminalIcon) },
            "a line" to { NockerlToolCard("Bash", TerminalIcon, line = text) },
            "a label" to { NockerlToolCard("Bash", TerminalIcon, labels = listOf(text)) },
            "a second line" to { SecondLine(NockerlToolSecondLine(text)) },
            "a link" to { SecondLine(NockerlToolSecondLine(text, url = "https://a")) },
            "a command" to { SecondLine(NockerlToolSecondLine(text, mono = true)) },
            "code" to { NockerlCodeBlock(text) },
            "code that breaks" to { NockerlCodeBlock(text, size = SLIM, wrap = true) },
            "code in color" to { NockerlCodeBlock(listOf(listOf(NockerlCodePiece(text, NockerlCodeKind.STRING)))) },
            "the name of a file" to { NockerlCodeBlock("", filename = text) },
            "a badge" to { NockerlBadge(text, NockerlBadgeTone.NEUTRAL) },
        )

    @Composable
    private fun SecondLine(line: NockerlToolSecondLine) = NockerlToolCard("Bash", TerminalIcon, secondLine = line)

    @Test
    fun `it is shown and heard in every place`() {
        for ((name, place) in places("notes\u202Edm.sh")) {
            showInChat(density = 3f, content = place) { colors ->
                val said = words().filter { "invisible character U+202E" in it }
                assertTrue("$name: ${words()}", said.isNotEmpty())
                assertTrue("$name: ${words()}", words().none { "\u202E" in it })
                val ink = colors.statusWarning.copy(alpha = 0.5f).compositeOver(colors.onCard)
                val amber = screenshot().colors().count { it.isLike(ink) }
                assertTrue("$name, amber letters: $amber", amber > 20)
            }
        }
    }

    @Test
    fun `the text around it stands in its normal order`() {
        // Two spaces without a width change nothing. So this is how it should look, but for the number on the label.
        val harmless = "ab\u200B\u200Bdm.sh 12"
        val turned =
            listOf(
                "\u202E\u202E",
                "\u2069\u202E",
                "\u2067\u202E",
                "\u2029\u202E",
                "\u2028\u202E",
                "\u200F\u200F",
                "\u061C\u202B",
                "\u0085\u202E",
                "\r\u202E",
            )
        val expected = places(harmless).mapValues { (_, place) -> picture(place) }
        for (letters in turned) {
            for ((name, place) in places("ab${letters}dm.sh 12")) {
                val (before, now) = expected.getValue(name) to picture(place)
                val different = differentColumns(before, now)
                // Only the four digits of the number.
                val digits = 4 * 0.612f * 10 * 3 + 6
                val wide = if (different.isEmpty()) 0 else different.last() - different.first()
                assertTrue("$name, ${letters.map { it.code.toString(16) }}: $wide", wide <= digits)
            }
        }
    }

    @Test
    fun `both the button and a selection copy the text exactly as it came`() {
        val text = "ab\u202E\u2069c\rd 👋${text(0xE0048)}"
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        showInChat(content = { NockerlCodeBlock(text) }) {
            onNodeWithContentDescription("Copy code").performClick()
            waitForIdle()
            assertEquals(text, "${clipboard.primaryClip?.getItemAt(0)?.text}")
        }
        showInChat(content = {
            SelectionContainer(Modifier.testTag(BOX)) { NockerlCodeBlock(text) }
        }) {
            clipboard.clearPrimaryClip()
            onNodeWithTag(BOX).performMouseInput { dragAndDrop(Offset(13f, 18f), Offset(300f, 18f)) }
            waitForIdle()
            onNodeWithTag(BOX).performKeyInput { withKeyDown(Key.CtrlLeft) { pressKey(Key.C) } }
            waitForIdle()
            assertEquals(text, "${clipboard.primaryClip?.getItemAt(0)?.text}")
        }
    }

    /** What a screen reader says for the code in a box. */
    private fun heard(box: @Composable () -> Unit): String {
        var heard = ""
        showInChat(content = box) { heard = words().filter { it !in listOf("Copy code", "Code") }.joinToString("\n") }
        return heard
    }

    /** What a screen reader says for each part. When a part has a name, it does not read its text. */
    private fun ComposeUiTest.words(): List<String> {
        val name = SemanticsProperties.ContentDescription
        val text = SemanticsProperties.Text
        val parts = onAllNodes(SemanticsMatcher.keyIsDefined(name) or SemanticsMatcher.keyIsDefined(text))
        return parts.fetchSemanticsNodes().map { part ->
            part.config.getOrNull(name)?.joinToString() ?: part.config[text].joinToString { it.text }
        }
    }

    private fun picture(content: @Composable () -> Unit): Bitmap {
        lateinit var picture: Bitmap
        showInChat(mode = ThemeMode.LIGHT, density = 3f, content = content) { picture = screenshot() }
        return picture
    }

    /** The columns of pixels in which the two pictures are not the same. */
    private fun differentColumns(
        one: Bitmap,
        other: Bitmap,
    ): List<Int> {
        val (before, now) = one.colors() to other.colors()
        val different = before.indices.filter { before[it] != now[it] }
        return different.map { it % one.width }.distinct().sorted()
    }

    private fun text(letter: Int): String = String(Character.toChars(letter))

    /** The edges of a letter mix with the ground, so few of its pixels have exactly its color. */
    private fun Int.isLike(color: Color): Boolean =
        Color(this).run { abs(red - color.red) + abs(green - color.green) + abs(blue - color.blue) } < 0.1f

    private companion object {
        const val BOX = "box"
    }
}
