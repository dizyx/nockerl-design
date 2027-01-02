package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * A button that somebody can press, and the same one that nobody can, of every variant, in both themes,
 * on a card and on the ground with the shapes: its edge, the ground behind the words, and the color of the
 * words. The real pixels are read, at 3 pixels for one dp: 40 dp is 120 pixels, and 16 dp padding is 48.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class ButtonLookTest {
    /** Whether the buttons are there. Without them the ground behind them can be seen. */
    private var shown by mutableStateOf(true)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `every variant on a card, in both themes`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            show(mode, onShapes = false) { colors ->
                val picture = screenshot()
                val card = colors.cardSurface1
                val soft = colors.accentPrimarySoft.compositeOver(card)
                val wash = colors.onCard.copy(alpha = 0.04f).compositeOver(card)

                assertLook(
                    picture,
                    "on-PRIMARY",
                    mode,
                    interior = colors.accentPrimary,
                    edge = colors.accentPrimary,
                    words = colors.onAccent,
                )
                assertLook(
                    picture,
                    "on-SECONDARY",
                    mode,
                    interior = soft,
                    edge = colors.accentPrimary.copy(alpha = 0.28f).compositeOver(soft),
                    words = colors.onAccentPrimarySoft,
                )
                assertLook(
                    picture,
                    "on-TERTIARY",
                    mode,
                    interior = card,
                    edge = colors.accentPrimary,
                    words = colors.accentPrimary,
                )
                assertLook(picture, "on-GHOST", mode, interior = card, edge = card, words = colors.onCanvas)
                assertLook(
                    picture,
                    "on-DESTRUCTIVE",
                    mode,
                    interior = card,
                    edge = colors.statusError,
                    words = colors.onCardError,
                )

                assertLook(
                    picture,
                    "off-PRIMARY",
                    mode,
                    interior = wash,
                    edge = colors.cardHairline.compositeOver(wash),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-SECONDARY",
                    mode,
                    interior = wash,
                    edge = colors.cardHairline.compositeOver(wash),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-TERTIARY",
                    mode,
                    interior = card,
                    edge = colors.cardHairline.compositeOver(card),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-DESTRUCTIVE",
                    mode,
                    interior = card,
                    edge = colors.cardHairline.compositeOver(card),
                    words = colors.onCardMuted,
                )
                assertLook(picture, "off-GHOST", mode, interior = card, edge = card, words = colors.onCardMuted)
            }
        }
    }

    @Test
    fun `every variant on the ground with the shapes, in both themes`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            show(mode, onShapes = true) { colors ->
                val picture = screenshot()
                // A button with an edge is solid on the ground: what lies in it is the gradient of a card, the same in every button of this row.
                val ground = pixel(picture, "off-TERTIARY", inside = true)
                val wash = colors.onCard.copy(alpha = 0.04f).compositeOver(ground)

                assertLook(
                    picture,
                    "on-PRIMARY",
                    mode,
                    interior = colors.accentPrimary,
                    edge = colors.accentPrimary,
                    words = colors.onAccent,
                )
                assertLook(
                    picture,
                    "on-SECONDARY",
                    mode,
                    interior = colors.accentPrimarySoft.compositeOver(ground),
                    edge =
                        colors.accentPrimary
                            .copy(
                                alpha = 0.28f,
                            ).compositeOver(colors.accentPrimarySoft.compositeOver(ground)),
                    words = colors.onAccentPrimarySoft,
                )
                assertLook(
                    picture,
                    "on-TERTIARY",
                    mode,
                    interior = ground,
                    edge = colors.accentPrimary.compositeOver(ground),
                    words = colors.accentPrimary,
                )
                assertLook(
                    picture,
                    "on-DESTRUCTIVE",
                    mode,
                    interior = ground,
                    edge = colors.statusError.compositeOver(ground),
                    words = colors.onCardError,
                )

                assertLook(
                    picture,
                    "off-PRIMARY",
                    mode,
                    interior = wash,
                    edge = colors.cardHairline.compositeOver(wash),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-SECONDARY",
                    mode,
                    interior = wash,
                    edge = colors.cardHairline.compositeOver(wash),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-TERTIARY",
                    mode,
                    interior = ground,
                    edge = colors.cardHairline.compositeOver(ground),
                    words = colors.onCardMuted,
                )
                assertLook(
                    picture,
                    "off-DESTRUCTIVE",
                    mode,
                    interior = ground,
                    edge = colors.cardHairline.compositeOver(ground),
                    words = colors.onCardMuted,
                )

                // Nothing that stands on the ground without an edge lets the shapes through.
                shown = false
                waitForIdle()
                val bare = screenshot()
                shown = true
                waitForIdle()
                for (tag in listOf("on-GHOST", "off-GHOST")) {
                    val place = onNodeWithTag(tag).fetchSemanticsNode().place
                    val left = place.left.toInt()
                    val cy = place.center.y.toInt()
                    assertNear(
                        "$mode $tag, the ground shows through",
                        bare.getPixel(left + 24, cy),
                        picture.getPixel(
                            left + 24,
                            cy,
                        ),
                    )
                    assertNear("$mode $tag, no edge", bare.getPixel(left + 1, cy), picture.getPixel(left + 1, cy))
                    assertTrue(
                        "$mode $tag, the words",
                        colors.onCardMuted.toArgb() in words(picture, place) ||
                            colors.onCanvas.toArgb() in words(picture, place),
                    )
                }
            }
        }
    }

    /** The ground, or the shapes, and the ten buttons of the five variants, each with the one that can be pressed beside it. */
    private fun show(
        mode: ThemeMode,
        onShapes: Boolean,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = runComposeUiTest {
        lateinit var colors: NockerlColors
        setContent {
            NockerlTheme(mode = mode) {
                colors = LocalNockerlColors.current
                val rows: @Composable () -> Unit = {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (variant in NockerlButtonVariant.entries) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                for ((state, enabled) in listOf("on" to true, "off" to false)) {
                                    Box(
                                        modifier = Modifier.size(96.dp, 48.dp).testTag("slot-$state-${variant.name}"),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        if (shown) {
                                            NockerlButton(
                                                text = "Save",
                                                onClick = {},
                                                variant = variant,
                                                enabled = enabled,
                                                modifier = Modifier.testTag("$state-${variant.name}"),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if (onShapes) {
                    NockerlFacetedBackground(animate = false, ground = NockerlGround.PLATES) { rows() }
                } else {
                    Box(Modifier.background(colors.cardSurface1)) { rows() }
                }
            }
        }
        waitForIdle()
        then(colors)
    }

    /** The edge at both ends, the ground behind them, and the colors of the words. */
    private fun ComposeUiTest.assertLook(
        picture: Bitmap,
        tag: String,
        mode: ThemeMode,
        interior: Color,
        edge: Color,
        words: Color,
    ) {
        val place = onNodeWithTag(tag).fetchSemanticsNode().place
        val left = place.left.toInt()
        val right = place.right.toInt()
        val cy = place.center.y.toInt()
        assertNear("$mode $tag, the ground", interior.toArgb(), picture.getPixel(left + 24, cy))
        assertNear("$mode $tag, the left edge", edge.toArgb(), picture.getPixel(left + 1, cy))
        assertNear("$mode $tag, the right edge", edge.toArgb(), picture.getPixel(right - 2, cy))
        assertTrue("$mode $tag, the words", words.toArgb() in words(picture, place))
    }

    /** The colors of the words, from inside the room around the edge. */
    private fun words(
        picture: Bitmap,
        place: Rect,
    ): Set<Int> {
        val left = place.left.toInt() + 48
        val right = place.right.toInt() - 48
        val cy = place.center.y.toInt()
        val seen = mutableSetOf<Int>()
        for (y in cy - 24..cy + 24) for (x in left until right) seen += picture.getPixel(x, y)
        return seen
    }

    private fun ComposeUiTest.pixel(
        picture: Bitmap,
        tag: String,
        inside: Boolean,
    ): Color {
        val place = onNodeWithTag(tag).fetchSemanticsNode().place
        val x = (if (inside) place.left + 24 else place.left + 1).toInt()
        return Color(picture.getPixel(x, place.center.y.toInt()))
    }

    private fun assertNear(
        message: String,
        expected: Int,
        actual: Int,
    ) {
        val off = listOf(16, 8, 0).maxOf { abs((expected shr it and 0xFF) - (actual shr it and 0xFF)) }
        assertTrue("$message: expected ${hex(expected)}, got ${hex(actual)}", off <= 2)
    }

    private fun hex(color: Int): String = "#%08X".format(color)
}
