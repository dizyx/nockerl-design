package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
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

/**
 * The sign of a state. Words beside it say the same to a screen reader.
 *
 * @param isSmall its line is a little thicker there, or nobody would see it.
 */
@Composable
internal fun StateSign(
    state: NockerlWidgetState,
    size: Dp,
    isSmall: Boolean = false,
) {
    val sign =
        when (state) {
            NockerlWidgetState.DONE -> if (isSmall) ThinCheckSign else FineCheckSign
            NockerlWidgetState.RUNS -> null
            NockerlWidgetState.WAITS -> if (isSmall) ThinHandSign else FineHandSign
            NockerlWidgetState.FAILED -> if (isSmall) ThinCrossSign else CloseSign
        }
    if (sign == null) {
        // It is a little smaller than its box, as the other signs are in theirs.
        Box(Modifier.size(size), contentAlignment = Alignment.Center) { RunningSign(size * RING, RING_LINE) }
    } else {
        Icon(sign, contentDescription = null, Modifier.size(size), tint = state.signInk(LocalNockerlColors.current))
    }
}

private const val RING = 0.89f
private const val RING_LINE = 2.25f
