package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.graphics.Rect
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlStep
import com.dizyx.nockerl.design.components.NockerlStepper
import com.dizyx.nockerl.design.components.NockerlStepperOrientation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The geometry of the stepper, read from its real pixels, at 3 pixels per dp. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class StepperTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the discs are round in both directions, in every state`() {
        val states: Map<String, Triple<Int, Int?, (NockerlColors) -> Color>> =
            mapOf(
                "done" to Triple(1, null) { it.accentPrimary },
                "current" to Triple(0, null) { it.accentPrimary },
                "failed" to Triple(0, 0) { it.statusError },
                "upcoming" to Triple(-1, null) { it.canvasAlt },
            )
        for (orientation in NockerlStepperOrientation.entries) {
            for ((state, step) in states) {
                val (current, errorAt, fill) = step
                show(steps = 1, current, errorAt, orientation) { colors ->
                    val disc = screenshot().boundsOf(fill(colors))
                    val place = "$orientation, $state: ${disc.width()} by ${disc.height()}"
                    // 32 dp, less the light or the shade on the upper edge and the outline of an upcoming one.
                    assertTrue(place, disc.width() in 84..96 && disc.height() in 84..96)
                }
            }
        }
    }

    @Test
    fun `the line of the horizontal stepper runs through the middle of the discs`() =
        show(steps = 2, current = 1, errorAt = null, NockerlStepperOrientation.HORIZONTAL) { colors ->
            val picture = screenshot()
            // The first disc is in a column of 72 dp, and the line begins right after it.
            val disc = picture.boundsOf(colors.accentPrimary, until = 72 * 3)
            val line = picture.boundsOf(colors.accentPrimary, from = 80 * 3, until = 100 * 3)
            assertEquals(9, line.height())
            assertEquals(disc.bottom - 48f, line.exactCenterY(), 1f)
        }

    private fun show(
        steps: Int,
        current: Int,
        errorAt: Int?,
        orientation: NockerlStepperOrientation,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = runComposeUiTest {
        lateinit var colors: NockerlColors
        setContent {
            NockerlTheme {
                colors = LocalNockerlColors.current
                // Without words, so that there is nothing but the discs and the lines.
                NockerlStepper(
                    steps = List(steps) { NockerlStep("") },
                    current = current,
                    errorAt = errorAt,
                    orientation = orientation,
                    modifier = Modifier.width(300.dp),
                )
            }
        }
        waitForIdle()
        then(colors)
    }

    /** The smallest box around every pixel of [color], between the columns [from] and [until]. */
    private fun Bitmap.boundsOf(
        color: Color,
        from: Int = 0,
        until: Int = width,
    ): Rect {
        val pixels = IntArray(width * height)
        getPixels(pixels, 0, width, 0, 0, width, height)
        val found = pixels.indices.filter { pixels[it] == color.toArgb() && it % width in from until until }
        val columns = found.map { it % width }
        val rows = found.map { it / width }
        return Rect(columns.min(), rows.min(), columns.max() + 1, rows.max() + 1)
    }
}
