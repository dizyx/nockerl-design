package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Recomposer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlStatusDot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** When the pulse of a status dot runs, and what is left of the dot when it does not. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class StatusDotTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it gets paler and comes back`() =
        show(AnimationScale(1f)) {
            assertNotEquals("after 0.8 seconds", TONE, color())
            mainClock.advanceTimeBy(PULSE)
            assertEquals("after 1.6 seconds", TONE, color())
        }

    @Test
    fun `with the animations of the system off it stands still in its full color`() {
        val system = AnimationScale(0f)
        show(system) {
            assertEquals("after 0.8 seconds", TONE, color())
            mainClock.advanceTimeBy(PULSE)
            assertEquals("after 1.6 seconds", TONE, color())
        }
        system.change(to = 1f)
        show(system) {
            assertNotEquals("moving", TONE, color())
            system.change(to = 0f)
            mainClock.advanceTimeBy(PULSE)
            assertEquals("turned off", TONE, color())
        }
    }

    /** It pulses for as long as something runs, so it must cost next to nothing. */
    @Test
    fun `its pulse only draws and never recomposes`() =
        show(AnimationScale(1f)) {
            val before = recompositions()
            mainClock.advanceTimeBy(PULSE)
            assertEquals(before, recompositions())
        }

    /** Shows a dot, half a pulse after it started: that is when it is palest. */
    private fun show(
        system: AnimationScale,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        mainClock.autoAdvance = false
        setContent { NockerlStatusDot(color = Color(TONE), contentDescription = null, size = 20.dp, pulse = true) }
        mainClock.advanceTimeBy(FRAME)
        mainClock.advanceTimeBy(PULSE)
        then()
    }

    private fun ComposeUiTest.color(): Int = screenshot().getPixel(10, 10)

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private companion object {
        val TONE = Color.Magenta.toArgb()
        const val FRAME = 16L
        const val PULSE = 800L
    }
}
