package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Recomposer
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlJobRow
import com.dizyx.nockerl.design.components.NockerlJobState
import com.dizyx.nockerl.design.components.NockerlSpinner
import com.dizyx.nockerl.design.components.NockerlSpinnerSize
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.atan2

/** How a spinner turns, when it does not, and what a screen reader says about it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class SpinnerTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it turns to the right, once in 0_85 seconds`() =
        show(AnimationScale(1f)) {
            val start = direction()
            for (step in 1..5) {
                mainClock.advanceTimeBy(STEP)
                val turned = step * STEP * 360f / 850f % 360
                assertEquals("after ${step * STEP} milliseconds", turned, (direction() - start + 360) % 360, 2f)
            }
        }

    @Test
    fun `with the animations of the system off it stands still`() {
        val system = AnimationScale(0f)
        show(system) {
            assertEquals("the beginning", BEGINNING, direction(), 1f)
            mainClock.advanceTimeBy(300)
            assertEquals("later", BEGINNING, direction(), 1f)
        }
    }

    /** It turns for as long as something takes, so it must cost next to nothing. */
    @Test
    fun `it only turns and never recomposes`() =
        show(AnimationScale(1f)) {
            val before = recompositions()
            mainClock.advanceTimeBy(850)
            assertEquals(before, recompositions())
        }

    @Test
    fun `it is as large as an app wants it, and its line grows along`() =
        showInChat(density = 3f, content = {
            Box(Modifier.testTag("36")) { NockerlSpinner(size = NockerlSpinnerSize.LG, color = TONE) }
            Box(Modifier.testTag("72")) {
                NockerlSpinner(Modifier.size(72.dp), size = NockerlSpinnerSize.LG, color = TONE)
            }
        }) {
            val (small, large) =
                listOf("36", "72").map { tag ->
                    val place = onNodeWithTag(tag).fetchSemanticsNode().place
                    assertEquals("how wide", tag.toInt(), (place.width / 3).toInt())
                    screenshot().colors(place).count { it == TONE.toArgb() }
                }
            assertEquals("twice as long, and twice as thick", 4f, large / small.toFloat(), 0.3f)
        }

    @Test
    fun `a screen reader says that something is in progress, and what`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlSpinner(Modifier.testTag("one"))
            NockerlSpinner(Modifier.testTag("other"), contentDescription = "Loading the file")
        }) {
            assertEquals(listOf("Loading the file"), readingOrder())
            assertEquals("ProgressBar, In progress", heardAbout("one"))
            assertEquals("ProgressBar, In progress", heardAbout("other"))
        }
    }

    @Test
    fun `a job says that it runs`() {
        turnScreenReaderOn()
        showInChat(content = { NockerlJobRow(title = "All tests", state = NockerlJobState.RUNNING) }) {
            assertEquals(listOf("Running", "All tests"), readingOrder())
        }
    }

    private fun show(
        system: AnimationScale,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        mainClock.autoAdvance = false
        setContent { NockerlSpinner(Modifier.size(SIZE.dp), color = TONE) }
        mainClock.advanceTimeBy(16)
        then()
    }

    /** Where the middle of the line is, seen from the middle of the spinner. 0 is at the right, and 90 at the bottom. */
    private fun ComposeUiTest.direction(): Float {
        val picture = screenshot()
        val side = SIZE * 3
        val seen = (0 until side * side).filter { picture.getPixel(it % side, it / side) == TONE.toArgb() }
        val (x, y) = seen.map { it % side - side / 2f }.average() to seen.map { it / side - side / 2f }.average()
        return Math.toDegrees(atan2(y, x)).toFloat()
    }

    private fun recompositions(): Long = Recomposer.runningRecomposers.value.sumOf { it.changeCount }

    private companion object {
        val TONE = Color.Magenta
        const val SIZE = 40

        /** Thirteen pictures of a test, a little less than a quarter of the way. */
        const val STEP = 208L

        /** The line begins at the right and goes on for three eighths of the circle. */
        const val BEGINNING = 67.6f
    }
}
