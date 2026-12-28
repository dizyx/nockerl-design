package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of what is only there after a tap. All others are in [ComponentGalleryScreenshotTest]. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class OpenedScreenshotTest(
    private val mode: ThemeMode,
    private val width: Int,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `both rows of a subagent, and the question behind Stop`() {
        val density = if (width == PHONE) 3f else 1.5f
        RuntimeEnvironment.setQualifiers("w${width}dp-h2400dp-${if (width == PHONE) "xxhdpi" else "hdpi"}")
        showInChat(mode, density, content = { Box(Modifier.testTag(PICTURE)) { SubagentWithEverything() } }) {
            onNode(hasContentDescription("Stop Find all uses", substring = true)).performClick()
            for (row in listOf("Model calls", "Steps")) onNode(hasText(row, substring = true)).performClick()
            waitForIdle()
            val name = if (width == PHONE) "subagents-opened" else "subagents-opened-${width}dp"
            onNodeWithTag(PICTURE).captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")
        }
    }

    companion object {
        private const val PHONE = 411
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}, {1}")
        fun cases(): List<Array<Any>> =
            listOf(ThemeMode.DARK, ThemeMode.LIGHT).flatMap { mode ->
                listOf(PHONE, FOLDABLE).map { width -> arrayOf<Any>(mode, width) }
            }
    }
}
