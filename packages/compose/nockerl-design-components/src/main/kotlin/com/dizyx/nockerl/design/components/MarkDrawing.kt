package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawStyle
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * One of our logos on a grid of its own, which begins at [left] and [top]. Its [shapes] are
 * painted one after the other, so the last one lies in front.
 *
 * All of them are in [MarkDrawings], which is made from the official drawings.
 *
 * @property name what a screen reader calls it.
 */
internal class MarkDrawing(
    val name: String,
    val left: Float,
    val top: Float,
    val width: Float,
    val height: Float,
    val shapes: List<MarkShape>,
)

/**
 * One shape of a logo.
 *
 * @param data the path, written as in an SVG.
 * @property ink which color it has.
 * @param stroke how wide its line is, with round ends and corners, or `null` when it is filled.
 */
internal class MarkShape(
    data: String,
    val ink: MarkInk,
    stroke: Float? = null,
) {
    val path: Path by lazy { PathParser().parsePathString(data).toPath() }

    val style: DrawStyle =
        if (stroke == null) Fill else Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round)
}

/** The color of a shape: one of the three grays of the peaks, from left to right, or our cyan. */
internal enum class MarkInk { LEFT, CENTER, RIGHT, CYAN }

/**
 * Paints a logo in the colors of the app's own theme, whatever the system is set to.
 *
 * @param drawing which logo.
 * @param height its height. The width follows from the drawing.
 * @param tone the colors for a surface that does not follow the theme, or `null` for the theme's.
 * @param contentDescription the a11y name, or `null` when a word beside it says the same.
 * @param modifier outer modifier.
 */
@Composable
internal fun Mark(
    drawing: MarkDrawing,
    height: Dp,
    tone: NockerlLogoTone?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val ofTheme = if (colors.canvas.luminance() < 0.5f) NockerlLogoTone.ON_DARK else NockerlLogoTone.ON_LIGHT
    val (left, center, right) = (tone ?: ofTheme).ink()
    val cyan = tone?.cyan ?: colors.accentPrimary

    val semantics =
        if (contentDescription != null) {
            Modifier.semantics {
                this.contentDescription = contentDescription
                this.role = Role.Image
            }
        } else {
            Modifier
        }

    Canvas(modifier.then(semantics).size(width = height * (drawing.width / drawing.height), height = height)) {
        withTransform({
            scale(size.width / drawing.width, size.height / drawing.height, pivot = Offset.Zero)
            translate(-drawing.left, -drawing.top)
        }) {
            for (shape in drawing.shapes) {
                val color: Color =
                    when (shape.ink) {
                        MarkInk.LEFT -> left
                        MarkInk.CENTER -> center
                        MarkInk.RIGHT -> right
                        MarkInk.CYAN -> cyan
                    }
                drawPath(path = shape.path, color = color, style = shape.style)
            }
        }
    }
}
