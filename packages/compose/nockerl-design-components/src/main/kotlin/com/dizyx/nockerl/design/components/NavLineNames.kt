package com.dizyx.nockerl.design.components

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Radius
import kotlin.math.max

/** The names of the signs. Each one is measured once, in both sizes. In between, its letters only get larger or smaller. */
@Stable
internal class NavLineNames(
    private val measurer: TextMeasurer,
    private val density: Density,
    name: TextStyle,
    private val says: TextStyle,
    private val tip: TextStyle,
) {
    private val small = name.copy(lineHeight = 1.25.em)

    /** With large letters it is at most 40 high, and never smaller than the others. */
    private val large =
        with(density) {
            val size = max(small.fontSize.toPx(), minOf(FontSize.size32.toPx(), 40.dp.toPx()))
            name.copy(fontSize = size.toSp(), lineHeight = 1.125.em, fontWeight = FontWeight.ExtraLight)
        }

    private val measured = mutableMapOf<NockerlNavStop, NavLineName>()

    fun of(stop: NockerlNavStop): NavLineName =
        measured.getOrPut(stop) {
            NavLineName(measure(stop.name, small), measure(stop.name, large), stop.says?.let { measure(it, says) })
        }

    /** The name for a mouse, as small as at every other button that is only a sign. */
    fun tipOf(stop: NockerlNavStop): TextLayoutResult = tips.getOrPut(stop) { measure(stop.name, tip) }

    private val tips = mutableMapOf<NockerlNavStop, TextLayoutResult>()

    private fun measure(
        words: String,
        style: TextStyle,
    ): TextLayoutResult =
        measurer.measure(
            text = words,
            style = style,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            constraints = Constraints(maxWidth = with(density) { WIDEST.roundToPx() }),
            density = density,
        )
}

internal class NavLineName(
    val small: TextLayoutResult,
    val large: TextLayoutResult,
    val says: TextLayoutResult?,
)

@Composable
internal fun rememberNavLineNames(): NavLineNames {
    val (measurer, density) = rememberTextMeasurer(cacheSize = 0) to LocalDensity.current
    val (name, says) = MaterialTheme.typography.run { bodyLarge to bodyMedium }
    val tip = MaterialTheme.typography.labelMedium.copy(fontWeight = NockerlLabelWeight)
    return remember(measurer, density, name, says, tip) { NavLineNames(measurer, density, name, says, tip) }
}

/** The names on the ground of the line that somebody pulls. What the finger is at stands largest. */
internal fun DrawScope.drawNavNames(
    model: NavLineModel,
    names: NavLineNames,
    room: NavLineRoom,
    now: NavLineNow,
    colors: NockerlColors,
) {
    if (room.shape == NavLineShape.TOP) {
        val sign = model.signs.firstOrNull { it.sign.id == model.lit } ?: return
        val stop = if (sign.sign.kind == NavSignKind.DOTS) model.dots().stop else sign.sign.stop
        return drawNameInPeak(names.of(stop), sign.along.at, room, now, colors)
    }
    // All projects stand where the names do. On the way to them, nobody sees any names that were not there before.
    val seen = now.besideSeen.toFloat()
    if (seen == 0f) return
    for (state in model.signs) {
        if (!state.isSeen || state.sign.kind == NavSignKind.LOGO) continue
        val part =
            if (state.sign.canBeChosen) {
                largeAt(
                    (state.along.at - now.along) / room.screen.grown,
                ) * now.large
            } else {
                0.0
            }
        val ink =
            when {
                state.sign.id == model.lit || now.out > 0 && model.isOpen(state.sign.id) -> colors.accentPrimary
                state.sign.isQuiet -> colors.onChromeMuted
                else -> colors.onChrome
            }
        drawNameBesideSign(
            names.of(state.sign.stop),
            state.along.at,
            part,
            state.part.at.toFloat() * seen,
            ink,
            colors.onChrome,
        )
    }
}

