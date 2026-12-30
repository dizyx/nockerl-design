package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Recomposer
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * When [NockerlFacetedBackground] moves, and where it paints.
 *
 * One dp is one pixel here, so the screen is 411 by 891 pixels.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class FacetedBackgroundTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it moves when nobody asked it not to`() =
        show(AnimationScale(1f)) {
            val before = screenshot()
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertFalse(screenshot().sameAs(before))
        }

    @Test
    fun `with the animations of the system off it shows the still frame`() {
        val still = stillFrame()
        show(AnimationScale(0f)) {
            assertTrue("at the start", screenshot().sameAs(still))
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertTrue("later", screenshot().sameAs(still))
        }
    }

    @Test
    fun `it follows the setting while it is on the screen`() {
        val still = stillFrame()
        val system = AnimationScale(1f)
        show(system) {
            assertFalse("moving", screenshot().sameAs(still))
            system.change(to = 0f)
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertTrue("turned off", screenshot().sameAs(still))
            system.change(to = 1f)
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertFalse("turned on again", screenshot().sameAs(still))
        }
    }

    /** Each picture wakes the whole window up, and this lies behind a chat that stays open for hours. */
    @Test
    fun `it paints ten times a second at most, and no triangle jumps from one picture to the next`() =
        show(AnimationScale(1f)) {
            val seen = mutableListOf(reds())
            // Two seconds, on a screen with 60 pictures in each.
            repeat(120) {
                mainClock.advanceTimeByFrame()
                val now = reds()
                if (now != seen.last()) seen += now
            }
            assertTrue("${seen.size}", seen.size in 12..20)
            // On an edge, two triangles and a line lie over each other, and each of them is rounded by itself.
            for ((one, next) in seen.zipWithNext()) {
                val furthest = one.zip(next).maxOf { (was, now) -> abs(was - now) }
                assertTrue("$furthest", furthest <= 2)
            }
        }

    /** A recomposition builds the whole mesh again, so the motion must not cause any. */
    @Test
    fun `its motion only draws and never recomposes`() =
        show(AnimationScale(1f)) {
            val before = recompositions()
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertEquals(before, recompositions())
        }

    @Test
    fun `it stays inside its own edge`() =
        runComposeUiTest {
            setContent {
                Box(modifier = Modifier.fillMaxSize().background(Color.Magenta)) {
                    NockerlFacetedBackground(modifier = Modifier.padding(EDGE.dp), animate = false)
                }
            }
            val screen = screenshot()
            val pixels = IntArray(screen.width * screen.height)
            screen.getPixels(pixels, 0, screen.width, 0, 0, screen.width, screen.height)
            val painted = pixels.indices.filter { pixels[it] != Color.Magenta.toArgb() }
            assertEquals("left", EDGE, painted.minOf { it % screen.width })
            assertEquals("right", screen.width - EDGE - 1, painted.maxOf { it % screen.width })
            assertEquals("top", EDGE, painted.first() / screen.width)
            assertEquals("bottom", screen.height - EDGE - 1, painted.last() / screen.width)
        }

    /** Shows the background in full size, two seconds after it started. */
    private fun show(
        system: AnimationScale,
        animate: Boolean = true,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        mainClock.autoAdvance = false
        setContent {
            NockerlTheme(mode = ThemeMode.DARK) { NockerlFacetedBackground(animate = animate) }
        }
        mainClock.advanceTimeBy(2_000)
        then()
    }

    /** What `animate = false` shows, now and some seconds later. */
    private fun stillFrame(): Bitmap {
        lateinit var still: Bitmap
        show(AnimationScale(1f), animate = false) {
            still = screenshot()
            mainClock.advanceTimeBy(SOME_SECONDS)
            assertTrue("animate = false", screenshot().sameAs(still))
        }
        return still
    }

    /** How much red there is, from 0 to 255, in every tenth place of the screen. */
    private fun ComposeUiTest.reds(): List<Int> {
        val picture = screenshot()
        return List(40 * 89) { picture.getPixel(it % 40 * 10, it / 40 * 10) shr 16 and 0xFF }
    }

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private companion object {
        const val SOME_SECONDS = 4_000L
        const val EDGE = 60
    }
}
