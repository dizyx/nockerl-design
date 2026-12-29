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
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsCompat.Type.statusBars
import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import com.dizyx.nockerl.design.components.NockerlNavMark.FAILED
import com.dizyx.nockerl.design.components.NockerlNavMark.NEW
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
                val ys = listOf(132, 180, 228, 276, 338, 386, high - 82, high - 34).map { it.toFloat() }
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
            val all = listOf("Main", "PM", "Builder 1", "Builder 2", "Watering", "Weather", "Inbox", "Files")
            assertEquals(all, names())
            garden.session("builder2") { copy(mark = ASKS) }
            garden.others = garden.others.map { it.copy(works = true) }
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
        garden.session("pm") { copy(enabled = false) }
        showInChat(content = { garden.App { Text("This is $it") } }) {
            sign("Main").assertIsSelected()
            sign("Weather").assertIsNotSelected().performClick().assertIsSelected()
            onNodeWithText("This is weather").assertExists()
            onNodeWithText("This is main").assertDoesNotExist()
            sign("PM").assertIsNotEnabled().performClick()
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
            val at = signs().getValue("Builder 1, Greenhouse")
            for (away in listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))) {
                garden.open = "main"
                tap(at + away)
                assertEquals("$away", "builder1", garden.open)
            }
            tap(at + Offset(40f, 0f))
            assertEquals(1, taps)
            assertEquals(4, garden.tapped.size)
        }
    }

    @Test
    fun `whoever has no room is not there for anybody`() {
        val garden = Garden(411, 860)
        garden.sessions = Garden.stops("Main", "PM", "Builder 1", "Builder 2", "Builder 3", "Builder 4", "Builder 5")
        garden.session("builder4") { copy(works = true) }
        garden.others = garden.others.map { it.copy(mark = FAILED) }
        showInChat(content = { garden.App() }) {
            val seen = listOf("Main", "PM", "Builder 1", "Builder 4", "Watering", "Weather")
            assertEquals("whoever sleeps leaves first, and the last one before the others", seen, names())
            sign("Builder 5").assertDoesNotExist()
            garden.session("builder5") { copy(mark = ASKS) }
            waitForIdle()
            val now = listOf("Main", "PM", "Builder 4", "Builder 5", "Watering", "Weather")
            assertEquals("and whoever waits comes back", now, names())
        }
    }

    @Test
    fun `there are more signs than anybody can count, and the open one is there`() {
        val garden = Garden(1280, 800)
        garden.sessions = Garden.stops(*Array(100) { "Builder ${it + 1}" })
        garden.open = "builder87"
        showInChat(content = { garden.App() }) {
            assertTrue("${names()}", "Builder 87" in names())
            val ys = signs().values.map { it.y }
            assertTrue("nobody stands on somebody else", ys.zipWithNext { one, next -> next - one }.all { it >= 48 })
            assertEquals(
                "the peak is at the open one",
                signs().getValue("Builder 87, Greenhouse").y,
                screenshot().peak(it.accentPrimary),
                1f,
            )
        }
    }

    @Test
    fun `the peak runs along the line to the open one`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) { colors ->
            assertEquals(132f, screenshot().peak(colors.accentPrimary), 1f)
            mainClock.autoAdvance = false
            garden.open = "weather"
            val ways = List(30) { frame().frame().screenshot().peak(colors.accentPrimary) }
            assertEquals("at the end it is there", 386f, ways.last(), 1f)
            val steps = ways.zipWithNext { one, next -> next - one }
            assertTrue("it never jumps: $steps", steps.all { abs(it) < 100 })
            assertTrue(
                "it passes the ones in between: $ways",
                listOf(180f, 228f, 276f).all { y ->
                    ways.any {
                        abs(it - y) <
                            30
                    }
                },
            )
            assertTrue("and goes a hair too far at most: ${ways.max()}", ways.max() < 392)
        }
    }

    @Test
    fun `somebody new gets room, and whoever goes leaves none`() {
        val garden = Garden()
        showInChat(content = { garden.App() }) {
            mainClock.autoAdvance = false
            val before = signs()
            garden.sessions = Garden.stops("Main", "PM", "Review", "Builder 1", "Builder 2")
            val ways = List(60) { frame().signs() }
            val builder = ways.map { it.getValue("Builder 1, Greenhouse").y }
            assertEquals("it begins where it was", 228f, builder.first(), 12f)
            assertEquals("and makes room", 276f, builder.last(), 0f)
            assertTrue("without a jump: $builder", builder.zipWithNext { one, next -> next - one }.all { it < 12 })
            assertEquals(
                "the new one is at its place at once",
                setOf(228f),
                ways
                    .mapNotNull {
                        it["Review, Greenhouse"]?.y
                    }.toSet(),
            )
            assertEquals("above it, nobody moves", 1, ways.map { it["PM, Greenhouse"] }.toSet().size)
            assertEquals("at the other end neither", 1, ways.map { it["Files"] }.toSet().size)

            garden.sessions = Garden.stops("Main", "PM", "Builder 1", "Builder 2")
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
            assertEquals(listOf(132f, 180f, 228f, 276f, 338f, 386f), signs().values.map { it.y }.take(6))
            assertEquals(132f, screenshot().peak(colors.accentPrimary), 1f)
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
            garden.sessions = Garden.stops("Main", "Review", "Builder 1")
            repeat(4) { frame() }
            assertEquals(listOf(132f, 180f, 228f), signs().values.map { it.y }.take(3))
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
            garden.sessions = Garden.stops("Main", "Review", "PM", "Builder 1", "Builder 2")
            garden.others = emptyList()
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
            repeat(3) { onNodeWithText("main: $it").performClick() }
            sign("PM").performClick()
            onNodeWithText("pm: 0").assertExists()
            sign("Main").performClick()
            onNodeWithText("main: 3").assertExists()
        }
    }

    @Test
    fun `a screen reader hears who it is, and why somebody should go there`() {
        turnScreenReaderOn()
        val garden = Garden()
        garden.session("builder1") { copy(works = true) }
        garden.session("builder2") { copy(mark = ASKS) }
        garden.others = garden.others.map { it.copy(works = true, mark = FAILED) }
        garden.places =
            listOf(NockerlNavStop("inbox", "Inbox", count = 3), NockerlNavStop("files", "Files", mark = NEW))
        showInChat(content = { garden.App { Text("The page") } }) {
            val all =
                listOf(
                    "Greenhouse",
                    "Main, Greenhouse",
                    "PM, Greenhouse",
                    "Builder 1, Greenhouse, works",
                    "Builder 2, Greenhouse, waits for an answer",
                    "Watering, works, failed",
                    "Weather, works, failed",
                    "Inbox, 3 new",
                    "Files, something new",
                )
            assertEquals("the line first, and then the page", all + "The page", readingOrder())
            val does = { name: String -> sign(name).fetchSemanticsNode().config[SemanticsActions.OnClick].label }
            assertEquals(listOf("Show the names", null), listOf(does("Main"), does("PM")))
            sign("Main").performClick()
            assertEquals("Hide the names", does("Main"))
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
            assertEquals(132f + bar, signs().values.first().y)
            assertEquals("beside the line, the bar is above the page, too", 0f + bar, page().top)
            garden.size = 411 to 860
            waitForIdle()
            assertEquals(27f + bar, signs().values.first().y)
            assertEquals("below the line, there is nothing left of it", 54f + bar, page().top)
        }
    }

    @Test
    fun `from right to left all of it is at the other side`() {
        val garden = Garden()
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { garden.App() }
        }) { colors ->
            assertEquals(Rect(0f, 0f, 1204f, 800f), page())
            assertEquals(setOf(1236f), signs().values.mapTo(mutableSetOf()) { it.x })
            val picture = screenshot()
            assertTrue("the peak points at the page", isLike(picture.getPixel(1280 - 70, 132), colors.accentPrimary))
            garden.size = 411 to 860
            waitForIdle()
            val xs = signs().values.map { it.x }
            assertEquals("the first one is at the right", xs.sortedDescending(), xs)
        }
    }
}
