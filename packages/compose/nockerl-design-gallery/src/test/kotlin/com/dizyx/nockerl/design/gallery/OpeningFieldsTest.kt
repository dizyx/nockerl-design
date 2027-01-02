package com.dizyx.nockerl.design.gallery

import android.graphics.Color.blue
import android.graphics.Color.red
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlOpeningField
import com.dizyx.nockerl.design.components.NockerlOpeningFields
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation
import kotlin.math.abs

/** Fields that open something below themselves: one at a time, how the page gets longer, and where each one opens. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class OpeningFieldsTest {
    private var fields by mutableStateOf(listOf("Red", "Blue").map { NockerlOpeningField(it, it) })
    private var open by mutableStateOf<String?>(null)
    private var wide by mutableStateOf(388.dp)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it opens and closes little by little, and one sees nothing of it before a quarter of the way`() =
        show {
            for ((from, to) in listOf(44f to 158f, 158f to 44f)) {
                assertEquals(from, end(), 0f)
                press("Red")
                val all = film()
                assertEquals("14 between the field and what stands below it", to, all.last().end, 0f)
                assertTrue(
                    "${all.map { it.end }}",
                    all.zipWithNext().all { (one, next) ->
                        abs(next.end - one.end) < 30
                    },
                )
                val early = all.filter { it.end < 44 + 0.24f * 114 && it.red }
                assertEquals("too early", emptyList<Float>(), early.map { it.end })
            }
        }

    @Test
    fun `from one to another the room goes straight there, and never both are seen`() {
        open = "Red"
        show {
            for ((from, to) in listOf(158f to 278f, 278f to 158f)) {
                press(if (to > from) "Blue" else "Red")
                val all = film()
                val ends = listOf(from) + all.map { it.end }
                assertEquals(to, ends.last(), 0f)
                val back = ends.zipWithNext().filter { (one, next) -> (next - one) * (to - from) < 0 }
                // A little too far, and back, is what a spring does.
                assertTrue("$back", back.all { (one, next) -> abs(next - one) <= 1f })
                assertEquals("both at once", 0, all.count { it.red && it.blue })
                assertTrue("the new one stands there at the end", if (to > from) all.last().blue else all.last().red)
            }
        }
    }

    @Test
    fun `with little room the fields stand below each other, and each one opens right below itself`() {
        fields = listOf("Red", "Blue", "Green").map { NockerlOpeningField(it, it) }
        show {
            for ((room, places) in listOf(860.dp to 1, 388.dp to 2, 287.dp to 3)) {
                wide = room
                open = null
                waitForIdle()
                val before = fields.map { field(it.id).fetchSemanticsNode().place }
                assertEquals("$room", places, before.map { it.top }.distinct().size)
                open = "Red"
                waitForIdle()
                val after = fields.map { field(it.id).fetchSemanticsNode().place }
                val first = before.first().top
                val moved = before.zip(after) { one, now -> now.top - one.top }
                assertEquals("$room", before.map { if (it.top == first) 0f else 114f }, moved)
                assertEquals("$room", 58f, onNode(hasText("Red room")).fetchSemanticsNode().place.top, 0f)
            }
        }
    }

    @Test
    fun `a screen reader hears what the field is and what is set there, and can open and close it`() {
        fields = listOf(NockerlOpeningField("Red", "Model", "coder-large"))
        show {
            val node = onNode(hasContentDescription("Model, coder-large"))
            val can = {
                val config = node.fetchSemanticsNode().config
                listOf(SemanticsActions.Expand, SemanticsActions.Collapse).map { it in config }
            }
            assertEquals(listOf(true, false), can())
            runOnIdle {
                node
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsActions.Expand)!!
                    .action!!()
            }
            waitForIdle()
            assertEquals("Red" to listOf(false, true), open to can())
        }
    }

    @Test
    fun `whoever has chosen something in it with the keyboard is on the field again`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        // The second one. When nobody says where the keyboard goes, it goes to the first.
        open = "Blue"
        show {
            onNode(hasText("Blue room")).requestFocus()
            onNode(hasText("Blue room")).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(0, onAllNodes(hasText("Blue room")).fetchSemanticsNodes().size)
            field("Blue").assertIsFocused()
        }
    }

    @Test
    fun `a logo keeps its own colors, and takes the place of the sign`() {
        val logo = coloredDrawing("M0 8h16", color = Color.Magenta, thick = 16f)
        fields = listOf(NockerlOpeningField("Red", "Model", icon = FlakeLogo, logo = logo))
        show {
            val field = field("Model").fetchSemanticsNode().place
            val middle = screenshot().getPixel(field.left.toInt() + 21, field.top.toInt() + 22)
            assertEquals(Color.Magenta.toArgb(), middle)
            val words = onNode(hasText("Model"), useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("only one of them stands before the words", 37f, words.left - field.left, 0f)
        }
    }

    @Test
    fun `with large letters nothing is cut off`() =
        showInChat(fontScale = 2f, content = {
            Column(Modifier.width(388.dp)) { SampleOpeningFields(SampleFields, "work") }
        }) {
            val tops = listOf("coder-large", "Max · Auto").map { onNode(hasText(it)).fetchSemanticsNode().place.top }
            assertEquals("each has a row of its own", 2, tops.distinct().size)
            assertEquals(emptyList<String>(), cutOff())
        }

    /** Where the page ends, and what one sees of the two at the same place. */
    private class Seen(
        val end: Float,
        val red: Boolean,
        val blue: Boolean,
    )

    /** Every picture until it stands still. */
    private fun ComposeUiTest.film(): List<Seen> {
        val all = mutableListOf<Seen>()
        while (all.size < 90 && (all.size < 5 || all.takeLast(5).distinctBy { it.end }.size > 1)) {
            mainClock.advanceTimeByFrame()
            val color = screenshot().run { getPixel(200, minOf(80, height - 1)) }
            all += Seen(end(), red(color) > 40, blue(color) > 40)
        }
        return all
    }

    private fun ComposeUiTest.end() = onNode(hasText("The end")).fetchSemanticsNode().place.top

    private fun ComposeUiTest.field(name: String) =
        onNode(hasText(name) and SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button))

    private fun ComposeUiTest.press(name: String) {
        mainClock.autoAdvance = false
        field(name).performClick()
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = {
            Column(Modifier.width(wide)) {
                NockerlOpeningFields(fields, open, onOpenChange = { open = it }) { id ->
                    val (color, high) = if (id == "Blue") Color.Blue to 220.dp else Color.Red to 100.dp
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .height(high)
                            .background(color)
                            .clickable { open = null },
                    ) { Text("$id room") }
                }
                Text("The end")
            }
        }) { then() }
}
