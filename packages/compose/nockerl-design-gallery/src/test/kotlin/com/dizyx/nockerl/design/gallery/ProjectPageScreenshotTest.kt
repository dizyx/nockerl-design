package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.AndroidComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of the About sheet on a phone. A sheet has a window of its own, so the gallery can't show it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-xxhdpi")
class ProjectPageScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `on a phone, a tap on the name opens About in a sheet`() =
        runComposeUiTest {
            runOnUiThread { (this as AndroidComposeUiTest<*>).activity?.actionBar?.hide() }
            var tool by mutableStateOf<String?>(null)
            setContent {
                NockerlTheme(mode = mode) {
                    GreenhouseInApp(443, 970, tool = tool, onTool = { tool = it })
                }
            }
            waitForIdle()
            onNode(hasText("Greenhouse")).performClick()
            rests()
            onAllNodes(isRoot()).onLast().captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/projectpage-about-443dp.png",
            )
        }

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
