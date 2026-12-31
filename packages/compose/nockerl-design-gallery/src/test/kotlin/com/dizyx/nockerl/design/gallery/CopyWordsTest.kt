package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Short words that can be copied: the path above a change, and the second line of a tool. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CopyWordsTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)

    @Before
    fun host() = declareHostActivity()

    /** What a finger on this button copies. */
    private fun ComposeUiTest.copied(name: String): String {
        onNodeWithContentDescription(name).performTouchInput { click() }
        waitForIdle()
        return "${clipboard.primaryClip?.getItemAt(0)?.text}"
    }

    private fun ComposeUiTest.sign(name: String): Rect = onNodeWithContentDescription(name).fetchSemanticsNode().place

    @Test
    fun `the path above a change can be copied, and so can all of the new text beside it`() {
        for (size in NockerlCodeBlockSize.entries) {
            for (wide in listOf(150, 240, 387)) {
                showInChat(content = {
                    Box(Modifier.width(wide.dp)) { NockerlDiff("a", "b", path = PATH, size = size) }
                }) {
                    assertEquals(
                        "$size $wide",
                        listOf(PATH, "b"),
                        listOf("Copy the path", "Copy code").map { copied(it) },
                    )
                }
            }
        }
    }

    @Test
    fun `the sign stands right behind the last letter of the path, and no line gets higher for it`() {
        for (scale in listOf(1f, 2f)) {
            var wide by mutableIntStateOf(387)
            showInChat(fontScale = scale, content = {
                Box(Modifier.width(wide.dp)) { NockerlDiff("a", "b", path = PATH) }
            }) {
                for (next in 150..387 step 9) {
                    wide = next
                    waitForIdle()
                    val path = onNode(hasText(PATH)).fetchSemanticsNode()
                    val lines = path.lines
                    val sign = sign("Copy the path")
                    val name = PATH.substringAfterLast('/')
                    val letter = lines.getBoundingBox(PATH.lastIndex)
                    // In less room than its last word needs, the sign stands below that.
                    if (letter.width * (name.length + 4) > path.place.width) continue
                    val last = letter.translate(path.place.topLeft)
                    val what = "$scale, $next wide: $sign behind $last"
                    assertEquals(what, last.right, sign.left, 1.5f)
                    assertEquals(what, last.center.y, sign.center.y, 1.5f)
                    assertTrue("$what in ${path.place}", sign.right <= path.place.right + sign.width / 4)
                    val high = with(lines) { List(lineCount) { getLineBottom(it) - getLineTop(it) } }
                    assertEquals("$what: $high", 1, high.distinct().size)
                }
            }
        }
    }

    @Test
    fun `a second line without room in the row can be copied in the open card`() {
        val address = "https://nockerl.ai/docs"
        val lines =
            listOf(
                NockerlToolSecondLine(LONG) to ("Copy these words" to LONG),
                NockerlToolSecondLine(LONG, copyText = "all of it") to ("Copy these words" to "all of it"),
                NockerlToolSecondLine(LONG, url = address) to ("Copy the address" to address),
                NockerlToolSecondLine(LONG, mono = true) to ("Copy code" to LONG),
                NockerlToolSecondLine(LONG, mono = true, copyText = "all of it") to ("Copy code" to "all of it"),
            )
        for ((line, expected) in lines) {
            showInChat(content = { NockerlToolCard("Fetch", GlobeIcon, secondLine = line, expanded = true) }) {
                assertEquals("$line", expected, expected.first to copied(expected.first))
            }
        }
        val short = NockerlToolSecondLine("nockerl.ai", url = address)
        showInChat(content = { NockerlToolCard("Fetch", GlobeIcon, secondLine = short, expanded = true) }) {
            onNode(hasContentDescription("Copy", substring = true)).assertDoesNotExist()
        }
    }

    @Test
    fun `its sign stands below the ones of the boxes, beside its first line`() =
        showInChat(content = {
            NockerlToolCard(
                name = "Fetch",
                icon = GlobeIcon,
                line = "a",
                secondLine = NockerlToolSecondLine(LONG),
                fullText = "a\nb",
                expanded = true,
            )
        }) {
            val (box, words) = listOf("Copy code", "Copy these words").map { sign(it) }
            assertEquals("$box $words", box.center.x, words.center.x, 0.5f)
            val text = onNode(hasText(LONG)).fetchSemanticsNode()
            val first = text.lines.getLineBottom(0) / 2 + text.place.top
            assertEquals(first, words.center.y, 1f)
            assertTrue("${text.place} $words", text.place.right <= words.left + 1)
        }

    private companion object {
        const val PATH = "packages/compose/nockerl-design-gallery/src/net/wait.ts"
        const val LONG = "a very long name for a file that no phone in the world has enough room for in one line"
    }
}
