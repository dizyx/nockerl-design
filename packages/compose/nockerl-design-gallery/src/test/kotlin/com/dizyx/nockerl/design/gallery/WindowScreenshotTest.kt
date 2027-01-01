package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.AndroidComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of a window with a form. It has a window of its own, so the gallery can't show it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-xxhdpi")
class WindowScreenshotTest(
    private val mode: ThemeMode,
) {
    private val its = TaskWindow()

    /** How high the keyboard of the phone is, in dp. */
    private var typing by mutableIntStateOf(0)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `on a phone it comes from below`() = save("window-443dp")

    @Test
    fun `right above the keyboard of the phone`() = save("window-keyboard-443dp", keyboard = 300)

    @Test
    @Config(fontScale = 1.3f)
    fun `with large letters`() = save("window-large-font-443dp")

    @Test
    fun `too long for a phone`() {
        its.steps = 6
        its.hasActions = true
        its.title = "The tomatoes in the greenhouse need water"
        save("window-long-443dp")
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `in the middle of a foldable`() = save("window-852dp")

    @Test
    @Config(qualifiers = "w1280dp-h800dp-hdpi")
    fun `in the middle of a tablet`() {
        its.hasActions = true
        save("window-1280dp")
    }

    private fun save(
        name: String,
        keyboard: Int = 0,
    ) = runComposeUiTest {
        // The bar of a plain activity is no part of the app.
        runOnUiThread { (this as AndroidComposeUiTest<*>).activity?.actionBar?.hide() }
        var density = 1f
        setContent {
            density = LocalDensity.current.density
            NockerlTheme(mode = mode) {
                NockerlFacetedBackground(Modifier.fillMaxSize()) { Text("Tasks", Modifier.padding(20.dp)) }
                its.Show()
                if (typing > 0) Keyboard()
            }
        }
        waitForIdle()
        if (keyboard > 0) {
            keyboardInWindow((keyboard * density).toInt())
            typing = keyboard
            waitForIdle()
        }
        onAllNodes(isRoot())[windows() - 1]
            .captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")
    }

    /** It lies above everything, as the one of a phone does. */
    @Composable
    private fun Keyboard() =
        Popup(AtLowerEdge) {
            val colors = LocalNockerlColors.current
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(typing.dp)
                    .background(colors.canvasAlt)
                    .padding(20.dp),
                contentAlignment = Alignment.TopCenter,
            ) { Text("The keyboard of a phone", color = colors.onCanvas) }
        }

    private object AtLowerEdge : PopupPositionProvider {
        override fun calculatePosition(
            anchorBounds: IntRect,
            windowSize: IntSize,
            layoutDirection: LayoutDirection,
            popupContentSize: IntSize,
        ) = IntOffset(0, windowSize.height - popupContentSize.height)
    }

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
