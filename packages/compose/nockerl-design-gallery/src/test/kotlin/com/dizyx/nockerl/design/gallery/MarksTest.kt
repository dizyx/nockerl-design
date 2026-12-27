package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlAppShell
import com.dizyx.nockerl.design.components.NockerlAppShellLayout
import com.dizyx.nockerl.design.components.NockerlLockup
import com.dizyx.nockerl.design.components.NockerlLogo
import com.dizyx.nockerl.design.components.NockerlLogoTone
import com.dizyx.nockerl.design.components.NockerlProduct
import com.dizyx.nockerl.design.components.NockerlProductMark
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Our logos: which one stands where, in which colors, and what a screen reader says. The phone is
 * set to dark here, so whatever follows the system instead of the app gives itself away.
 *
 * That the drawings are the official ones is the business of `check:marks`.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-night-xxhdpi")
class MarksTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `each of our products has its own sign in front of its name`() {
        val products =
            mapOf(
                "Voice" to NockerlProduct.VOICE,
                "CtxMS" to NockerlProduct.CTXMS,
                "Security" to NockerlProduct.SECURITY,
                "Design" to NockerlProduct.DESIGN,
            )
        for ((word, product) in products) {
            val expected = picture { LockupWith(word) { NockerlProductMark(product, size = 28.dp) } }
            assertTrue(word, expected.sameAs(picture { NockerlLockup(product = word) }))
        }
    }

    @Test
    fun `any other word keeps the peaks, and so does none`() {
        for (word in listOf("Console", null)) {
            val expected = picture { LockupWith(word) { NockerlLogo(size = 28.dp) } }
            assertTrue("$word", expected.sameAs(picture { NockerlLockup(product = word) }))
        }
    }

    @Test
    fun `the narrow app shell shows the sign of its product`() {
        for ((word, name) in mapOf("Voice" to "Nockerl Voice", "Console" to "Nockerl", null to "Nockerl")) {
            val rail: @Composable () -> Unit = {
                NockerlAppShell(
                    nav = {},
                    layout = NockerlAppShellLayout.RAIL,
                    product = word,
                    animateBackground = false,
                ) {}
            }
            show(rail) { assertEquals("$word", listOf(name), names()) }
        }
    }

    @Test
    fun `the colors are those of the app's theme, not of the phone`() {
        for (logo in LOGOS) {
            assertEquals("dark theme", LIGHT_INK to CYAN_ON_DARK, inks(ThemeMode.DARK) { logo(null) })
            assertEquals("light theme", DARK_INK to CYAN_ON_LIGHT, inks(ThemeMode.LIGHT) { logo(null) })
        }
    }

    @Test
    fun `a forced tone brings the cyan that belongs to it`() {
        for (logo in LOGOS) {
            for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
                assertEquals("$mode", LIGHT_INK to CYAN_ON_DARK, inks(mode) { logo(NockerlLogoTone.ON_DARK) })
                assertEquals("$mode", DARK_INK to CYAN_ON_LIGHT, inks(mode) { logo(NockerlLogoTone.ON_LIGHT) })
            }
        }
    }

    @Test
    fun `alone a logo has a name, and beside words it is decoration`() {
        show({ NockerlLogo() }) { assertEquals(listOf("Nockerl"), names()) }
        val signs = listOf("Nockerl", "Nockerl Voice", "Nockerl Security", "Nockerl CtxMS", "Nockerl Design")
        for ((product, name) in NockerlProduct.entries.zip(signs)) {
            show({ NockerlProductMark(product) }) { assertEquals(listOf(name), names()) }
        }
        for (word in listOf("Voice", null)) {
            show({ NockerlLockup(product = word) }) { assertEquals(emptyList<String>(), names()) }
        }
    }

    @Test
    fun `the size is the height, and a sign is a square`() {
        show({ NockerlLogo(size = 56.dp) }) { assertEquals(IntSize(72 * 3, 56 * 3), sizeOf("Nockerl")) }
        show({ NockerlProductMark(NockerlProduct.VOICE, size = 56.dp) }) {
            assertEquals(IntSize(56 * 3, 56 * 3), sizeOf("Nockerl Voice"))
        }
    }

    /** The ink and the cyan of what is drawn: the two that are really there out of the four that could be. */
    private fun inks(
        mode: ThemeMode,
        logo: @Composable () -> Unit,
    ): Pair<Color?, Color?> {
        val picture = picture(mode, logo)
        val pixels = IntArray(picture.width * picture.height)
        picture.getPixels(pixels, 0, picture.width, 0, 0, picture.width, picture.height)
        val seen = pixels.toSet()

        fun only(colors: List<Color>): Color? = colors.filter { it.toArgb() in seen }.singleOrNull()
        return only(listOf(LIGHT_INK, DARK_INK)) to only(listOf(CYAN_ON_DARK, CYAN_ON_LIGHT))
    }

    private fun picture(
        mode: ThemeMode = ThemeMode.LIGHT,
        content: @Composable () -> Unit,
    ): Bitmap {
        lateinit var picture: Bitmap
        show(content, mode) { picture = screenshot() }
        return picture
    }

    private fun show(
        content: @Composable () -> Unit,
        mode: ThemeMode = ThemeMode.LIGHT,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest {
        setContent {
            NockerlTheme(mode = mode) {
                // A ground that is in none of our colors, so that every color found is the logo's.
                Box(modifier = Modifier.background(Color.Magenta)) { content() }
            }
        }
        waitForIdle()
        then()
    }

    @Composable
    private fun LockupWith(
        product: String?,
        mark: @Composable () -> Unit,
    ) = NockerlLockup(product = product, size = 28.dp, mark = mark)

    private fun ComposeUiTest.names(): List<String> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ContentDescription))
            .fetchSemanticsNodes()
            .flatMap { it.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() }

    private fun ComposeUiTest.sizeOf(name: String) = onNodeWithContentDescription(name).fetchSemanticsNode().size

    private companion object {
        /** The strongest ink of the logos, on a dark surface and on a light one, and the cyan beside it. */
        val LIGHT_INK = Color(0xFFFFFFFF)
        val DARK_INK = Color(0xFF222222)
        val CYAN_ON_DARK = Color(0xFF0CC0DF)
        val CYAN_ON_LIGHT = Color(0xFF0E7490)

        val LOGOS: List<@Composable (NockerlLogoTone?) -> Unit> =
            listOf(
                { NockerlLogo(size = 96.dp, tone = it) },
                { NockerlProductMark(NockerlProduct.VOICE, size = 96.dp, tone = it) },
                { NockerlLockup(product = "Security", size = 96.dp, tone = it) },
            )
    }
}
