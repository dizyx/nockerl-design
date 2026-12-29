package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import com.dizyx.nockerl.design.components.NockerlSlider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a finger, the keyboard and a screen reader can do with a slider, and where its thumb is. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SliderTest {
    private var value by mutableFloatStateOf(40f)
    private val values = mutableListOf<Float>()
    private var ends = 0

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap goes there, and says once that it is done`() =
        show {
            slider().performTouchInput { click(Offset(75f, centerY)) }
            assertEquals(listOf(25f), values)
            assertEquals(1, ends)
            slider().performTouchInput { click(Offset(75f, centerY)) }
            assertEquals("nothing new", listOf(25f), values)
        }

    @Test
    fun `a finger that moves sideways takes it along, to both ends and no further`() =
        show {
            slider().performTouchInput { swipe(Offset(120f, centerY), Offset(400f, centerY), 200) }
            assertEquals("as far as it goes", 100f, value, 0f)
            assertTrue("only upward: $values", values == values.sorted() && values.size > 5)
            assertEquals("done once", 1, ends)
            slider().performTouchInput { swipe(Offset(300f, centerY), Offset(-50f, centerY), 200) }
            assertEquals(0f, value, 0f)
        }

    @Test
    fun `a finger that moves up or down scrolls the page, and changes nothing`() {
        val page = ScrollState(0)
        showInChat(content = {
            Column(Modifier.height(400.dp).verticalScroll(page)) {
                Spacer(Modifier.height(200.dp))
                Slider()
                Spacer(Modifier.height(1000.dp))
            }
        }) {
            slider().performTouchInput { swipe(Offset(200f, centerY), Offset(205f, centerY - 150), 200) }
            waitForIdle()
            assertTrue("the page has moved: ${page.value}", page.value > 100)
            assertEquals(emptyList<Float>(), values)
        }
    }

    @Test
    @Config(qualifiers = "w822dp-h891dp-mdpi")
    fun `it is 48 high, and its thumb stands where the value is`() =
        show(density = 2f) {
            for (at in listOf(0f, 40f, 100f)) {
                value = at
                waitForIdle()
                val place = slider().fetchSemanticsNode().place
                assertEquals(96f, place.height, 0f)
                val row = screenshot().colors(Rect(0f, place.center.y - 14, 720f, place.center.y - 13))
                val ground = row.first()
                val thumb = row.indices.filter { row[it] != ground }
                assertEquals("$at", place.left + place.width * at / 100, (thumb.first() + thumb.last() + 1) / 2f, 1.5f)
            }
        }

    @Test
    fun `small steps are exactly that`() {
        value = 0.1f
        show(range = 0.1f..2f, step = 0.05f) {
            slider().performTouchInput { swipe(Offset(0f, centerY), Offset(300f, centerY), 400) }
            val wrong = values.filter { it.toString().length > 4 }
            assertEquals(emptyList<Float>(), wrong)
            assertEquals(2f, value, 0f)
        }
    }

    @Test
    fun `the keys move it by a step, by ten, and to both ends`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            Slider()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            slider().requestFocus()

            fun press(key: Key) = slider().performKeyInput { pressKey(key) }.let { waitForIdle() }
            press(Key.DirectionRight)
            press(Key.DirectionUp)
            press(Key.DirectionLeft)
            press(Key.PageUp)
            slider().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.DirectionLeft) } }
            waitForIdle()
            press(Key.MoveEnd)
            press(Key.MoveHome)
            press(Key.PageDown)
            assertEquals(listOf(41f, 42f, 41f, 51f, 41f, 100f, 0f), values)
        }
    }

    @Test
    fun `a screen reader hears the value with its unit, and its volume keys move it by a step`() {
        turnScreenReaderOn()
        show {
            val node = slider().fetchSemanticsNode()
            val said = node.config.getOrNull(SemanticsProperties.StateDescription)
            assertEquals("40%", said)
            val screen = (node.root as ViewRootForTest).view.accessibilityNodeProvider
            assertEquals(
                "SeekBar",
                screen
                    .createAccessibilityNodeInfo(node.id)!!
                    .className
                    .toString()
                    .substringAfterLast('.'),
            )
            repeat(2) {
                screen.performAction(node.id, AccessibilityNodeInfoCompat.ACTION_SCROLL_FORWARD, null)
                waitForIdle()
            }
            assertEquals(listOf(41f, 42f), values)
            slider().performSemanticsAction(SemanticsActions.SetProgress) { it(12.4f) }
            assertEquals("the nearest step", 12f, value, 0f)
        }
    }

    @Test
    fun `nobody can move one that is off`() =
        show(enabled = false) {
            slider().performTouchInput { click(Offset(75f, centerY)) }
            slider().performTouchInput { swipe(Offset(120f, centerY), Offset(300f, centerY), 200) }
            slider().performSemanticsAction(SemanticsActions.SetProgress) { it(12f) }
            assertEquals(emptyList<Float>(), values)
        }

    @Test
    fun `from right to left, it begins at the right`() =
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { Slider() }
        }) {
            slider().performTouchInput { click(Offset(75f, centerY)) }
            assertEquals(listOf(75f), values)
        }

    private fun show(
        density: Float = 1f,
        range: ClosedFloatingPointRange<Float> = 0f..100f,
        step: Float = 1f,
        enabled: Boolean = true,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(density = density, content = { Slider(range, step, enabled) }) { then() }

    /** 300 wide, with room at both ends for half of the thumb. */
    @Composable
    private fun Slider(
        range: ClosedFloatingPointRange<Float> = 0f..100f,
        step: Float = 1f,
        enabled: Boolean = true,
    ) = NockerlSlider(
        value = value,
        onValueChange = {
            values += it
            value = it
        },
        contentDescription = "Volume",
        modifier = Modifier.padding(horizontal = 20.dp).width(300.dp),
        valueRange = range,
        step = step,
        unit = "%",
        enabled = enabled,
        onValueChangeFinished = { ends++ },
    )

    private fun ComposeUiTest.slider() = onNodeWithContentDescription("Volume")
}
