package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.progressSemantics
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * A **spinner:** something takes a moment, and nobody knows how long. It stands beside a line of text, in the middle of
 * an area, or in a button. When somebody has turned animations off in the system, it stands still.
 *
 * A screen reader says "In progress" in the language of the phone, and [contentDescription] before that.
 *
 * @param modifier outer modifier. With a size of your own in it, everything grows or shrinks along.
 * @param contentDescription what takes a moment: "Loading the file".
 * @param size how large it is.
 * @param color in a button, pass `LocalContentColor.current`, so that it has the color of the words.
 * @param track shows the whole ring behind it, very faint.
 */
@Composable
fun NockerlSpinner(
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
    size: NockerlSpinnerSize = NockerlSpinnerSize.MD,
    color: Color = LocalNockerlColors.current.accentPrimary,
    track: Boolean = false,
) {
    val ring = LocalNockerlColors.current.cardHairline
    val name = contentDescription
    Spacer(
        modifier =
            modifier
                .then(if (name != null) Modifier.semantics { this.contentDescription = name } else Modifier)
                .progressSemantics()
                .size(size.diameter)
                .turning(SPINNER_TURN_MS)
                .drawBehind { ring(color, size.line, behind = ring.takeIf { track }) },
    )
}

/**
 * The sign for something that runs: the same ring, in front of a word like "Running". That word says it already, so a
 * screen reader hears nothing of the ring. The rest of it is a pale cyan, so that it is a ring in a small size, too.
 *
 * @param line how thick it is. Beside thin words it is thinner.
 */
@Composable
internal fun RunningSign(
    size: Dp,
    line: Float = SIGN_LINE,
) {
    val cyan = LocalNockerlColors.current.accentPrimary
    Spacer(
        Modifier
            .size(size)
            .turning(SPINNER_TURN_MS)
            .drawBehind { ring(cyan, line, behind = cyan.copy(alpha = REST_OF_SIGN)) },
    )
}

/** The ring of a button or a row whose words say what takes a moment, so a screen reader hears nothing of it. */
@Composable
internal fun TurningRing(
    color: Color,
    size: Dp,
    line: Float = NockerlSpinnerSize.SM.line,
) = Spacer(
    Modifier.size(size).turning(SPINNER_TURN_MS).drawBehind { ring(color, line, behind = null) },
)

/** As large as there is room. The [line] is so thick on a square of [GRID]. */
private fun DrawScope.ring(
    color: Color,
    line: Float,
    behind: Color?,
) {
    val part = size.minDimension / GRID
    val thick = Stroke(line * part, cap = StrokeCap.Round)
    val radius = RADIUS * part
    if (behind != null) drawCircle(behind, radius, style = thick)
    drawArc(
        color = color,
        startAngle = 0f,
        sweepAngle = SPINNER_SWEEP,
        useCenter = false,
        topLeft = center - Offset(radius, radius),
        size = Size(2 * radius, 2 * radius),
        style = thick,
    )
}

/** How large a [NockerlSpinner] is. */
enum class NockerlSpinnerSize(
    internal val diameter: Dp,
    /** How thick its line is when it is [GRID] wide. */
    internal val line: Float,
) {
    /** 14dp, beside small words. */
    XS(14.dp, 1.6f),

    /** 18dp, beside a line of text and in a button. */
    SM(18.dp, 2f),

    /** 24dp, in a small area. */
    MD(24.dp, 2.4f),

    /** 36dp, in the middle of a large area. */
    LG(36.dp, 3f),
}

/** Turns forever. When somebody has turned animations off, Compose leaves it at its end, which is where it begins. */
@Composable
internal fun Modifier.turning(millis: Int): Modifier {
    val angle =
        rememberInfiniteTransition(label = "nockerlTurning").animateFloat(
            initialValue = 0f,
            targetValue = 360f,
            animationSpec = infiniteRepeatable(tween(millis, easing = LinearEasing)),
            label = "nockerlTurningAngle",
        )
    return graphicsLayer { rotationZ = angle.value }
}

/** One time around. */
internal const val SPINNER_TURN_MS = 850

/** It is drawn on a square of 24, and the circle in it has a radius of 10, as on the web. */
private const val GRID = 24f
private const val RADIUS = 10f

/** The ring in front of a word is thicker, and one still sees where it goes. */
private const val SIGN_LINE = 2.6f
private const val REST_OF_SIGN = 0.28f

/** Three eighths of the circle. */
internal const val SPINNER_SWEEP = 135.2f
