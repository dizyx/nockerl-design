package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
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
    /** The system setting, the way Compose passes it on. It is 0 when somebody turned animations off. */
    private class AnimationScale(
        now: Float,
    ) : MotionDurationScale {
        override var scaleFactor by mutableFloatStateOf(now)

        fun change(to: Float) = Snapshot.withMutableSnapshot { scaleFactor = to }
    }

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

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private companion object {
        const val SOME_SECONDS = 4_000L
        const val EDGE = 60
    }
}
