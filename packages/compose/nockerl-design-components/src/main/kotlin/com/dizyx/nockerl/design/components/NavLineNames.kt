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
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import kotlin.math.max

/** The names of the signs. Each one is measured once, in both sizes. In between, its letters only get larger or smaller. */
@Stable
internal class NavLineNames(
    private val measurer: TextMeasurer,
    private val density: Density,
    name: TextStyle,
    private val group: TextStyle,
    private val tip: TextStyle,
) {
    private val small = name.copy(lineHeight = 1.25.em)

    /** With large letters it is at most 40 high, and never smaller than the others. */
    private val large =
        with(density) {
            val size = max(small.fontSize.toPx(), minOf(FontSize.size32.toPx(), 40.dp.toPx()))
            name.copy(fontSize = size.toSp(), lineHeight = 1.125.em, fontWeight = FontWeight.ExtraLight)
        }

    private val measured = mutableMapOf<Pair<String, String?>, NavLineName>()

    fun of(sign: NavSign): NavLineName {
        val (name, whose) = sign.stop.name to sign.group
        return measured.getOrPut(name to whose) {
            val below = whose?.let { measure(it, group) }
            NavLineName(measure(name, small), measure(name, large), below, whose?.let { measure(it, tip) })
        }
    }

    /** The name for a mouse, as small as at every other button that is only a sign. */
    fun tipOf(name: String): TextLayoutResult = tips.getOrPut(name) { measure(name, tip) }

    private val tips = mutableMapOf<String, TextLayoutResult>()

    /** The name for the peak across the top. There, a long one gets smaller and is not cut off. */
    fun forPeak(name: String): TextLayoutResult = peaks.getOrPut(name) { measure(name, large, WIDEST_IN_PEAK) }

    private val peaks = mutableMapOf<String, TextLayoutResult>()

    private fun measure(
        words: String,
        style: TextStyle,
        widest: Dp = WIDEST,
    ): TextLayoutResult =
        measurer.measure(
            text = words,
            style = style,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            constraints = Constraints(maxWidth = with(density) { widest.roundToPx() }),
            density = density,
        )
}

internal class NavLineName(
    val small: TextLayoutResult,
    val large: TextLayoutResult,
    /** Its organization, for below the large name, and for below the small one. */
    val group: TextLayoutResult?,
    val smallGroup: TextLayoutResult?,
)

@Composable
internal fun rememberNavLineNames(): NavLineNames {
    val (measurer, density) = rememberTextMeasurer(cacheSize = 0) to LocalDensity.current
    val (name, group) = MaterialTheme.typography.run { bodyLarge to bodyMedium }
    val tip = MaterialTheme.typography.labelMedium
    return remember(measurer, density, name, group, tip) { NavLineNames(measurer, density, name, group, tip) }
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
        val named = model.named?.sign ?: return
        val sign = if (named.kind == NavSignKind.DOTS) model.dots() else named
        return drawNameInPeak(names.forPeak(sign.stop.name), names.of(sign).group, now, colors)
    }
    // All projects stand where the names do. On the way to them, nobody sees any names that were not there before.
    val seen = now.besideSeen.toFloat()
    if (seen == 0f) return
    for (state in model.signs) {
        // The name of a row in somebody's hand stands on a card of its own.
        if (!state.isSeen || state.hasCard || state.sign.kind == NavSignKind.LOGO) continue
        val fromFinger = (state.along.at - now.along) / room.screen.grown
        val part = if (state.sign.canBeChosen) largeAt(fromFinger) * now.large else 0.0
        drawNameOf(state, part, seen, model, names, now, colors)
    }
}

/** The name beside a sign, in its color. */
internal fun DrawScope.drawNameOf(
    state: NavSignState,
    part: Double,
    seen: Float,
    model: NavLineModel,
    names: NavLineNames,
    now: NavLineNow,
    colors: NockerlColors,
) {
    val ink =
        when {
            state.sign.id == model.lit || now.out > 0 && model.isOpen(state.sign.id) -> colors.accentPrimary
            state.sign.isQuiet -> colors.onChromeMuted
            else -> colors.onChrome
        }
    val there = state.part.at.toFloat() * seen
    drawNameBesideSign(names.of(state.sign), state.along.at, part, now.namesStay, there, ink, colors)
}

/**
 * A name with its organization below it: below a large one at the finger, and below all of them when the names stay.
 *
 * @param part how large it is, from 0, as in a list, to 1, when the finger is right at it.
 * @param stays how much one sees of the names that stay.
 */
