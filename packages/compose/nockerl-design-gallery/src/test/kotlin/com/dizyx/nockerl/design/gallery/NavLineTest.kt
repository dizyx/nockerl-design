package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection.Ltr
import androidx.compose.ui.unit.LayoutDirection.Rtl
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsCompat.Type.statusBars
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import com.dizyx.nockerl.design.components.NockerlNavMark.FAILED
import com.dizyx.nockerl.design.components.NockerlNavStop
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** What stands on the line around an app, where it stands, and how it moves. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class NavLineTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a wide screen has the line at its side, and a small one across its top`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) {
            for ((wide, high) in listOf(1280 to 800, 800 to 1280, 852 to 883, 600 to 900)) {
                garden.size = wide to high
                waitForIdle()
                assertEquals("$wide", Rect(76f, 0f, wide.toFloat(), high.toFloat()), page())
                assertEquals("$wide: under each other", setOf(44f), signs().values.mapTo(mutableSetOf()) { it.x })
                val ys = listOf(84, 132, 180, 228, 276, 324, high - 82, high - 34).map { it.toFloat() }
                assertEquals("$wide", ys, signs().values.map { it.y })
            }
            for ((wide, high) in listOf(599 to 900, 443 to 970, 411 to 860)) {
                garden.size = wide to high
                waitForIdle()
                assertEquals("$wide", Rect(0f, 54f, wide.toFloat(), high.toFloat()), page())
                assertEquals("$wide: beside each other", setOf(27f), signs().values.mapTo(mutableSetOf()) { it.y })
                val steps = signs().values.map { it.x }.zipWithNext { one, next -> next - one }
                assertTrue("$wide: $steps", steps.all { it in 48f..56f })
            }
        }
    }

    @Test
    fun `everything stands in the order of the app`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) {
            val all = listOf("Greenhouse", "Watering", "Weather", "Pond", "Seeds", "Compost", "Inbox", "Files")
            assertEquals(all, names())

            garden.project("compost") { copy(mark = ASKS) }
            garden.project("pond") { copy(works = true) }
            waitForIdle()
            assertEquals("also when somebody waits", all, names())
            garden.size = 411 to 860
            waitForIdle()
            assertEquals("and on a phone, where the places have no room", all.dropLast(2), names())
        }
    }

    @Test
    fun `a tap on a sign leads to its page, and one that is off leads nowhere`() {
        val garden = Garden()
        garden.project("watering") { copy(enabled = false) }
        showInChat(content = { garden.App { Text("This is $it") } }) {
            sign("Greenhouse").assertIsSelected()
            sign("Weather").assertIsNotSelected().performClick().assertIsSelected()
            onNodeWithText("This is weather").assertExists()
            onNodeWithText("This is greenhouse").assertDoesNotExist()

            sign("Watering").assertIsNotEnabled().performClick()
            sign("Weather").performClick()
            assertEquals("and nothing happens at the open one", listOf("weather"), garden.tapped)
        }
    }

    @Test
    fun `a finger anywhere in 48 hits a sign, and beside it the page`() {
        val garden = Garden()
        var taps = 0
        showInChat(content = {
            garden.App { Box(Modifier.fillMaxSize().testTag(Garden.PAGE).clickable { taps++ }) }
        }) {
            val at = signs().getValue("Pond")
            for (away in listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))) {
                garden.open = "greenhouse"
                tap(at + away)
                assertEquals("$away", "pond", garden.open)
            }
            tap(at + Offset(40f, 0f))
            assertEquals(1, taps)
            assertEquals(4, garden.tapped.size)
        }
    }

    @Test
    fun `whoever has no room is not there for anybody`() {
        val garden = Garden(411, 860)
        garden.projects += Garden.stops("Bees", "Tools", "Shop")
        garden.project("shop") { copy(works = true) }
        showInChat(content = { garden.App() }) {
            val seen = listOf("Greenhouse", "Watering", "Weather", "Pond", "Seeds", "Compost", "Shop")
            assertEquals("whoever sleeps leaves first, and the last one before the others", seen, names())
            sign("Bees").assertDoesNotExist()

            garden.project("bees") { copy(mark = ASKS) }
            waitForIdle()
            assertEquals("and whoever waits comes back", seen - "Compost" - "Shop" + "Bees" + "Shop", names())
        }
    }

    @Test
    fun `there are more signs than anybody can count, and the open one is there`() {
        val garden = Garden(1280, 800)
        garden.projects = Garden.stops(*Array(100) { "Bed ${it + 1}" })
        garden.open = "bed87"
        showInChat(content = { garden.App() }) {
            assertTrue("${names()}", "Bed 87" in names())
            val ys = signs().values.map { it.y }
            assertTrue("nobody stands on somebody else", ys.zipWithNext { one, next -> next - one }.all { it >= 48 })
            val peak = screenshot().peak(it.accentPrimary)
            assertEquals("the peak is at the open one", signs().getValue("Bed 87").y, peak, 1f)
        }
    }

    @Test
    fun `the peak runs along the line to the open one`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) { colors ->
            assertEquals(84f, screenshot().peak(colors.accentPrimary), 1f)
            mainClock.autoAdvance = false
            garden.open = "compost"
            val ways = List(30) { frame().frame().screenshot().peak(colors.accentPrimary) }
            assertEquals("at the end it is there", 324f, ways.last(), 1f)
            val steps = ways.zipWithNext { one, next -> next - one }
            assertTrue("it never jumps: $steps", steps.all { abs(it) < 100 })
            val between = listOf(132f, 180f, 228f, 276f)
            assertTrue("it passes the ones in between: $ways", between.all { y -> ways.any { abs(it - y) < 30 } })
            assertTrue("and goes a hair too far at most: ${ways.max()}", ways.max() < 330)
        }
    }

    @Test
    fun `somebody new gets room, and whoever goes leaves none`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) {
            mainClock.autoAdvance = false
            val before = signs()
            val six = garden.projects
            garden.projects = six.take(2) + Garden.stops("Roof") + six.drop(2)
            val ways = List(60) { frame().signs() }
            val weather = ways.map { it.getValue("Weather").y }
            assertEquals("it begins where it was", 180f, weather.first(), 12f)
            assertEquals("and makes room", 228f, weather.last(), 0f)
            assertTrue("without a jump: $weather", weather.zipWithNext { one, next -> next - one }.all { it < 12 })
            val roof = ways.mapNotNull { it["Roof"]?.y }.toSet()
            assertEquals("the new one is at its place at once", setOf(180f), roof)
            assertEquals("above it, nobody moves", 1, ways.map { it["Watering"] }.toSet().size)
            assertEquals("at the other end neither", 1, ways.map { it["Files"] }.toSet().size)

            garden.projects = six
            repeat(60) { frame() }
            assertEquals(before, signs())
        }
    }

    @Test
    fun `on another screen, everything is at its place at once`() {
        val garden = Garden(411, 860)
        showInChat(content = { garden.App() }) { colors ->
            mainClock.autoAdvance = false
            garden.size = 852 to 883
            repeat(2) { frame() }
            assertEquals(listOf(84f, 132f, 180f, 228f, 276f, 324f), signs().values.map { it.y }.take(6))
            assertEquals(84f, screenshot().peak(colors.accentPrimary), 1f)
            garden.size = 411 to 860
            repeat(2) { frame() }
            assertEquals(setOf(27f), signs().values.mapTo(mutableSetOf()) { it.y })
            assertEquals(signs().values.first().x, screenshot().peak(colors.accentPrimary, isSide = false), 1f)
        }
    }

    @Test
    fun `with the animations of the system off, it is there at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            val garden = Garden()
            setContent { NockerlTheme { garden.App() } }
            mainClock.autoAdvance = false
            garden.projects = Garden.stops("Greenhouse", "Roof", "Watering")
            repeat(4) { frame() }
            assertEquals(listOf(84f, 132f, 180f), signs().values.map { it.y }.take(3))
        }

    @Test
    fun `while it moves, the page is neither composed nor measured, and at rest nothing moves`() {
        val garden = Garden()
        var composed = 0
        var measured = 0
        showInChat(content = {
            garden.App {
                SideEffect { composed++ }
                Box(
                    Modifier.fillMaxSize().layout { page, room ->
                        measured++
                        page.measure(room).let { layout(it.width, it.height) { it.place(0, 0) } }
                    },
                )
            }
        }) {
            val before = composed to measured
            garden.projects = Garden.stops("Greenhouse", "Roof", "Watering", "Weather")
            // This only comes back when nothing asks for another picture.
            waitForIdle()
            assertEquals(before, composed to measured)
        }
    }

    @Test
    fun `a page keeps what somebody has done there`() {
        val garden = Garden()
        showInChat(content = {
            garden.App { id ->
                var times by rememberSaveable { mutableIntStateOf(0) }
                Text("$id: $times", Modifier.clickable { times++ })
            }
        }) {
            repeat(3) { onNodeWithText("greenhouse: $it").performClick() }
            sign("Pond").performClick()
            onNodeWithText("pond: 0").assertExists()
            sign("Greenhouse").performClick()
            onNodeWithText("greenhouse: 3").assertExists()
        }
    }

    @Test
    fun `a screen reader hears who it is, and why somebody should go there`() {
        turnScreenReaderOn()
        val garden = Garden()
        garden.project("watering") { copy(works = true, count = 2) }
        garden.project("weather") { copy(mark = ASKS) }
        garden.project("pond") { copy(works = true, subagents = 3, mark = FAILED) }
        garden.project("seeds") { copy(subagents = 1) }
        garden.places = listOf(NockerlNavStop("inbox", "Inbox", count = 3)) + Garden.stops("Files")
        garden.groups = listOf(NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Seeds")))
        showInChat(content = { garden.App { Text("The page") } }) {
            val all =
                listOf(
                    "Greenhouse, Garden",
                    "Watering, Garden, works, 2 to read",
                    "Weather, Garden, waits for an answer",
                    "Pond, works, 3 subagents, failed",
                    "Seeds, Garden, 1 subagent",
                    "Compost",
                    "Add a project",
                    "Inbox, 3 new",
                    "Files",
                )
            assertEquals("the line first, and then the page", all + "The page", readingOrder())
            val does = { name: String -> sign(name).fetchSemanticsNode().config[SemanticsActions.OnClick].label }
            assertEquals(listOf("Show the names", null), listOf(does("Greenhouse"), does("Pond")))
            sign("Greenhouse").performClick()
            assertEquals("Hide the names", does("Greenhouse"))
        }
    }

    @Test
    fun `with large letters the signs are larger, and there are fewer of them`() {
        for (scale in listOf(1.3f, 2f)) {
            val garden = Garden()
            showInChat(fontScale = scale, content = { garden.App() }) {
                val ys = signs().values.map { it.y }
                assertEquals("$scale: one every 62.4", 62.4f, ys[1] - ys[0], 1f)
                assertEquals("$scale: the page begins a little later", 86f, page().left, 1f)
            }
        }
    }

    @Test
    fun `nothing stands under the bars of the system, and the page gets what is left of them`() {
        val garden = Garden()
        val bar = 64
        showInChat(content = {
            garden.insets = WindowInsets.systemBars
            garden.App { Box(Modifier.fillMaxSize().systemBarsPadding().testTag(Garden.PAGE)) }
        }) {
            val view = (onRoot().fetchSemanticsNode().root as ViewRootForTest).view
            val insets = WindowInsetsCompat.Builder().setInsets(statusBars(), Insets.of(0, bar, 0, 0)).build()
            runOnIdle { ViewCompat.dispatchApplyWindowInsets(view, insets) }
            waitForIdle()
            assertEquals(84f + bar, signs().values.first().y)
            assertEquals("beside the line, the bar is above the page, too", 0f + bar, page().top)
            garden.size = 411 to 860
            waitForIdle()
            assertEquals(27f + bar, signs().values.first().y)
            assertEquals("below the line, there is nothing left of it", 54f + bar, page().top)
        }
    }

    @Test
    fun `at the side, the line begins below the clock of the system`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) { colors ->
            fun begins(at: Int): Int {
                val picture = screenshot()
                return (0..99).first { isLike(picture.getPixel(at, it), colors.accentPrimary) }
            }
            assertEquals("without a clock, at the edge", 0, begins(at = 44))
            garden.insets = WindowInsets(top = 24)
            waitForIdle()
            assertEquals(24f, begins(at = 44).toFloat(), 1f)

            sign("Greenhouse").performClick()
            waitForIdle()
            assertEquals("pulled out, it is far away from the clock", 0, begins(at = 368))
        }
    }

    @Test
    fun `across the top, no number at the last sign is cut off`() {
        val garden = Garden(443, 900)
        for ((direction, scale) in listOf(Ltr to 1f, Rtl to 1f, Ltr to 1.3f, Rtl to 2f)) {
            showInChat(fontScale = scale, content = {
                CompositionLocalProvider(LocalLayoutDirection provides direction) { garden.App() }
            }) { colors ->
                // How far the number begins and ends from the edge of the screen.
                fun number(count: Int): Pair<Int, Int> {
                    garden.places = Garden.stops("Inbox").map { it.copy(count = count) }
                    waitForIdle()
                    val picture = screenshot()

                    fun isCyan(away: Int) =
                        (0..24).any {
                            isLike(
                                picture.getPixel(
                                    if (direction ==
                                        Ltr
                                    ) {
                                        442 - away
                                    } else {
                                        away
                                    },
                                    it,
                                ),
                                colors.accentPrimary,
                            )
                        }
                    return (0..60).filter(::isCyan).let { it.last() to it.first() }
                }
                val all = listOf(3, 23, 123).associateWith(::number)
                assertTrue("$direction, $scale: $all", all.values.all { (_, ends) -> ends in 4..8 })
                if (scale ==
                    1f
                ) {
                    assertEquals(
                        "one that has room stays where it is: $all",
                        10f,
                        all.getValue(3).first.toFloat(),
                        1f,
                    )
                }
            }
        }
    }

    @Test
    fun `from right to left all of it is at the other side`() {
        val garden = Garden()
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides Rtl) { garden.App() }
        }) { colors ->
            assertEquals(Rect(0f, 0f, 1204f, 800f), page())
            assertEquals(setOf(1236f), signs().values.mapTo(mutableSetOf()) { it.x })
            val picture = screenshot()
            assertTrue("the peak points at the page", isLike(picture.getPixel(1280 - 70, 84), colors.accentPrimary))
            garden.size = 411 to 860
            waitForIdle()
            val xs = signs().values.map { it.x }
            assertEquals("the first one is at the right", xs.sortedDescending(), xs)
        }
    }

    @Test
    fun `the three dots are cyan when the open page stands behind them, across the top and at the side`() {
        val garden = Garden(443, 970)
        garden.places = Garden.stops("Inbox", "Cluster").map { if (it.id == "inbox") it.copy(count = 3) else it }
        showInChat(content = { garden.App() }) { colors ->
            fun dotsAreCyan(label: String): Boolean {
                val center =
                    onNode(hasContentDescription(label, substring = true) and hasClickAction())
                        .fetchSemanticsNode()
                        .place.center
                val picture = screenshot()
                // The three dots sit centered at (center.x + {-6.4, 0, +6.4}, center.y), well clear of the count badge.
                return (-7..7).any { dx ->
                    (-2..2).any { dy ->
                        isLike(picture.getPixel(center.x.toInt() + dx, center.y.toInt() + dy), colors.accentPrimary)
                    }
                }
            }
            // Across the top: open page on the line -> dots stay gray.
            garden.open = "greenhouse"
            waitForIdle()
            assertEquals("top, on-line open", false, dotsAreCyan("All names"))
            // Across the top: open page behind the dots -> dots turn cyan, and count stays.
            garden.open = "cluster"
            waitForIdle()
            assertEquals("top, hidden place open", true, dotsAreCyan("All names"))
            onNodeWithText("3", useUnmergedTree = true).assertExists()
            // Across the top: open page is a project not on the line -> dots turn cyan.
            garden.open = "bees"
            waitForIdle()
            assertEquals("top, unlisted project open", true, dotsAreCyan("All names"))
            // At the side on a low screen where places stand behind the dots -> dots turn cyan when open is behind them.
            garden.size = 850 to 260
            garden.open = "cluster"
            waitForIdle()
            assertEquals("side, hidden place open", true, dotsAreCyan("More projects"))
            garden.open = "greenhouse"
            waitForIdle()
            assertEquals("side, on-line open", false, dotsAreCyan("More projects"))
        }
    }
}
