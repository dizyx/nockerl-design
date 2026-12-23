package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlNavSurface
import com.dizyx.nockerl.design.components.NockerlNavSurfaceMode
import com.dizyx.nockerl.design.components.NockerlNavSurfaceStyle
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What [NockerlNavSurface] does with a touch when it is a drawer, what shows through it, and the
 * color it gives to text.
 *
 * The panel is 248 dp wide and has one row at its top. The screen is 411 dp wide, so
 * [EMPTY_SPOT] is on the panel and [BESIDE] is on the dimmed app next to it.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xhdpi")
class NavSurfaceTest {
    private var closed = 0
    private var row = 0
    private var appBehind = 0

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap on an empty spot of the panel does not close the drawer`() {
        runComposeUiTest {
            showDrawer(onScrimClick = { closed++ })
            tap(EMPTY_SPOT)
            assertEquals("closed", 0, closed)
            assertEquals("reached the app behind", 0, appBehind)
        }
    }

    @Test
    fun `a tap beside the panel closes the drawer`() {
        runComposeUiTest {
            showDrawer(onScrimClick = { closed++ })
            tap(BESIDE)
            assertEquals("closed", 1, closed)
            assertEquals("reached the app behind", 0, appBehind)
        }
    }

    @Test
    fun `a tap on a row reaches the row`() {
        runComposeUiTest {
            showDrawer(onScrimClick = { closed++ })
            onNodeWithText("Files").performTouchInput { click() }
            waitForIdle()
            assertEquals("row", 1, row)
            assertEquals("closed", 0, closed)
        }
    }

    @Test
    fun `without a handler the dimmed app still gets no taps`() {
        runComposeUiTest {
            showDrawer(onScrimClick = null)
            tap(BESIDE)
            tap(EMPTY_SPOT)
            assertEquals("reached the app behind", 0, appBehind)
        }
    }

    @Test
    fun `a drawer hides the app behind it, and a sidebar does not`() {
        for (mode in NockerlNavSurfaceMode.entries) {
            var solid = Color.Unspecified
            runComposeUiTest {
                setContent {
                    NockerlTheme(mode = ThemeMode.DARK) {
                        solid = LocalNockerlColors.current.chromeSurface
                        Box(modifier = Modifier.fillMaxSize().background(Color.Magenta)) {
                            NockerlNavSurface(mode = mode) {}
                        }
                    }
                }
                val (x, y) = with(density) { EMPTY_SPOT.x.dp.roundToPx() to EMPTY_SPOT.y.dp.roundToPx() }
                val panel = screenshot().getPixel(x, y)
                assertEquals("$mode is solid", mode == NockerlNavSurfaceMode.OVERLAY, panel == solid.toArgb())
            }
        }
    }

    @Test
    fun `text without a color of its own is readable in both themes and styles`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (style in NockerlNavSurfaceStyle.entries) {
                var given = Color.Unspecified
                var expected = Color.Unspecified
                runComposeUiTest {
                    setContent {
                        NockerlTheme(mode = mode) {
                            expected = LocalNockerlColors.current.onChrome
                            NockerlNavSurface(surface = style) { given = LocalContentColor.current }
                        }
                    }
                    waitForIdle()
                }
                assertEquals("$mode $style", expected, given)
            }
        }
    }

    private fun ComposeUiTest.showDrawer(onScrimClick: (() -> Unit)?) =
        setContent {
            NockerlTheme(mode = ThemeMode.DARK) {
                Box(modifier = Modifier.fillMaxSize()) {
                    Box(modifier = Modifier.fillMaxSize().clickable { appBehind++ })
                    NockerlNavSurface(
                        modifier = Modifier.fillMaxSize(),
                        mode = NockerlNavSurfaceMode.OVERLAY,
                        onScrimClick = onScrimClick,
                    ) {
                        Text(text = "Files", modifier = Modifier.clickable { row++ })
                    }
                }
            }
        }

    private fun ComposeUiTest.tap(at: Offset) {
        onRoot().performTouchInput { click(Offset(at.x.dp.toPx(), at.y.dp.toPx())) }
        waitForIdle()
    }

    private companion object {
        val EMPTY_SPOT = Offset(120f, 600f)
        val BESIDE = Offset(330f, 400f)
    }
}
