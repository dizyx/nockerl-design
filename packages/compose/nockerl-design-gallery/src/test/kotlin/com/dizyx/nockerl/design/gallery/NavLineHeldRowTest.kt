package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.KeyInjectionScope
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.withKeyDown
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.roundToInt

/** With all names at the side, the whole row of a project is in somebody's hand. And the keyboard, which needs no hand. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h1000dp-mdpi")
class NavLineHeldRowTest {
    private val garden =
        Garden(1280, 800).apply {
            moves = true
            defaultOut = true
        }
    private val before = "greenhouse watering weather pond seeds compost"

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the whole row comes up, and only goes up and down`() =
        show { colors ->
            // On its name, a little below the middle. It stays right where it is, and does not jump to the finger.
            hold(200, 228 + 11)
            assertEquals("a card that is a little higher than its row", 201 to 254, card(colors))
            assertEquals("and the sign is as large as before", 228f to 48, sign("Pond").run { middle() to high() })
            goTo(700, 132 + 11)
            assertEquals(105 to 158, card(colors))
            assertEquals("greenhouse pond watering weather seeds compost", projects(garden))
            letGo()
            assertEquals(listOf("greenhouse pond watering weather seeds compost"), garden.orders)
            assertEquals(garden.orders.single(), projects(garden))
            assertEquals("no card is left", null, card(colors))
            assertEquals(emptyList<String>() to emptyList<String>(), garden.closed to garden.tapped)
        }

    @Test
    fun `it goes no farther than to the first place and to the last one, and takes its peak along`() =
        show { colors ->
            hold(200, 84)
            goTo(200, 790)
            assertEquals(324f, sign("Greenhouse").middle(), 1f)
            assertEquals(Offset(395f, 324f), screenshot().tip(colors.accentPrimary).run { Offset(x - 1, y) })
            goTo(200, 5)
            assertEquals(84f, sign("Greenhouse").middle(), 1f)
            letGo()
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `its x is a button of its own, and goes for as long as somebody holds the row`() =
        show {
            fun hasCross() = onAllNodes(hasContentDescription("Close Greenhouse")).fetchSemanticsNodes().isNotEmpty()
            assertEquals(true, hasCross())
            hold(200, 84)
            assertEquals(false, hasCross())
            letGo()
            assertEquals(true, hasCross())
            // Whoever stays on the x for a long time holds nothing, and it still closes that one.
            hold(341, 84)
            assertEquals(true, hasCross())
        }

    @Test
    fun `without somebody who keeps the order, no row comes up`() {
        garden.moves = false
        show { colors ->
            hold(200, 228)
            assertEquals(null, card(colors))
            letGo()
            assertEquals("so it was a tap", listOf("pond"), garden.tapped)
        }
    }

    @Test
    fun `above the page, holding a row does not push the names back, and Escape leaves them there`() {
        garden.size = 852 to 883
        show { colors ->
            tap(Offset(10f, 108f))
            rests()
            hold(220, 228)
            goTo(40, 132)
            letGo()
            assertEquals(listOf("greenhouse pond watering weather seeds compost"), garden.orders)
            hold(200, 84)
            goTo(200, 180)
            assertEquals(153 to 206, card(colors))
            press(Key.Escape)
            assertEquals(84f, sign("Greenhouse").middle(), 1f)
            assertEquals("the names are still there", true, areNamesThere())
            goTo(200, 276)
            letGo()
            assertEquals("the finger has nothing any more", 1, garden.orders.size)
            // The next one goes along the names first, and then toward the edge.
            onRoot().performTouchInput { down(Offset(300f, 228f)).also { moveTo(Offset(300f, 250f)) } }
            rests()
            goTo(60, 250)
            letGo()
            assertEquals("and that pushes them back", false, areNamesThere())
            assertEquals(1, garden.orders.size)
        }
    }

    @Test
    fun `across the top the names scroll, so none of them comes up`() {
        garden.size = 411 to 860
        show {
            tap(Offset(105f, 50f))
            rests()
            assertEquals(true, areNamesThere())
            hold(200, 60 + 48 + 24)
            letGo()
            assertEquals(listOf("watering") to emptyList<String>(), garden.tapped to garden.orders)
        }
    }

    @Test
    fun `with the keyboard, Alt with up and down puts it one place on, and a screen reader hears where`() {
        garden.defaultOut = false
        show {
            press(Key.DirectionDown)
            assertEquals("Watering", focused())
            alt(Key.DirectionDown)
            assertEquals("greenhouse weather watering pond seeds compost", projects(garden))
            assertEquals("Watering" to "Watering, 3 of 6", focused() to said())
            repeat(3) { alt(Key.DirectionUp) }
            assertEquals("watering greenhouse weather pond seeds compost", projects(garden))
            assertEquals("the first one stays where it is", 3, garden.orders.size)
            assertEquals("Watering" to "Watering, 1 of 6", focused() to said())
        }
    }

    @Test
    fun `in the list across the top, the keyboard does the same`() {
        garden.size = 411 to 860
        show {
            tap(Offset(105f, 50f))
            rests()
            press(Key.Tab)
            assertEquals("Greenhouse", focused())
            alt(Key.DirectionDown)
            assertEquals(listOf("watering greenhouse weather pond seeds compost"), garden.orders)
            assertEquals("Greenhouse" to "Greenhouse, 2 of 6", focused() to said())
        }
    }

    @Test
    fun `a screen reader can move a project without a gesture`() {
        garden.defaultOut = false
        show {
            fun can(name: String) =
                sign(name)
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsActions.CustomActions)
                    .orEmpty()
            assertEquals(listOf("Move down", "Close"), can("Greenhouse").map { it.label })
            assertEquals(listOf("Move up", "Close"), can("Compost").map { it.label })
            assertEquals(emptyList<String>(), can("Inbox").map { it.label })
            assertEquals("it only says what changes in a place that was there before", "", said())
            runOnIdle { can("Weather").first { it.label == "Move up" }.action() }
            rests()
            assertEquals(listOf("greenhouse weather watering pond seeds compost"), garden.orders)
            assertEquals("Weather, 2 of 6", said())
        }
    }

    private lateinit var mode: InputModeManager

    private fun show(then: ComposeUiTest.(NockerlColors) -> Unit) =
        showInChat(content = {
            mode = LocalInputModeManager.current
            garden.App {}
        }) {
            mainClock.autoAdvance = false
            rests()
            assertTrue(projects(garden).startsWith(before.substringBefore(" compost")))
            then(it)
        }

    private fun ComposeUiTest.press(key: Key) = keys { pressKey(key) }

    private fun ComposeUiTest.alt(key: Key) = keys { withKeyDown(Key.AltLeft) { pressKey(key) } }

    private fun ComposeUiTest.keys(press: KeyInjectionScope.() -> Unit) {
        runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
        if (onAllNodes(isFocused()).fetchSemanticsNodes().isEmpty()) sign("Greenhouse").requestFocus()
        onRoot().performKeyInput(press)
        rests()
    }

    private fun ComposeUiTest.focused(): String =
        onNode(isFocused()).fetchSemanticsNode().config[SemanticsProperties.ContentDescription].joinToString()

    /** What a screen reader says by itself. */
    private fun ComposeUiTest.said(): String =
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
            .fetchSemanticsNode()
            .config
            .getOrNull(SemanticsProperties.ContentDescription)
            .orEmpty()
            .joinToString()

    private fun SemanticsNodeInteraction.middle(): Float = fetchSemanticsNode().boundsInRoot.center.y

    private fun SemanticsNodeInteraction.high(): Int = fetchSemanticsNode().boundsInRoot.height.roundToInt()

    /** From where to where the card of a row goes. In this column, only its two edges are cyan. */
    private fun ComposeUiTest.card(colors: NockerlColors): Pair<Int, Int>? {
        val picture = screenshot()
        val edges = (40 until 700).filter { isLike(picture.getPixel(300, it), colors.accentPrimary) }
        return if (edges.isEmpty()) null else edges.first() to edges.last()
    }
}