private fun DrawScope.drawNameBesideSign(
    name: NavLineName,
    along: Double,
    part: Double,
    stays: Double,
    seen: Float,
    ink: Color,
    colors: NockerlColors,
) {
    // With something below it, a name goes up a little, so that both stand around the middle.
    val up = if (name.group == null) 0f else UP.toPx() * part.toFloat() + SMALL_UP.toPx() * stays.toFloat()
    val bottom = drawName(name, along.dp.toPx() - up, part, ink.copy(alpha = ink.alpha * seen))

    fun below(
        words: TextLayoutResult?,
        ink: Color,
        alpha: Double,
    ) {
        if (words == null || alpha <= 0) return
        drawText(words, ink, Offset(besideSigns(words.size.width.toFloat()), bottom), alpha.toFloat() * seen)
    }
    below(name.group, colors.onChrome, 2 * part - 1)
    below(name.smallGroup, colors.onChromeMuted, stays * (1 - part))
}

/** Where something begins that stands beside the signs and is so [wide]. */
private fun DrawScope.besideSigns(wide: Float): Float =
    if (layoutDirection == LayoutDirection.Rtl) size.width - NAMES.dp.toPx() - wide else NAMES.dp.toPx()

/** Draws it in the size for [part], and returns where its line ends. */
private fun DrawScope.drawName(
    name: NavLineName,
    middle: Float,
    part: Double,
    ink: Color,
): Float {
    fun TextLayoutResult.letters() = layoutInput.style.fontSize.toPx()
    val (from, to) = name.small.letters() to name.large.letters()
    val size = from + (to - from) * part.toFloat()
    // Large letters are thin, and small ones are not. In between, the closer ones get larger or smaller.
    val isLarge = part > 0.6
    val letters = if (isLarge) name.large else name.small
    val scale = size / if (isLarge) to else from
    val (wide, high) = letters.size.width * scale to letters.size.height * scale
    val left = besideSigns(wide)
    withTransform({
        translate(left, middle - high / 2)
        scale(scale, scale, pivot = Offset.Zero)
    }) { drawText(letters, ink) }
    return middle + high / 2
}

/** Across the top there is only room for one name, in the peak. It gets larger with that, and its organization stands below. */
private fun DrawScope.drawNameInPeak(
    name: TextLayoutResult,
    group: TextLayoutResult?,
    now: NavLineNow,
    colors: NockerlColors,
) {
    val pixels = density.toDouble()

    fun lettersOf(words: TextLayoutResult) = words.layoutInput.style.run { fontSize.toPx() / pixels }
    val at =
        now.first.nameIn(
            wide = name.size.width / pixels,
            group = (group?.size?.width ?: 0) / pixels,
            screen = now.wide,
            full = lettersOf(name),
            groupFull = group?.let(::lettersOf) ?: 0.0,
        )
    // The names that stay take its place.
    val seen = at.seen * (1 - softly(maxOf(now.out, now.all), 0.0, 0.2))
    if (seen <= 0) return
    val isMirrored = layoutDirection == LayoutDirection.Rtl

    fun corner(
        middle: Double,
        wide: Float,
        top: Double,
    ) = Offset((if (isMirrored) now.wide - middle else middle).dp.toPx() - wide / 2, (now.base + top).dp.toPx())
    val scale = at.scale.toFloat()
    val from = corner(at.middle, name.size.width * scale, at.top)
    withTransform({
        translate(from.x, from.y)
        scale(scale, scale, pivot = Offset.Zero)
    }) { drawText(name, colors.accentPrimary, alpha = seen.toFloat()) }
    if (group == null || at.groupSeen <= 0) return
    val below = corner(at.groupMiddle, group.size.width.toFloat(), at.groupTop)
    drawText(group, colors.onChrome, below, (seen * at.groupSeen).toFloat())
}

/** The name of the sign that a mouse rests on. It stands beside it, and across the top below the line. */
internal fun DrawScope.drawNameForMouse(
    model: NavLineModel,
    names: NavLineNames,
    room: NavLineRoom,
    colors: NockerlColors,
) {
    val state = model.signs.firstOrNull { it.isSeen && it.sign.id == model.hovered } ?: return
    val words = names.tipOf(if (state.sign.kind == NavSignKind.DOTS) model.dots().stop.name else state.sign.stop.name)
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

/** So much a large name goes up to make room for its organization below it, and a small one. */
private val UP = 7.dp
private val SMALL_UP = 8.dp

/** A longer name ends with three dots. */
private val WIDEST = 320.dp
private val WIDEST_IN_PEAK = 640.dp
