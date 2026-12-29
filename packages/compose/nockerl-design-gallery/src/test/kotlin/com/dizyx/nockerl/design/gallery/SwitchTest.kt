package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSwitch
import com.dizyx.nockerl.design.components.NockerlSwitchSize
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a finger, the keyboard and a screen reader find at a switch, and where its thumb is meanwhile. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class SwitchTest {
    private val wanted = mutableListOf<Boolean>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap on the words counts as well as one on the switch`() =
        showInChat(content = { Changing(Modifier.fillMaxWidth(), label = "Push", description = "Now and then") }) {
            onNodeWithText("Push").performTouchInput { click(topLeft) }
            assertEquals("the words", listOf(true), wanted)
            onNode(isToggleable()).performTouchInput { click(centerRight - Offset(5f, 0f)) }
            assertEquals("the switch", listOf(true, false), wanted)
        }

    @Test
    fun `it is 48 high for a finger, and stands right at the end of its row`() =
        showInChat(content = {
            NockerlSwitch(false, {}, Modifier.testTag("alone"))
            NockerlSwitch(false, {}, Modifier.testTag("small"), size = NockerlSwitchSize.SM)
            NockerlSwitch(false, {}, Modifier.testTag("row").width(300.dp), label = "Push")
            NockerlSwitch(false, {}, Modifier.testTag("low").height(26.dp))
            NockerlSwitch(false, null, Modifier.testTag("only to look at"))
        }) {
            assertEquals("alone", IntSize(44, 48), size("alone"))
            assertEquals("small", IntSize(36, 48), size("small"))
            assertEquals("a row", IntSize(300, 48), size("row"))
            assertEquals("as low as the app wants", IntSize(44, 26), size("low"))
            assertEquals("only to look at", IntSize(44, 26), size("only to look at"))
        }

    @Test
    fun `nobody can change one that is off limits, or while the app is still at it`() {
        for (isLoading in listOf(true, false)) {
            showInChat(content = {
                NockerlSwitch(
                    false,
                    { wanted += it },
                    Modifier.fillMaxWidth(),
                    "Push",
                    enabled = isLoading,
                    loading = isLoading,
                )
            }) {
                onNode(isToggleable()).assertIsNotEnabled().performTouchInput { click() }
                assertEquals("loading: $isLoading", emptyList<Boolean>(), wanted)
            }
        }
    }

    @Test
    fun `the row of an app can be what somebody taps`() =
        showInChat(density = DENSITY, content = {
            var on by remember { mutableStateOf(false) }
            Row(Modifier.toggleable(on, role = Role.Switch) { on = it }.testTag("row")) {
                Text("Parallel tool calls", Modifier.weight(1f))
                NockerlSwitch(on, onCheckedChange = null)
            }
        }) { colors ->
            assertEquals("off", 3..23, thumb("row", colors))
            // Right on the switch, which leaves the tap to its row.
            onNodeWithTag("row").performTouchInput { click(centerRight - Offset(20 * DENSITY, 0f)) }
            assertEquals("on", 21..41, thumb("row", colors))
        }

    @Test
    fun `a screen reader hears all of it in one go`() {
        turnScreenReaderOn()
        showInChat(content = {
            Changing(Modifier.testTag("row"), label = "Push", description = "Now and then")
            NockerlSwitch(true, {}, Modifier.testTag("alone"), contentDescription = "Haptic feedback")
        }) {
            assertEquals(listOf("Push, Now and then", "Haptic feedback"), readingOrder())
            assertEquals("Switch, Off", heardAbout("row"))
            assertEquals("Switch, On", heardAbout("alone"))
            onNodeWithTag("row").performTouchInput { click() }
            assertEquals("after a tap", "Switch, On", heardAbout("row"))
        }
    }

    @Test
    fun `the keyboard reaches it, sees a ring around it, and turns it on`() {
        lateinit var input: InputModeManager
        showInChat(density = DENSITY, content = {
            input = LocalInputModeManager.current
            Changing(Modifier.testTag("row"), label = "Push")
        }) { colors ->
            val cyan = { screenshot().colors(place("row")).count { it == colors.accentPrimary.toArgb() } }
            assertEquals("before", 0, cyan())
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNodeWithTag("row").requestFocus()
            waitForIdle()
            // Two straight lines above and below it, each 18 long and 2 thick, and the ends of the ring.
            assertTrue("no ring: ${cyan()}", cyan() > 2 * 18 * 2 * DENSITY * DENSITY)
            onNodeWithTag("row").performKeyInput { pressKey(Key.Spacebar) }
            assertEquals(listOf(true), wanted)
        }
    }

    @Test
    fun `the thumb gets wider under a finger, always toward the middle, and then it goes to the other side`() =
        showInChat(
            density = DENSITY,
            content = { Changing(Modifier.testTag("row").width(300.dp), label = "Push") },
        ) { colors ->
            assertEquals("off", 3..23, thumb("row", colors))
            onNodeWithTag("row").performTouchInput { down(center) }
            waitForIdle()
            assertEquals("off, under a finger", 3..27, thumb("row", colors))
            onNodeWithTag("row").performTouchInput { up() }
            waitForIdle()
            assertEquals("on", 21..41, thumb("row", colors))
            onNodeWithTag("row").performTouchInput { down(center) }
            waitForIdle()
            assertEquals("on, under a finger", 17..41, thumb("row", colors))
        }

    @Composable
    private fun Changing(
        modifier: Modifier,
        label: String,
        description: String? = null,
    ) {
        var on by remember { mutableStateOf(false) }
        val change = { next: Boolean ->
            wanted += next
            on = next
        }
        NockerlSwitch(on, change, modifier, label, description)
    }

    private fun ComposeUiTest.place(tag: String) = onNodeWithTag(tag).fetchSemanticsNode().place

    private fun ComposeUiTest.size(tag: String): IntSize = onNodeWithTag(tag).fetchSemanticsNode().size

    /** From where to where the thumb goes, in dp from the start of the switch at the end of a row. */
    private fun ComposeUiTest.thumb(
        tag: String,
        colors: NockerlColors,
    ): IntRange {
        val row = place(tag)
        val density =
            onNodeWithTag(tag)
                .fetchSemanticsNode()
                .layoutInfo.density.density
        val start = row.right - WIDTH * density
        val middle = screenshot().colors(row.copy(left = start, top = row.center.y, bottom = row.center.y + 1))
        val its = middle.indices.filter { Color(middle[it]) == colors.cardSurface1 }
        return Math.round(its.first() / density)..Math.round((its.last() + 1) / density)
    }

    private companion object {
        const val DENSITY = 3f
        const val WIDTH = 44
    }
}