/** @param part how large it is, from 0, as in a list, to 1, when the finger is right at it. */
private fun DrawScope.drawNameBesideSign(
    name: NavLineName,
    along: Double,
    part: Double,
    seen: Float,
    ink: Color,
    inkOfWords: Color,
) {
    val words = name.says
    // With words below it, a large name goes up a little, so that both stand around the middle.
    val middle = along.dp.toPx() - if (words != null) UP.toPx() * part.toFloat() else 0f
    val bottom = drawName(name, middle, part, ink.copy(alpha = ink.alpha * seen))
    val alpha = (2 * part - 1).toFloat().coerceIn(0f, 1f) * seen
    if (words == null || alpha == 0f) return
    val left =
        if (layoutDirection ==
            LayoutDirection.Rtl
        ) {
            size.width - NAMES.dp.toPx() - words.size.width
        } else {
            NAMES.dp.toPx()
        }
    drawText(words, inkOfWords, Offset(left, bottom), alpha)
}

/** Draws it in the size for [part], and returns where its line ends. */
private fun DrawScope.drawName(
    name: NavLineName,
    middle: Float,
    part: Double,
    ink: Color,
): Float {
    val (from, to) =
        listOf(name.small, name.large).map {
            it.layoutInput.style.fontSize
                .toPx()
        }
    val size = from + (to - from) * part.toFloat()
    // Large letters are thin, and small ones are not. In between, the closer ones get larger or smaller.
    val isLarge = part > 0.6
    val letters = if (isLarge) name.large else name.small
    val scale = size / if (isLarge) to else from
    val (wide, high) = letters.size.width * scale to letters.size.height * scale
    val left = if (layoutDirection == LayoutDirection.Rtl) this.size.width - NAMES.dp.toPx() - wide else NAMES.dp.toPx()
    withTransform({
        translate(left, middle - high / 2)
        scale(scale, scale, pivot = Offset.Zero)
    }) { drawText(letters, ink) }
    return middle + high / 2
}

/** Across the top there is only room for one name, in the middle of the peak. */
private fun DrawScope.drawNameInPeak(
    name: NavLineName,
    along: Double,
    room: NavLineRoom,
    now: NavLineNow,
    colors: NockerlColors,
) {
    val alpha = (now.pulled / 90).toFloat().coerceIn(0f, 1f)
    val top = (room.base + 24).dp.toPx()
    val wide = max(name.large.size.width, name.says?.size?.width ?: 0)
    val from = if (layoutDirection == LayoutDirection.Rtl) room.screen.width - along else along
    val free = 16.dp.toPx() + wide / 2f
    val middle = from.dp.toPx().coerceIn(minOf(free, size.width / 2), maxOf(size.width - free, size.width / 2))
    drawText(name.large, colors.accentPrimary, Offset(middle - name.large.size.width / 2f, top), alpha)
    val words = name.says ?: return
    drawText(words, colors.onChrome, Offset(middle - words.size.width / 2f, top + name.large.size.height), alpha)
}

/** The name of the sign that a mouse rests on. It stands beside it, and across the top below the line. */
internal fun DrawScope.drawNameForMouse(
    model: NavLineModel,
    names: NavLineNames,
    room: NavLineRoom,
    colors: NockerlColors,
) {
    val state = model.signs.firstOrNull { it.isSeen && it.sign.id == model.hovered } ?: return
    val words = names.tipOf(if (state.sign.kind == NavSignKind.DOTS) model.dots().stop else state.sign.stop)
    val (beside, above) = 8.dp.toPx() to 4.dp.toPx()
    val size = Size(words.size.width + 2 * beside, words.size.height + 2 * above)
    val isMirrored = layoutDirection == LayoutDirection.Rtl
    val along =
        state.along.at.dp
            .toPx()
    val at =
        if (room.shape == NavLineShape.SIDE) {
            val x = (room.strip + 4).dp.toPx()
            Offset(if (isMirrored) this.size.width - x - size.width else x, along - size.height / 2)
        } else {
            val middle = if (isMirrored) this.size.width - along else along
            val left = (middle - size.width / 2).coerceIn(above, max(above, this.size.width - size.width - above))
            Offset(left, (room.base + NAV_PEAK_DEEP + 4).dp.toPx())
        }
    drawRoundRect(colors.onCanvas, at, size, CornerRadius(minOf(Radius.control.toPx(), size.height / 2)))
    drawText(words, colors.canvas, at + Offset(beside, above))
}

/** So much a large name goes up to make room for the words below it. */
private val UP = 7.dp

/** A longer name ends with three dots. */
private val WIDEST = 320.dp
