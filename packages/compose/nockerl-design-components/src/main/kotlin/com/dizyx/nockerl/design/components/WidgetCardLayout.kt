package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space

/**
 * Where everything in a [NockerlWidget] stands: the title, below it the number with its sign and its words, one quiet line,
 * and then what stands in it. That has all of the height that is left, when somebody says how high the card is. Otherwise
 * the card is as high as all of it.
 *
 * Its parts are the head for a screen reader, the title, the sign, the number, its words, the quiet line, the rest, the
 * upper-right arrows, and optional fading ghost bodies while the card glides.
 *
 * @param opensWhole the head button covers the whole card.
 * @param headOpens only the head area is the button (for a card that is large).
 * @param reserveArrows leaves room at the end of the title for the upper-right arrows.
 * @param insideBleeds gives [inside] the full width and remaining height down to the lower edge, for a scrolling large card.
 * @param isOurs what stands in it can say beforehand how high it wants to be. With something of the app, nobody knows that.
 * @param isOnPhone everything stands a little closer to the edge.
 * @param onBodyPlaced records the live body's size and top offset for outgoing glide layers.
 */
internal class WidgetCardLayout(
    private val opensWhole: Boolean,
    private val headOpens: Boolean,
    private val reserveArrows: Boolean,
    private val insideBleeds: Boolean,
    private val isOurs: Boolean,
    private val isOnPhone: Boolean,
    private val ghosts: List<GlideLayer> = emptyList(),
    private val onBodyPlaced: ((size: IntSize, top: Int) -> Unit)? = null,
    private val onHeadBottom: ((Int?) -> Unit)? = null,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val all = parts.take(8).map { it.singleOrNull() }
        val (head, title, sign, number, says) = all
        val (line, inside, arrows) = all.drop(5)
        val ghostParts = parts.getOrElse(8) { emptyList() }
        val closer = if (isOnPhone) CLOSER else 0.dp
        val (top, side, low) = listOf(TOP, SIDE, LOW).map { (it - closer).roundToPx() }
        val arrowsGap = if (reserveArrows) ARROWS_END.roundToPx() else 0

        val before = if (sign == null) 0 else sign.wanted + AFTER_SIGN.roundToPx()
        val between = Space.space2.roundToPx()
        val room =
            if (width == Constraints.Infinity) {
                val numbers = before + (number?.wanted ?: 0) + (says?.let { it.wanted + between } ?: 0)
                val titleWant = (title?.wanted ?: 0) + arrowsGap
                val insideWant =
                    inside?.wanted?.let { if (insideBleeds) it.without(2 * side) else it } ?: 0
                maxOf(numbers, titleWant, line?.wanted ?: 0, insideWant)
            } else {
                width.without(2 * side)
            }

        title!!.across(room.without(arrowsGap)).at(side, top)
        var y = top + title.height
        if (number != null) {
            y += BELOW_TITLE.roundToPx()
            number.fit(room.without(before))
            says?.fit(room.without(before + number.width + between))
            val tall = maxOf(number.height, sign?.fit(room)?.height ?: 0)
            sign?.at(side, y + (tall - sign.height) / 2)
            number.at(side + before, y + (tall - number.height) / 2)
            // Both stand on the same line. A number without letters has none.
            val lower = says?.feet?.let { (number.feet ?: it) - it } ?: 0
            says?.at(side + before + number.width + between, y + (tall - number.height) / 2 + lower)
            y += tall
        }
        line?.let {
            it.across(room).at(side, y)
            y += it.height
        }
        val wide = room + 2 * side
        val below = if (insideBleeds) 0 else low
        val most = high.last.without(y + below)
        val left = (high.first - y - below).coerceIn(0, most)..most
        val insideWidth = if (insideBleeds) wide else room
        val insideX = if (insideBleeds) 0 else side
        if (inside != null) {
            when {
                left.first == left.last -> inside.fill(IntSize(insideWidth, left.first))
                isOurs -> inside.fill(IntSize(insideWidth, inside.heightIn(insideWidth).coerceIn(left)))
                else -> inside.across(insideWidth, left)
            }
            inside.at(insideX, y)
            if (inside.isReal) {
                onBodyPlaced?.invoke(IntSize(inside.width, inside.height), y)
                onHeadBottom?.invoke(if (insideBleeds) y else null)
            }
        } else if (title.isReal) {
            onHeadBottom?.invoke(null)
        }
        for ((i, ghost) in ghostParts.withIndex()) {
            val layer = ghosts.getOrNull(i) ?: continue
            ghost.fill(layer.bodySize).at(if (layer.isLarge) 0 else side, layer.bodyTop)
        }
        val tall = (y + (inside?.height ?: 0) + below).coerceIn(high)
        arrows?.let {
            val box = ARROWS_BOX.roundToPx()
            val inset = ARROWS_INSET.roundToPx()
            it.fill(IntSize(box, box)).at(wide - box - inset, inset)
        }
        when {
            opensWhole -> head?.fill(IntSize(wide, tall))?.at(0, 0)
            headOpens -> head?.fill(IntSize(wide, minOf(tall, maxOf(y, (TOP + HEAD_MIN).roundToPx()))))?.at(0, 0)
            else -> head?.fill(IntSize(room, y - top))?.at(side, top)
        }
        return IntSize(wide, tall)
    }
}

internal fun widgetSidePadding(isOnPhone: Boolean): Dp = if (isOnPhone) SIDE - CLOSER else SIDE

internal fun widgetLowPadding(isOnPhone: Boolean): Dp = if (isOnPhone) LOW - CLOSER else LOW

/** Free between the edge of the card and what stands in it. */
private val TOP = 16.dp
private val SIDE = 18.dp
private val LOW = 14.dp
private val CLOSER = 2.dp

private val BELOW_TITLE = Space.space05

/** Between a sign and its number. The sign is a little smaller than its box. */
private val AFTER_SIGN = 6.dp

/** Upper-right arrow box and title end clearance. */
private val ARROWS_BOX = 44.dp
private val ARROWS_INSET = Space.space1
private val ARROWS_END = 30.dp

/** Minimum height of the head tap zone in a large card below [TOP] (2 lines = 40dp, total 56dp). */
private val HEAD_MIN = 40.dp
