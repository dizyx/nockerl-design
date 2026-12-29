package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSessionState.ASKS
import com.dizyx.nockerl.design.components.NockerlSessionState.WORKS
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of the pill after a finger has pulled the sessions along. At rest, it is in the gallery. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-xxhdpi")
class SessionChipsBarScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the open one stays at the edge, and the hand of the one behind it stands beside it`() {
        val sessions = GreenhouseSessions.map { it.copy(state = if (it.id == "pm") ASKS else WORKS) }
        showInChat(mode, density = 3f, content = {
            Box(Modifier.testTag(PICTURE).padding(12.dp)) { Bar(sessions) }
        }) {
            onNode(hasScrollAction()).performTouchInput {
                swipe(center, center - Offset(240f * 3, 0f), durationMillis = 900)
            }
            waitForIdle()
            onNodeWithTag(PICTURE).captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/sessionchipsbar-pulled.png",
            )
        }
    }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
