package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasText
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.REGULAR
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCodeBlockTone.ERROR
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What stands in the head of a code box: a name, the sign of its language, a small label, and an error. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CodeHeadTest {
    private val code = "suspend fun reconnect() {}"

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a language without a name stands in its place, and beside a name it is a small label`() {
        for ((filename, places) in listOf(null to listOf(AT_START), "Main.kt" to listOf(AT_START, "at the end"))) {
            show(content = { NockerlCodeBlock(code, filename = filename, language = "Kotlin") }) {
                val words = listOfNotNull(filename, "kotlin").map { text(it) }
                assertEquals("$filename", places, words.map { if (it.left < 100) AT_START else "at the end" })
            }
        }
    }

    @Test
    fun `the sign of the language stands before the name, 15 wide and 7 away from it`() {
        val heads: List<@Composable () -> Unit> =
            listOf(
                { NockerlCodeBlock(code, filename = "Main.kt") },
                { NockerlCodeBlock(code, language = "kotlin") },
                { NockerlDiff("a", "b", path = "src/Main.kt") },
                { NockerlDiff("a", "b", language = "kotlin") },
            )
        var first = Rect.Zero
        for ((i, head) in heads.withIndex()) {
            show(density = 2f, content = { Column(Modifier.width(200.dp)) { head() } }) { colors ->
                // For a path, everybody finds what a finger can hit. That is larger, and the words stand where the others do.
                val words = if (i == 2) first else text(listOf("Main.kt", "kotlin", "", "kotlin")[i])
                first = words
                assertEquals("$i, the edge, 12 free, the sign and 7", 1f + 12 + 15 + 7, words.left / 2, 0.6f)
                // The sign of Kotlin has a straight side at its left.
                val sign = Rect(26f, words.top, 56f, words.top + 40)
                val ink = screenshot().inkIn(sign, colors.cardSurface3)
                assertEquals("$i, from the left to the right", 26f to 56f, ink.left to ink.right)
                assertEquals("$i, in the middle of the first line", words.top + 20, ink.center.y, 1f)
            }
        }
    }

    @Test
    fun `without a sign for it, and in a slim box, the name stands at the start`() {
        val heads: Map<String, @Composable () -> Unit> =
            mapOf(
                "notes.txt" to { NockerlCodeBlock(code, filename = "notes.txt") },
                "php" to { NockerlCodeBlock(code, language = "php") },
                "Main.kt" to { NockerlCodeBlock(code, filename = "Main.kt", size = SLIM) },
            )
        for ((name, head) in heads) show(content = head) { assertEquals(name, 13f, text(name).left, 2f) }
    }

    @Test
    fun `an error has a red name with a sign before it, in every size and in both themes`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (isSlim in listOf(true, false)) {
                show(mode, density = 2f, content = {
                    val size = if (isSlim) SLIM else REGULAR
                    Column(
                        Modifier.width(200.dp),
                    ) { NockerlCodeBlock(code, filename = "Main.kt", size = size, tone = ERROR) }
                }) { colors ->
                    val words = text("Main.kt, error")
                    val red = colors.onCardError.copy(alpha = 0.78f).compositeOver(colors.onCard)
                    val picture = screenshot()
                    assertEquals("$mode, slim: $isSlim", red, picture.groundAndInk(words).second)
                    val sign = Rect(words.left - 2 * 21, words.top, words.left - 2 * 7, words.bottom)
                    assertEquals("$mode, slim: $isSlim, its sign", red, picture.groundAndInk(sign).second)
                }
            }
        }
    }

    @Test
    fun `with very little room, or very large letters, the sign alone says the language`() {
        var wide by mutableStateOf(387)
        for (isDiff in listOf(false, true)) {
            for (letters in listOf(1f, 2f)) {
                showInChat(fontScale = letters, content = {
                    Column(Modifier.width(wide.dp)) {
                        if (isDiff) {
                            NockerlDiff("a", "b", path = "Main.kt", language = "kotlin")
                        } else {
                            NockerlCodeBlock(code, filename = "Main.kt", language = "kotlin")
                        }
                    }
                }) {
                    fun hasLabel(width: Int): Boolean {
                        wide = width
                        waitForIdle()
                        val labels = onAllNodes(hasText("kotlin"), useUnmergedTree = true).fetchSemanticsNodes()
                        return labels.any { it.layoutInfo.isPlaced }
                    }
                    // The head has 13 at both of its sides.
                    val enough = (192 * letters).toInt() + 26
                    assertEquals(
                        "$isDiff, $letters",
                        listOf(true, false),
                        listOf(hasLabel(enough + 1), hasLabel(enough - 1)),
                    )
                }
            }
        }
    }

    private fun show(
        mode: ThemeMode = ThemeMode.DARK,
        density: Float = 1f,
        content: @Composable () -> Unit,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(mode, density, content = content, then = then)

    private fun ComposeUiTest.text(words: String): Rect =
        onAllNodes(hasText(words), useUnmergedTree = true).fetchSemanticsNodes().first { it.layoutInfo.isPlaced }.place

    /** Where something is that is not the [ground]. */
    private fun Bitmap.inkIn(
        area: Rect,
        ground: Color,
    ): Rect {
        val wide = area.width.toInt()
        val inked =
            colors(area).withIndex().filter { Color(it.value) != ground }.map {
                it.index % wide to
                    it.index / wide
            }
        return Rect(
            area.left + inked.minOf { it.first },
            area.top + inked.minOf { it.second },
            area.left + inked.maxOf { it.first } + 1,
            area.top + inked.maxOf { it.second } + 1,
        )
    }

    private companion object {
        const val AT_START = "at the start"
    }
}
