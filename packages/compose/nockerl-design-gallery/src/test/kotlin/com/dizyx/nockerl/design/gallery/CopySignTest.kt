package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithContentDescription
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCopyButton
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Which sign a copy button has, and how large it is. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class CopySignTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `everywhere it is the same sign, as large as its place needs it`() {
        val second = NockerlToolSecondLine("so many words that a phone has no room for all of them in one line")
        val parts: List<Triple<String, Size, @Composable () -> Unit>> =
            listOf(
                Triple("Copy code", drawn(16), { NockerlCodeBlock("bun test", filename = "Command") }),
                Triple("Copy code", drawn(16), { NockerlCodeBlock("bun test") }),
                Triple("Copy code", drawn(14), { NockerlCodeBlock("bun test", filename = "Input", size = SLIM) }),
                Triple("Copy code", drawn(14), { NockerlSubagentTool("grep", SearchIcon, input = "a") }),
                Triple("Copy the path", drawn(16), { NockerlDiff("a", "b", path = "src/a.ts") }),
                Triple("Copy the path", drawn(14), { NockerlDiff("a", "b", path = "src/a.ts", size = SLIM) }),
                Triple("Copy these words", drawn(16), {
                    NockerlToolCard("Wait", ClockIcon, secondLine = second, expanded = true)
                }),
                Triple("Copy message", drawn(13), { NockerlMessage(from = AGENT, onCopy = {}) { Text("Hm") } }),
                Triple("Copy", drawn(20), { NockerlCopyButton(onCopy = {}) }),
                Triple("Copy", drawn(20), { NockerlMessage(from = AGENT) { NockerlCopyButton(onCopy = {}) } }),
                Triple("Copy id", drawn(16), { NockerlKeyValue(listOf(NockerlKeyValueItem("id", "a", mono = true))) }),
            )
        for ((name, size, part) in parts) {
            showInChat(density = 4f, content = part) {
                val sign = sign(name)
                assertEquals("$name: $sign", size.width, sign.width / 4, 0.5f)
                assertEquals("$name: $sign", size.height, sign.height / 4, 0.5f)
            }
        }
    }

    /** The sign fills 22 of 24, in both directions. */
    private fun drawn(size: Int) = Size(size * 22 / 24f, size * 22 / 24f)

    /** Where something is drawn in this button. */
    private fun ComposeUiTest.sign(name: String): Rect {
        val place = onNodeWithContentDescription(name).fetchSemanticsNode().place
        // It stands in the middle, and nothing else is so close to it.
        val area = Rect(place.center - Offset(40f, 40f), Size(80f, 80f))
        val rows = screenshot().colors(area).chunked(80)
        val ground = rows[0][0]
        val found = rows.flatMapIndexed { y, row -> row.indices.filter { row[it] != ground }.map { it to y } }
        val (xs, ys) = found.map { it.first } to found.map { it.second }
        return Rect(xs.min().toFloat(), ys.min().toFloat(), xs.max() + 1f, ys.max() + 1f)
    }
}
