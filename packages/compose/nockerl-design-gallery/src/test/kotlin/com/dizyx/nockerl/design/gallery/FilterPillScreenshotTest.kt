package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The filter of a page on its way, a tenth of a second after a tap. At rest, it is in the gallery. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class FilterPillScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a mountain comes out of the pill`() = picture("opens", isOpen = false)

    @Test
    fun `the card sinks, and its peak goes last`() = picture("closes", isOpen = true)

    private fun picture(
        name: String,
        isOpen: Boolean,
    ) {
        RuntimeEnvironment.setQualifiers("w443dp-h986dp-hdpi")
        showInChat(mode, 1.5f, content = {
            val size = Modifier.size(443.dp, 860.dp).testTag(PICTURE)
            WidgetsPage(size, Chosen, isOpen, animates = false)
        }) {
            mainClock.autoAdvance = false
            onNode(hasContentDescription("Filter, ", substring = true)).performClick()
            repeat(6) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val file = "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/filterpill-$name-443dp.png"
            onNodeWithTag(PICTURE).captureRoboImage(file)
        }
    }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun cases(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
