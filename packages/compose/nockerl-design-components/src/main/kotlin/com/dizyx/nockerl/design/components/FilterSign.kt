package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth

/**
 * The sign of a project in the filter of a page: its picture or its letters, and the ring around it when something works
 * there. It is only for the eye, because its name stands beside it.
 *
 * @param size its room. Letters can be wider than that.
 * @param ring how large the ring is, or nothing when nothing works there.
 */
@Composable
internal fun FilterSign(
    project: FilterProject,
    size: Dp,
    letters: TextStyle,
    color: State<Color>,
    modifier: Modifier = Modifier,
    ring: Dp? = null,
) {
    val picture = project.picture
    Box(
        if (picture != null) modifier.size(size) else modifier.defaultMinSize(minWidth = size).height(size),
        contentAlignment = Alignment.Center,
    ) {
        if (picture != null) picture() else FilterWords(project.letters, letters, color)
        if (ring != null) WorksRing(ring)
    }
}

/** A part of it turns, and one sees all of it. */
@Composable
private fun WorksRing(size: Dp) {
    val colors = LocalNockerlColors.current
    Spacer(
        Modifier.requiredSize(size).turning(SPINNER_TURN_MS).drawBehind {
            val thick = NockerlFloatingBorderWidth.toPx()
            val inside = Size(this.size.width - thick, this.size.height - thick)
            val at = Offset(thick / 2, thick / 2)
            drawArc(colors.divider, 0f, 360f, false, at, inside, style = Stroke(thick))
            drawArc(colors.accentPrimary, 0f, ARC, false, at, inside, style = Stroke(thick, cap = StrokeCap.Round))
        },
    )
}

/** One line of words in the filter. Its color changes without anything being composed again. */
@Composable
internal fun FilterWords(
    text: String,
    style: TextStyle,
    color: State<Color>,
    modifier: Modifier = Modifier,
    maxLines: Int = 1,
) = BasicText(
    text,
    modifier,
    style.withFullLines(),
    overflow = TextOverflow.Ellipsis,
    softWrap = maxLines > 1,
    maxLines = maxLines,
    color = { color.value },
)

/** A drawn sign in the filter. */
@Composable
internal fun FilterArt(
    icon: ImageVector,
    size: Dp,
    color: State<Color>,
    modifier: Modifier = Modifier,
) {
    val painter = rememberVectorPainter(icon)
    Spacer(
        modifier.size(size).drawBehind {
            with(painter) { draw(this@drawBehind.size, colorFilter = ColorFilter.tint(color.value)) }
        },
    )
}

/** Three parts of eleven are the one that turns. */
private const val ARC = 98.2f

/** A drawn sign is as large as this, wherever it stands in place of a picture. */
internal val FILTER_ART = 22.dp

/** A sign beside a word. */
internal val FILTER_SIGN = 18.dp
