package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performTouchInput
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

/** Short words that can be copied: the second line of a tool. One dp is one pixel here. */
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
        const val LONG = "a very long name for a file that no phone in the world has enough room for in one line"
    }
}
