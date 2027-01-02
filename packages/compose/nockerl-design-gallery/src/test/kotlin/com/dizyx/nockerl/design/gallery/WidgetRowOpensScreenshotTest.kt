package com.dizyx.nockerl.design.gallery

import android.provider.Settings
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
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

/** A row in a large widget that opens: closed, open, while its button works, done, a long one that the list has followed, and failed. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w886dp-h1320dp-port-hdpi")
class WidgetRowOpensScreenshotTest(
    private val mode: ThemeMode,
) {
    /** A moving thing stands still in a picture. An endless animation would also keep the test from ever ending. */
    @Before
    fun host() {
        declareHostActivity()
        val settings = RuntimeEnvironment.getApplication().contentResolver
        Settings.Global.putFloat(settings, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    @Test
    fun `a row that opens`() =
        showInChat(mode, 1.5f, content = {
            Box(Modifier.size(886.dp, 1320.dp).testTag(PICTURE)) { GalleryWidgetRowOpens() }
        }) {
            onNodeWithTag(PICTURE).captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/widget-row-opens.png",
            )
        }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
