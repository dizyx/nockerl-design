package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlAppShell
import com.dizyx.nockerl.design.components.NockerlFormSection
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.dizyx.nockerl.design.tokens.nockerlCardGradient
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The color that text gets when it has none of its own, inside each container that has a surface.
 * Without one it would be black, which nobody can read on a dark card.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class DefaultTextColorTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `text on a card has the color of card text`() =
        check(ground = { it.cardSurface1 }, text = { it.onCard }) { NockerlCard { it() } }

    @Test
    fun `text on a surface has the color of card text`() =
        check(ground = { it.cardSurface1 }, text = { it.onCard }) { NockerlSurface { it() } }

    @Test
    fun `text in a form section has the color of card text, also in its footer`() {
        check(ground = { it.cardSurface1 }, text = { it.onCard }) { NockerlFormSection(title = "Profile") { it() } }
        check(ground = { it.cardSurface1 }, text = { it.onCard }) {
            NockerlFormSection(title = "Profile", footer = { it() }) {}
        }
    }

    @Test
    fun `text on the page of the app shell has the color of canvas text`() =
        check(ground = { it.chatBg }, text = { it.onCanvas }) {
            NockerlAppShell(nav = {}, animateBackground = false) { it() }
        }

    @Test
    fun `a surface in another color of the palette gets the text that belongs to it`() {
        val fills =
            listOf(
                NockerlColors::canvas to NockerlColors::onCanvas,
                NockerlColors::canvasAlt to NockerlColors::onCanvas,
                NockerlColors::chatBg to NockerlColors::onCanvas,
                NockerlColors::cardSurface2 to NockerlColors::onCard,
                NockerlColors::cardSurface3 to NockerlColors::onCard,
                NockerlColors::cardAlt to NockerlColors::onCardAlt,
                NockerlColors::cardAlt2 to NockerlColors::onCardAlt,
                NockerlColors::chromeSurface to NockerlColors::onChrome,
                NockerlColors::userCard to NockerlColors::onUserCard,
                NockerlColors::userCard2 to NockerlColors::onUserCard,
            )
        for ((ground, text) in fills) {
            check(ground, text) { NockerlSurface(color = ground(LocalNockerlColors.current)) { it() } }
        }
    }

    @Test
    fun `a cyan surface gets onAccent`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            val (given, colors) =
                textColor(mode) { NockerlSurface(color = LocalNockerlColors.current.accentPrimary) { it() } }
            assertEquals("$mode", colors.onAccent, given)
        }
    }

    @Test
    fun `a surface with one of our own gradients is a card`() {
        check(ground = { it.cardSurface2 }, text = { it.onCard }) {
            NockerlSurface(gradient = nockerlSurfaceGradient()) { it() }
        }
        check(ground = { it.cardSurface2 }, text = { it.onCard }) {
            NockerlCard(gradient = nockerlCardGradient()) { it() }
        }
    }

    @Test
    fun `with a fill that is not ours, the color from around it stays`() {
        val sunset = Brush.verticalGradient(listOf(Color.Red, Color.Yellow))
        keepsMagenta { NockerlSurface(color = Color.Yellow) { it() } }
        keepsMagenta { NockerlSurface(gradient = sunset) { it() } }
        keepsMagenta { NockerlCard(gradient = sunset) { it() } }
    }

    private fun keepsMagenta(container: @Composable (@Composable () -> Unit) -> Unit) {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            val (given) =
                textColor(mode) { text ->
                    CompositionLocalProvider(LocalContentColor provides Color.Magenta) { container(text) }
                }
            assertEquals("$mode", Color.Magenta, given)
        }
    }

    /** In both themes: the text gets the right color, and that color is readable on the ground. */
    private fun check(
        ground: (NockerlColors) -> Color,
        text: (NockerlColors) -> Color,
        container: @Composable (@Composable () -> Unit) -> Unit,
    ) {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            val (given, colors) = textColor(mode, container)
            assertEquals("$mode", text(colors), given)
            val (dark, light) = listOf(given.luminance(), ground(colors).luminance()).sorted()
            val contrast = (light + 0.05f) / (dark + 0.05f)
            assertTrue("$mode has only $contrast", contrast >= 4.5f)
        }
    }

    /** The color that text without one gets in [container], and the palette it was shown with. */
    private fun textColor(
        mode: ThemeMode,
        container: @Composable (@Composable () -> Unit) -> Unit,
    ): Pair<Color, NockerlColors> {
        lateinit var colors: NockerlColors
        var given = Color.Unspecified
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = mode) {
                    colors = LocalNockerlColors.current
                    container { given = LocalContentColor.current }
                }
            }
            waitForIdle()
        }
        return given to colors
    }
}
