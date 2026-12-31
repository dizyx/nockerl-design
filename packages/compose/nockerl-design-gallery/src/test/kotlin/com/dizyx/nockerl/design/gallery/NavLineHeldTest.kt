package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.GestureThresholdActivate
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.LongPress
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.SegmentFrequentTick
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.components.NockerlNavMark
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

/** A project in somebody's hand: "Greenhouse" stands at 84, "Weather" at 180, "Pond" at 228, and "Compost" at 324. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h1000dp-mdpi")
class NavLineHeldTest {
    private val garden = Garden(852, 883).apply { moves = true }
    private val felt = mutableListOf<HapticFeedbackType>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `whoever stays on a project has it in his hand, and along the line the others make room for it`() =
        show {
            onRoot().performTouchInput { down(Offset(44f, 180f)) }
            mainClock.advanceTimeBy(250)
            waitForIdle()
            assertEquals(emptyList<HapticFeedbackType>(), felt)
            rests()
            assertEquals(listOf(LongPress), felt)
            assertEquals("it is a fifth larger", 58, wide("Weather").roundToInt())
            goTo(64, 89)
            val at = listOf("Weather", "Greenhouse", "Watering", "Pond").map { at(it) }
            assertEquals(listOf(64 to 89, 44 to 132, 44 to 180, 44 to 228), at)
            assertEquals("each place that it passes", listOf(LongPress, SegmentFrequentTick, SegmentFrequentTick), felt)
            assertEquals("nobody has let go yet", emptyList<String>(), garden.orders)
            letGo()
            assertEquals(listOf("weather greenhouse watering pond seeds compost"), garden.orders)
            assertEquals(garden.orders.single(), projects(garden))
            assertEquals(44 to 84, at("Weather"))
            assertEquals("and as large as before", 48, wide("Weather").roundToInt())
            assertEquals("nobody has tapped on it", emptyList<String>(), garden.tapped)
        }

    @Test
    fun `nothing jumps, neither to the finger nor back to the line`() =
        show {
            fun longest(): Float {
                val ways = List(30) { frame().let { sign("Weather").fetchSemanticsNode().boundsInRoot.center } }
                return ways.zipWithNext { one, next -> (next - one).getDistance() }.max()
            }
            onRoot().performTouchInput { down(Offset(56f, 192f)) }
            mainClock.advanceTimeBy(340)
            waitForIdle()
            assertEquals(44 to 180, at("Weather"))
            assertTrue(longest() < 8)
            assertEquals(56 to 192, at("Weather"))
            goTo(110, 192)
            onRoot().performTouchInput { up() }
            assertEquals("it goes from where it was let go", 110 to 192, at("Weather"))
            assertTrue(longest() < 26)
            rests()
            assertEquals(44 to 180, at("Weather"))
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `a tap stays a tap, and whoever goes on at once holds nothing`() =
        show {
            onRoot().performTouchInput { down(Offset(44f, 180f)) }
            mainClock.advanceTimeBy(200)
            letGo()
            assertEquals(listOf("weather"), garden.tapped)
            onRoot().performTouchInput { down(Offset(44f, 228f)).also { moveTo(Offset(44f, 245f)) } }
            goTo(300, 276)
            assertEquals("that pulls the line", 44 to 228, at("Pond"))
            letGo()
            assertEquals(listOf("weather", "seeds"), garden.tapped)
            assertEquals(false, LongPress in felt)
            // One that was in his hand is not opened, also when it is back at its place.
            hold(44, 180)
            letGo()
            assertEquals(2, garden.tapped.size)
            onRoot().performTouchInput { click(Offset(44f, 180f)) }
            assertEquals("the next tap is one again", listOf("weather", "seeds", "weather"), garden.tapped)
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `the line bends after it, and far away, letting go takes it off`() =
        show { colors ->
            hold(44, 228)
            goTo(44 + 80, 228)
            // Its tip is behind the sign. In the middle between that and the line, both sides are half as far apart.
            assertEquals(listOf(216, 240), crossings(71, 200..256, colors))
            assertEquals(garden.projects.joinToString(" ") { it.id }, projects(garden))
            assertEquals("nothing says anything about letting go", false, hasHint(44 + 80, 228, colors))
            goTo(44 + 120, 228)
            assertEquals(listOf(44 to 228, 44 to 276), listOf(at("Seeds"), at("Compost")))
            assertEquals(true, hasHint(44 + 120, 228, colors))
            assertEquals(GestureThresholdActivate, felt.last())
            goTo(44 + 220, 228)
            assertEquals("it has snapped back", emptyList<Int>(), crossings(60, 200..256, colors))
            onRoot().performTouchInput { up() }
            repeat(3) { frame() }
            assertEquals("it goes where it was let go", 264 to 228, at("Pond"))
            rests()
            assertEquals(listOf("pond"), garden.closed)
            assertEquals("greenhouse watering weather seeds compost", projects(garden))
            assertEquals(false, hasHint(44 + 220, 228, colors))
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `the open one takes its peak along, and leaves it when it is off`() =
        show { colors ->
            hold(44, 84)
            goTo(60, 180)
            assertEquals(44 to 84, at("Watering"))
            assertEquals("there is no peak any more", emptyList<Int>(), crossings(60, 40..120, colors))
            goTo(44 + 200, 180)
            assertEquals("and here neither", emptyList<Int>(), crossings(60, 120..240, colors))
            goTo(60, 180)
            letGo()
            assertEquals(44 to 180, at("Greenhouse"))
            assertEquals("and there it is again", 180f, screenshot().peak(colors.accentPrimary), 1f)
            assertEquals(listOf("watering weather greenhouse pond seeds compost"), garden.orders)
            assertEquals(emptyList<String>(), garden.closed)
        }

    @Test
    fun `the system can take the finger away, and an app does not have to take the new order`() =
        show {
            val before = projects(garden)
            hold(44, 180)
            goTo(60, 84)
            onRoot().performTouchInput { cancel() }
            rests()
            assertEquals(emptyList<String>() to before, garden.orders to projects(garden))
            garden.takesOrder = false
            hold(44, 180)
            goTo(60, 84)
            letGo()
            assertEquals(listOf("weather greenhouse watering pond seeds compost"), garden.orders)
            assertEquals(before, projects(garden))
        }

    @Test
    fun `only a project can be held, and only for what the app can do`() {
        garden.groups = listOf(NockerlNavGroup("Garden", garden.projects + Garden.stops("Path")))
        show {
            fun comesUp(y: Int): Boolean {
                felt.clear()
                hold(44, y)
                onRoot().performTouchInput { cancel() }
                rests()
                return LongPress in felt
            }
            assertEquals(true, comesUp(180))
            assertEquals("not a place", false, comesUp(at("Inbox").second))
            assertEquals("and neither the logo nor the plus", listOf(false, false), listOf(34, 372).map(::comesUp))
        }
    }

    @Test
    fun `nobody takes one off without an app that hears of it`() {
        garden.changes = false
        show { colors ->
            hold(44, 180)
            goTo(200, 180)
            assertEquals(false, hasHint(200, 180, colors))
            assertEquals(garden.projects.joinToString(" ") { it.id }, projects(garden))
            letGo()
            assertEquals(emptyList<String>() to emptyList<String>(), garden.orders to garden.closed)
        }
    }

    @Test
    fun `nobody changes the order without an app that keeps it, and the last one stays`() {
        garden.moves = false
        show {
            hold(44, 180)
            goTo(60, 84)
            assertEquals("the others stay where they are", 44 to 84, at("Greenhouse"))
            letGo()
            assertEquals(44 to 180, at("Weather"))
            garden.projects = garden.projects.take(1)
            rests()
            felt.clear()
            hold(44, 84)
            assertEquals(emptyList<HapticFeedbackType>(), felt)
        }
    }

    @Test
    fun `whoever has no room keeps his place among the others`() {
        garden.size = 852 to 400
        garden.projects = garden.projects.map { it.copy(works = it.id != "watering") }
        show {
            assertEquals("greenhouse weather pond seeds", projects(garden))
            hold(44, 34)
            goTo(50, at("Seeds").second)
            letGo()
            assertEquals(listOf("watering weather pond seeds greenhouse compost"), garden.orders)
            assertEquals("weather pond seeds greenhouse", projects(garden))
        }
    }

    @Test
    fun `an app that says something new takes nothing out of his hand, unless that project is gone`() =
        show {
            hold(44, 180)
            goTo(70, 132)
            garden.project("pond") { copy(mark = NockerlNavMark.ASKS, works = true) }
            rests()
            assertEquals(70 to 132, at("Weather"))
            garden.projects = garden.projects.reversed()
            rests()
            assertEquals("he still has it, among others now", 70 to 132, at("Weather"))
            garden.projects = garden.projects.filter { it.id != "weather" }
            rests()
            assertEquals("compost seeds pond watering greenhouse", projects(garden))
            letGo()
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `on another screen it is at its place again`() =
        show {
            hold(44, 180)
            goTo(60, 84)
            garden.size = 443 to 970
            rests()
            val before = "greenhouse watering weather pond seeds compost"
            assertEquals(before, projects(garden))
            letGo()
            assertEquals(emptyList<String>(), garden.orders)
        }

    @Test
    fun `across the top it is the same, and the hint stays on the screen`() {
        garden.size = 411 to 860
        show { colors ->
            val (watering, pond) = at("Watering") to at("Pond")
            hold(watering.first, watering.second)
            goTo(pond.first, pond.second + 24)
            assertEquals(pond.first to pond.second + 24, at("Watering"))
            letGo()
            assertEquals(listOf("greenhouse weather pond watering seeds compost"), garden.orders)
            assertEquals(pond, at("Watering"))
            // Far below the line, it is off.
            val first = at("Greenhouse")
            hold(first.first, first.second)
            goTo(first.first, 177)
            val picture = screenshot()
            val left = (0 until 60).first { isLike(picture.getPixel(it, 177 + 44 + 18), colors.onCanvas) }
            assertEquals("as far from the edge as it always is", 8, left)
            letGo()
            assertEquals(listOf("greenhouse"), garden.closed)
        }
    }

    private fun show(then: ComposeUiTest.(NockerlColors) -> Unit) =
        showInChat(content = {
            val hand =
                object : HapticFeedback {
                    override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                        felt += hapticFeedbackType
                    }
                }
            CompositionLocalProvider(LocalHapticFeedback provides hand) { garden.App {} }
        }) {
            mainClock.autoAdvance = false
            rests()
            then(it)
        }

    private fun ComposeUiTest.at(name: String): Pair<Int, Int> =
        sign(name)
            .fetchSemanticsNode()
            .boundsInRoot.center
            .run { x.roundToInt() to y.roundToInt() }

    /** Whether the hint stands beside a sign that is there. */
    private fun ComposeUiTest.hasHint(
        x: Int,
        y: Int,
        colors: NockerlColors,
    ): Boolean = isLike(screenshot().getPixel(x + 48 + 6, y), colors.onCanvas)

    /** Where the line goes through this column. One that is thicker than a pixel counts once. */
    private fun ComposeUiTest.crossings(
        x: Int,
        rows: IntRange,
        colors: NockerlColors,
    ): List<Int> {
        val picture = screenshot()
        val seen = rows.filter { isLike(picture.getPixel(x, it), colors.accentPrimary) }
        val pieces =
            seen.fold(emptyList<List<Int>>()) { all, y ->
                if (all.lastOrNull()?.last() ==
                    y - 1
                ) {
                    all.dropLast(1) + listOf(all.last() + y)
                } else {
                    all + listOf(listOf(y))
                }
            }
        return pieces.map { it.average().roundToInt() }
    }
}
