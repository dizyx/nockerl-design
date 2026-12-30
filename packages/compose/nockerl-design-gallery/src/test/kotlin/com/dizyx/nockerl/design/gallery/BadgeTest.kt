package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeDot
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBadgeVariant
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A badge in a color of its own, for example the one that somebody has given to a label. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class BadgeTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    @Suppress("DEPRECATION") // the dot has to be right until it goes with 3.0
    fun `each form is in that color`() =
        inBothThemes({
            Tagged("dot") { NockerlBadgeDot("New", OWN) }
            Tagged("count") { NockerlBadge(count = 7, color = OWN) }
            Tagged("solid") { NockerlBadge(text = "release", color = OWN, variant = NockerlBadgeVariant.SOLID) }
            Tagged("soft") { NockerlBadge(text = "release", color = OWN) }
        }) { ground ->
            for (form in listOf("dot", "count", "solid")) assertEquals(form, OWN.toArgb(), groundOf(form).toArgb())
            assertSame("soft", OWN.copy(alpha = 0.15f).compositeOver(ground), groundOf("soft"))
        }

    @Test
    fun `the words can be read in colors like the ones of labels on GitHub`() =
        inBothThemes({ for ((name, color) in COLORS) Tagged(name) { NockerlBadge(text = "release", color = color) } }) {
            for (name in COLORS.keys) {
                val contrast = screenshot().contrastIn(middleOf(name))
                assertTrue("$name: $contrast", contrast >= 4f)
            }
        }

    @Test
    fun `a tone is a color, too`() =
        inBothThemes({
            Tagged("tone") { NockerlBadge(text = "release", tone = NockerlBadgeTone.NEUTRAL) }
        }) { ground -> assertTrue(groundOf("tone") != ground) }

    @Test
    fun `a gray one says with its ink how much it matters`() {
        val (full, quiet) = NockerlBadgeTone.entries.filter { it !in NEEDED }.partition { it in FULL }
        inBothThemes({ for (tone in full + quiet) Tagged(tone.name) { NockerlBadge("release", tone) } }) {
            val picture = screenshot()
            val (loud, soft) = listOf(full, quiet).map { tones -> tones.map { picture.contrastIn(middleOf(it.name)) } }
            assertTrue("$full $loud, $quiet $soft", loud.min() > soft.max() * 1.3f)
            assertTrue("$quiet $soft", soft.min() >= 4.5f)
        }
    }

    @Test
    fun `with too little room, its words end with dots`() =
        showInChat(content = {
            Box(Modifier.width(60.dp)) { NockerlBadge("release candidate", NockerlBadgeTone.NEUTRAL) }
            NockerlBadge("release candidate", NockerlBadgeTone.NEUTRAL, Modifier.testTag("wide"))
        }) {
            val (narrow, wide) = onAllNodes(hasText("release candidate")).fetchSemanticsNodes().map { it.lines }
            assertEquals(listOf(true, false), listOf(narrow, wide).map { it.isLineEllipsized(0) })
            // 8 stay free at each end.
            assertEquals(60 - 16, narrow.size.width)
        }

    private fun inBothThemes(
        content: @Composable () -> Unit,
        then: ComposeUiTest.(ground: Color) -> Unit,
    ) {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            val onCard: @Composable () -> Unit = {
                Column(Modifier.background(LocalNockerlColors.current.cardSurface1)) { content() }
            }
            showInChat(mode = mode, density = 4f, content = onCard) { then(it.cardSurface1) }
        }
    }

    @Composable
    private fun Tagged(
        name: String,
        content: @Composable () -> Unit,
    ) = Box(Modifier.testTag(name)) { content() }

    /** Without the round ends. */
    private fun ComposeUiTest.middleOf(name: String): Rect =
        onNodeWithTag(name).fetchSemanticsNode().place.let { it.deflate(it.height / 4) }

    private fun ComposeUiTest.groundOf(name: String): Color = screenshot().groundAndInk(middleOf(name)).first

    /** The same color, apart from how it was rounded. */
    private fun assertSame(
        what: String,
        expected: Color,
        seen: Color,
    ) {
        val (one, other) = listOf(expected, seen).map { listOf(it.red, it.green, it.blue) }
        assertTrue("$what: $expected, $seen", one.zip(other).all { (a, b) -> kotlin.math.abs(a - b) < 0.01f })
    }

    private companion object {
        val OWN = Color(0xFF8957E5)

        /** They keep their color, because somebody has to look at them. */
        val NEEDED = setOf(NockerlBadgeTone.WARNING, NockerlBadgeTone.DANGER)

        /** They were cyan, blue and orange. What they say still counts. */
        val FULL = setOf(NockerlBadgeTone.ACCENT, NockerlBadgeTone.INFO, NockerlBadgeTone.AGENT)
        val COLORS =
            mapOf(
                "bug" to Color(0xFFD73A4A),
                "documentation" to Color(0xFF0075CA),
                "good first issue" to Color(0xFF7057FF),
                "help wanted" to Color(0xFF008672),
                "question" to Color(0xFFD876E3),
                "dependencies" to Color(0xFF0366D6),
            )
    }
}
