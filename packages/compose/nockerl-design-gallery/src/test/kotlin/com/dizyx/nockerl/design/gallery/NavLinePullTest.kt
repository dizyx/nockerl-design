package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** A finger that pulls the line around an app: "Main" stands at 132, "Builder 2" at 276, and "Weather" at 386. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h1000dp-mdpi")
class NavLinePullTest {
    private val garden = Garden(852, 883)
    private val felt = mutableListOf<HapticFeedbackType>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the tip of the line is where the finger is`() =
        show { colors ->
            finger { down(Offset(44f, 300f)) }
            finger { moveTo(Offset(60f, 300f)) }
            finger { moveTo(Offset(330f, 300f)) }
            val ways = List(30) { frame().tip(colors).y }
            assertTrue("it comes from the open sign: $ways", ways.first() < 180)
            assertTrue("and never jumps", ways.zipWithNext { one, next -> next - one }.all { it < 60 })
            assertEquals(Offset(330f, 300f), tip(colors), 2f)
            finger { moveTo(Offset(400f, 420f)) }
            assertEquals("from then on, it is always there", Offset(400f, 420f), frame().tip(colors), 2f)
        }

    @Test
    fun `where the finger lets go, that page opens`() =
        show { colors ->
            pull((44 to 300), (300 to 300), (330 to 280), (330 to 390))
            assertEquals(emptyList<String>(), garden.tapped)
            finger { up() }
            assertEquals(listOf("weather"), garden.tapped)
            repeat(60) { frame() }
            assertEquals("the line is back, with its peak at that page", Offset(71f, 386f), tip(colors), 2f)
        }

    @Test
    fun `each new sign can be felt once`() =
        show {
            pull((44 to 276), *Array(20) { (300 to 276f - 5 * it) })
            assertEquals("Builder 2, Builder 1, PM", List(3) { HapticFeedbackType.SegmentFrequentTick }, felt)
        }

    @Test
    fun `whoever brings it back takes it back, and so does the system`() =
        show { colors ->
            val ends =
                listOf<TouchInjectionScope.() -> Unit>(
                    { moveTo(Offset(80f, 276f)).also { up() } },
                    { cancel() },
                )
            for (end in ends) {
                pull((44 to 276), (330 to 276))
                finger(end)
                repeat(60) { frame() }
                assertEquals(emptyList<String>(), garden.tapped)
                assertEquals(Offset(71f, 132f), tip(colors), 2f)
            }
        }

    @Test
    fun `a tap stays a tap, and a finger along the line pulls nothing`() =
        show { colors ->
            finger { down(Offset(44f, 276f)) }
            finger { moveTo(Offset(49f, 279f)).also { up() } }
            assertEquals(listOf("builder2"), garden.tapped)
            pull((44 to 276), (46 to 500), (48 to 700))
            finger { up() }
            assertEquals(listOf("builder2"), garden.tapped)
            repeat(60) { frame() }
            assertEquals(Offset(71f, 276f), tip(colors), 2f)
        }

    @Test
    fun `while a finger is there, nobody comes and nobody goes`() =
        show {
            val before = signs()
            pull((44 to 276), (330 to 276))
            garden.sessions = Garden.stops("Main", "Review", "PM", "Builder 1", "Builder 2")
            garden.others = emptyList()
            repeat(10) { frame() }
            assertEquals(before, signs())
            finger { cancel() }
            repeat(60) { frame() }
            assertEquals(listOf("Main", "Review", "PM", "Builder 1", "Builder 2", "Inbox", "Files"), names())
        }

    @Test
    fun `when somebody folds it meanwhile, nothing has happened`() =
        show { colors ->
            pull((44 to 276), (330 to 276))
            garden.size = 411 to 860
            repeat(2) { frame() }
            val open = signs().getValue("Main, Greenhouse").x
            assertEquals(Offset(open, 81f), tip(colors, isSide = false), 2f)
            finger { moveTo(Offset(300f, 300f)) }
            finger { up() }
            assertEquals(emptyList<String>(), garden.tapped)
        }

    @Test
    fun `when the app does not go there, the peak goes back`() {
        garden.follows = false
        show { colors ->
            pull((44 to 276), (330 to 276))
            finger { up() }
            assertEquals(listOf("builder2"), garden.tapped)
            repeat(120) { frame() }
            assertEquals(Offset(71f, 132f), tip(colors), 2f)
        }
    }

    @Test
    fun `a pull does not touch the page`() {
        var composed = 0
        var measured = 0
        var taps = 0
        show(page = {
            SideEffect { composed++ }
            Box(
                Modifier.fillMaxSize().clickable { taps++ }.layout { page, room ->
                    measured++
                    page.measure(room).let { layout(it.width, it.height) { it.place(0, 0) } }
                },
            )
        }) {
            val before = composed to measured
            pull((44 to 276), *Array(20) { (60f + 15 * it to 276f + 5 * it) })
            finger { cancel() }
            repeat(60) { frame() }
            assertEquals(before, composed to measured)
            assertEquals(0, taps)
        }
    }

    @Test
    fun `across the top, one pulls it down`() {
        garden.size = 411 to 860
        show { colors ->
            val weather = signs().getValue("Weather").x
            pull((80 to 27), (80 to 200), (weather + 9 to 210))
            assertEquals(Offset(weather + 9, 210f), tip(colors, isSide = false), 2f)
            finger { up() }
            assertEquals(listOf("weather"), garden.tapped)
            repeat(60) { frame() }
            assertEquals(Offset(weather, 81f), tip(colors, isSide = false), 2f)
        }
    }

    @Test
    fun `from right to left, one pulls it to the left`() =
        show(LayoutDirection.Rtl) {
            pull((852f - 44f to 276), (852f - 200f to 276), (852f - 330f to 276))
            finger { up() }
            assertEquals(listOf("builder2"), garden.tapped)
        }

    private fun show(
        direction: LayoutDirection = LayoutDirection.Ltr,
        page: @androidx.compose.runtime.Composable (String) -> Unit = {},
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = {
        val hand =
            object : HapticFeedback {
                override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                    felt += hapticFeedbackType
                }
            }
        CompositionLocalProvider(LocalHapticFeedback provides hand, LocalLayoutDirection provides direction) {
            garden.App(page)
        }
    }) {
        mainClock.autoAdvance = false
        then(it)
    }

    /** One movement of the finger, and the picture after it. */
    private fun ComposeUiTest.finger(does: TouchInjectionScope.() -> Unit) {
        onRoot().performTouchInput(does)
        frame()
    }

    /** A finger comes down and goes from place to place. It stays there until the line has caught up with it. */
    private fun ComposeUiTest.pull(
        from: Pair<Number, Number>,
        vararg to: Pair<Number, Number>,
    ) {
        finger { down(from.asOffset()) }
        for (place in to) finger { moveTo(place.asOffset()) }
        repeat(40) { frame() }
    }

    private fun Pair<Number, Number>.asOffset() = Offset(first.toFloat(), second.toFloat())

    private fun ComposeUiTest.tip(
        colors: NockerlColors,
        isSide: Boolean = true,
    ): Offset = screenshot().tip(colors.accentPrimary, isSide)

    private fun assertEquals(
        expected: Offset,
        now: Offset,
        closeTo: Float,
    ) = assertEquals("", expected, now, closeTo)

    private fun assertEquals(
        words: String,
        expected: Offset,
        now: Offset,
        closeTo: Float,
    ) = assertTrue(
        "$words: it is at $now, and not at $expected",
        abs(now.x - expected.x) + abs(now.y - expected.y) <= closeTo,
    )
}
