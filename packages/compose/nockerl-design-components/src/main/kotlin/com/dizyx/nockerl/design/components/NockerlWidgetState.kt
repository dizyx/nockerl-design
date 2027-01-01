package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors

/**
 * How something in a widget is doing. Each has one sign and one color, the same ones in a row, in a table and beside a
 * number.
 *
 * @property said what a screen reader says.
 */
enum class NockerlWidgetState(
    internal val said: String,
) {
    /** It is finished, or fine: a gray check. */
    DONE("done"),

    /** It goes on right now: a cyan ring. */
    RUNS("runs"),

    /** It waits for somebody: a yellow hand. */
    WAITS("waits"),

    /** A red x. */
    FAILED("failed"),
}

/** The color of its sign. */
internal fun NockerlWidgetState.signInk(colors: NockerlColors): Color =
    when (this) {
        NockerlWidgetState.DONE -> colors.onCardMuted
        NockerlWidgetState.RUNS -> colors.accentPrimary
        NockerlWidgetState.WAITS -> colors.statusWarning
        NockerlWidgetState.FAILED -> colors.statusError
    }

/** The color of words that say how something is doing. */
internal fun NockerlWidgetState.wordsInk(colors: NockerlColors): Color =
    when (this) {
        NockerlWidgetState.DONE, NockerlWidgetState.RUNS -> signInk(colors)
        NockerlWidgetState.FAILED -> colors.onCardError
        // On white, yellow is too pale for a word, so it gets some of the ink there.
        NockerlWidgetState.WAITS ->
            if (colors.areDark) signInk(colors) else signInk(colors).copy(alpha = 0.8f).compositeOver(colors.onCard)
    }

/** How thick the line of a sign is. In a small one it is thicker, or nobody would see it. */
internal enum class SignLine {
    /** 1.5, from a size of 18 on. */
    FINE,

    /** 1.75, for one that is alone in a table, and for the red one before a number. */
    THIN,

    /** 2, for the smallest ones. */
    PLAIN,
}

/** The sign of a state. Words beside it say the same to a screen reader. */
@Composable
internal fun StateSign(
    state: NockerlWidgetState,
    size: Dp,
    line: SignLine = SignLine.FINE,
) {
    val sign =
        when (state) {
            NockerlWidgetState.DONE -> line.of(FineCheckSign, ThinCheckSign, CheckSign)
            NockerlWidgetState.RUNS -> null
            NockerlWidgetState.WAITS -> line.of(FineHandSign, ThinHandSign, HandSign)
            NockerlWidgetState.FAILED -> line.of(CloseSign, ThinCrossSign, CrossSign)
        }
    if (sign == null) {
        // It is a little smaller than its box, as the other signs are in theirs.
        Box(Modifier.size(size), contentAlignment = Alignment.Center) { RunningSign(size * RING, RING_LINE) }
    } else {
        Icon(sign, contentDescription = null, Modifier.size(size), tint = state.signInk(LocalNockerlColors.current))
    }
}

private fun SignLine.of(
    fine: ImageVector,
    thin: ImageVector,
    plain: ImageVector,
): ImageVector =
    when (this) {
        SignLine.FINE -> fine
        SignLine.THIN -> thin
        SignLine.PLAIN -> plain
    }

private const val RING = 0.89f
private const val RING_LINE = 2.25f
