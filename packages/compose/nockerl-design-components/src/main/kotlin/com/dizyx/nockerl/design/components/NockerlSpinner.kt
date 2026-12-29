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
                .drawBehind {
                    val part = this.size.minDimension / GRID
                    val line = Stroke(size.line * part, cap = StrokeCap.Round)
                    val radius = RADIUS * part
                    if (track) drawCircle(ring, radius, style = line)
                    drawArc(
                        color = color,
                        startAngle = 0f,
                        sweepAngle = SPINNER_SWEEP,
                        useCenter = false,
                        topLeft = center - Offset(radius, radius),
                        size = Size(2 * radius, 2 * radius),
                        style = line,
                    )
                },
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

/** Three eighths of the circle. */
internal const val SPINNER_SWEEP = 135.2f
