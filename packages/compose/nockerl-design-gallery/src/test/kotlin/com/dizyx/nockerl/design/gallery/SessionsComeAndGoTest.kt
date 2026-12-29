package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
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

/** A session that comes into the pill, and one that goes, picture by picture. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class SessionsComeAndGoTest {
    private var project by mutableStateOf("Greenhouse")
    private var open by mutableStateOf("a")
    private var sessions by mutableStateOf(listOf("a", "b", "c").map(::session))
    private var direction = LayoutDirection.Ltr
    private val heard = mutableListOf<String>()

    private fun session(id: String) = NockerlSession(id, "Session $id")

    @Before
    fun host() = declareHostActivity()

    private fun show(
        system: AnimationScale = AnimationScale(1f),
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        setContent {
            NockerlTheme {
                CompositionLocalProvider(LocalDensity provides Density(1f), LocalLayoutDirection provides direction) {
                    Box(Modifier.padding(12.dp)) {
                        NockerlSessionChipsBar(
                            sessions = sessions,
                            open = open,
                            onOpen = { heard += it },
                            title = project,
                            onAdd = {},
                        )
                    }
                }
            }
        }
        waitForIdle()
        mainClock.autoAdvance = false
        then()
    }

    private val plus = hasContentDescription("New session")

    private fun called(id: String): SemanticsMatcher = hasContentDescription("Session $id") and hasClickAction()

    private fun ComposeUiTest.place(of: SemanticsMatcher): Rect = onNode(of).fetchSemanticsNode().place

    private fun ComposeUiTest.isThere(id: String) = onAllNodes(called(id)).fetchSemanticsNodes().isNotEmpty()

    /** So many pictures, and where something is in each of them. */
    private fun ComposeUiTest.follow(
        of: SemanticsMatcher,
        pictures: Int = 40,
    ): List<Float> =
        List(pictures) {
            mainClock.advanceTimeByFrame()
            waitForIdle()
            place(of).left
        }

    private fun farthest(steps: List<Float>) = steps.zipWithNext { one, other -> abs(other - one) }.max()

    @Test
    fun `one that goes gives its place back, and the others come closer`() =
        show {
            val (gone, last) = place(called("b")) to place(called("c"))
            runOnIdle { sessions = sessions.filter { it.id != "b" } }
            val way = listOf(last.left) + follow(called("c"))
            assertEquals("it stands where he stood", gone.left, way.last(), 0.6f)
            assertTrue("never back: $way", way.zipWithNext().all { (one, other) -> other <= one })
            assertTrue("no picture goes further than a third: $way", farthest(way) < (last.left - gone.left) / 3)
            // The first three pictures are the ones in which the app hears of it, and then it has fifteen.
            assertTrue("after a quarter of a second it is there: $way", way[18] - way.last() < 2.5f)
        }

    @Test
    fun `nobody can click on one that goes, and a screen reader doesn't hear it`() =
        show {
            val gone = place(called("b"))
            runOnIdle { sessions = sessions.filter { it.id != "b" } }
            follow(called("c"), pictures = 4)
            assertTrue("it is not there for a screen reader", !isThere("b"))
            onRoot().performTouchInput { click(gone.centerLeft + Offset(8f, 0f)) }
            follow(called("c"))
            assertEquals(emptyList<String>(), heard)
        }

    @Test
    fun `one that comes grows into its place`() =
        show {
            val before = place(called("b")).left
            runOnIdle { sessions = listOf("a", "x", "b", "c").map(::session) }
            val way = listOf(before) + follow(called("b"))
            assertEquals("it stands where the next one was", before, place(called("x")).left, 0.6f)
            assertEquals("and has all of its room", place(called("x")).right + 6, way.last(), 0.6f)
            assertTrue("never back: $way", way.zipWithNext().all { (one, other) -> other >= one })
            assertTrue("no picture goes further than a third: $way", farthest(way) < (way.last() - before) / 3)
        }

    @Test
    fun `whoever changes his mind in between sees it turn around`() =
        show {
            val all = sessions
            val start = place(called("c")).left
            runOnIdle { sessions = all.filter { it.id != "b" } }
            val away = follow(called("c"), pictures = 7)
            val end = place(called("a")).right + 6
            assertTrue("it is on its way: $away", away.last() < start - 20 && away.last() > end)
            runOnIdle { sessions = all }
            val back = away + follow(called("c"))
            assertEquals("and back: $back", start, back.last(), 0.6f)
            assertTrue("it doesn't jump: $back", farthest(back) < 20)
            assertTrue("one can click on it again", isThere("b"))
        }

    @Test
    fun `when a new one is open, the row goes along, and it is in view all the time`() {
        sessions = ('a'..'f').map { session("$it") }
        show {
            val row = place(hasScrollAction()).deflate(4f)
            assertTrue("there is no room for it", place(plus).left > row.right)
            runOnIdle {
                sessions = sessions + session("x")
                open = "x"
            }
            follow(plus, pictures = 1)
            val way = follow(called("x"))
            assertTrue("from the right: $way", way.all { it <= row.right })
            assertTrue("it doesn't jump: $way", farthest(way) < place(called("x")).width / 3)
            assertTrue("$row $way", place(called("x")).run { left >= row.left && right <= row.right + 1 })
        }
    }

    @Test
    fun `sessions that come after the pill bring the open one into view`() {
        val all = ('a'..'h').map { session("$it") }
        sessions = emptyList()
        open = "h"
        show {
            runOnIdle { sessions = all }
            follow(plus)
            val row = place(hasScrollAction()).deflate(4f)
            assertTrue(place(called("h")).run { left >= row.left && right <= row.right + 1 })
            assertTrue("nobody stands in the way of the last one", place(called("g")).right <= place(called("h")).left)
        }
    }

    @Test
    fun `another project is simply there`() =
        show {
            runOnIdle {
                project = "Pond"
                sessions = listOf("a", "x").map(::session)
            }
            val way = follow(plus, pictures = 3)
            assertEquals("nothing moves", 0f, farthest(way.drop(1)), 0.1f)
            assertEquals("the plus is right behind them", place(called("x")).right + 6, way.last(), 0.6f)
        }

    @Test
    fun `from right to left it is the other way around`() {
        direction = LayoutDirection.Rtl
        show {
            val (gone, last) = place(called("b")) to place(called("c"))
            runOnIdle { sessions = sessions.filter { it.id != "b" } }
            val way = listOf(last.left) + follow(called("c"))
            assertEquals(gone.right, place(called("c")).right, 0.6f)
            assertTrue("$way", way.zipWithNext().all { (one, other) -> other >= one })
        }
    }

    @Test
    fun `with the animations off, everything is there at once`() =
        show(AnimationScale(0f)) {
            val gone = place(called("b"))
            runOnIdle { sessions = sessions.filter { it.id != "b" } }
            assertEquals(gone.left, follow(called("c"), pictures = 3).last(), 0.6f)
        }
}
