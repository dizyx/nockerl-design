package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * The row at the top of the cards for a tool, for thinking and for a subagent: a tile, a title with labels, a
 * second line, and how it is doing.
 *
 * A label that has no room behind the title goes below it. When there is very little room for the words, what
 * is at the right goes below them.
 *
 * @param behind lies below everything and is as large as the row: the button.
 * @param title the title, and each label behind it.
 * @param second another line below them, or nothing.
 * @param end what is at the right.
 */
@Composable
internal fun CardHead(
    behind: @Composable () -> Unit,
    tile: @Composable () -> Unit,
    title: @Composable () -> Unit,
    second: @Composable () -> Unit,
    end: @Composable () -> Unit,
) {
    val least = Space.space16.grownWith(LETTERS)
    Layout(
        contents = listOf(tile, title, second, end, behind),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(least) { HeadLayout(least) },
    )
}

/**
 * It works out where everything goes from the sizes of the parts. They can tell these before they exist. So the
 * row can say beforehand how high it will be.
 */
private class HeadLayout(
    private val least: Dp,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val row =
            arrange(measurables, constraints.maxWidth) { part, room ->
                val measured = part.measure(Constraints(maxWidth = room))
                Part(measured.width, measured.height, measured)
            }
        val behind = measurables.last().map { it.measure(Constraints.fixed(row.width, row.height)) }
        return layout(row.width, row.height) {
            for (part in behind) part.place(0, 0)
            for (part in row.parts) part.measured?.placeRelative(part.x, part.y)
        }
    }

    private fun IntrinsicMeasureScope.ask(
        parts: List<List<IntrinsicMeasurable>>,
        width: Int = Constraints.Infinity,
    ): Arranged =
        arrange(parts, width) { part, room ->
            val wide = minOf(part.maxIntrinsicWidth(Constraints.Infinity), room)
            Part(wide, part.minIntrinsicHeight(wide))
        }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = ask(measurables).width

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = ask(measurables).width

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = ask(measurables, width).height

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = ask(measurables, width).height

    /** @param size measures a part, or asks it how large it will be in so much room. */
    private fun <P : IntrinsicMeasurable> Density.arrange(
        all: List<List<P>>,
        width: Int,
        size: (part: P, room: Int) -> Part,
    ): Arranged {
        val (tile, title, second, end) = all
        val side = Space.space3.roundToPx()
        val gap = GAP.roundToPx()
        val inner = width.without(2 * side)
        val sign = size(tile.single(), inner)
        val right = size(end.single(), inner)
        val beside = inner.without(sign.width + gap + gap + right.width)
        val isBelow = beside < least.roundToPx()
        val room = if (isBelow) inner.without(sign.width + gap) else beside

        val betweenLabels = Space.space2.roundToPx()
        val betweenRows = Space.space05.roundToPx()
        val rows = inRows(title.map { size(it, room) }, room, betweenLabels) + second.map { listOf(size(it, room)) }
        val wordsWide = rows.maxOf { row -> row.sumOf { it.width } + betweenLabels * (row.size - 1) }
        val wordsHigh = rows.sumOf { row -> row.maxOf { it.height } } + betweenRows * (rows.size - 1)
        val needed = 2 * side + sign.width + gap + wordsWide + gap + right.width

        val first = maxOf(sign.height, wordsHigh, if (isBelow) 0 else right.height)
        val content = if (isBelow) first + Space.space1.roundToPx() + right.height else first
        val row =
            Arranged(
                width = if (width == Constraints.Infinity) needed else width,
                height = maxOf(ROW.roundToPx(), content + 2 * Space.space2.roundToPx()),
                parts = rows.flatten() + sign + right,
            )
        val top = (row.height - content) / 2
        val rightAt = if (isBelow) content - right.height else (first - right.height) / 2
        sign.at(side, top + (first - sign.height) / 2)
        right.at(row.width - side - right.width, top + rightAt)
        var y = top + (first - wordsHigh) / 2
        for (parts in rows) {
            val high = parts.maxOf { it.height }
            var x = side + sign.width + gap
            for (part in parts) {
                part.at(x, y + (high - part.height) / 2)
                x += part.width + betweenLabels
            }
            y += high + betweenRows
        }
        return row
    }
}

/** A part of the row, how large it is, and where it goes. It is [measured] when the row is really laid out. */
private class Part(
    val width: Int,
    val height: Int,
    val measured: Placeable? = null,
) {
    var x = 0
        private set
    var y = 0
        private set

    fun at(
        x: Int,
        y: Int,
    ) {
        this.x = x
        this.y = y
    }
}

private class Arranged(
    val width: Int,
    val height: Int,
    val parts: List<Part>,
)

/** Puts parts beside each other, and into the next row when there is no room. */
private fun inRows(
    parts: List<Part>,
    room: Int,
    gap: Int,
): List<List<Part>> {
    val rows = mutableListOf<MutableList<Part>>()
    var free = 0
    for (part in parts) {
        if (rows.isEmpty() || free < gap + part.width) {
            rows += mutableListOf(part)
            free = room - part.width
        } else {
            rows.last() += part
            free -= gap + part.width
        }
    }
    return rows
}

/** Somebody may ask how wide the row would like to be. Then there is no end to the room. */
private fun Int.without(width: Int): Int = if (this == Constraints.Infinity) this else maxOf(0, this - width)

/** The round sign at the start of the row. */
@Composable
internal fun CardTile(
    color: Color,
    icon: ImageVector,
) {
    Box(
        modifier =
            Modifier
                .size(24.dp.grownWith(LETTERS))
                .nockerlHardShadow(elevation = NockerlElevation.Level1, shape = CircleShape)
                .background(color, CircleShape)
                .nockerlLitSurface(shape = CircleShape, highlight = Color.White.copy(alpha = 0.28f)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(14.dp.grownWith(LETTERS)),
            tint = SignOnTile,
        )
    }
}

/**
 * The whole row for a screen reader, in one sentence, and for a finger, when the card can be opened. It lies
 * behind the words. So a link in them works by itself.
 *
 * @param isNews whether a screen reader says it at once, because it needs attention now.
 */
@Composable
internal fun CardButton(
    said: String,
    isNews: Boolean,
    isOpen: Boolean,
    canOpen: Boolean,
    onToggle: () -> Unit,
) {
    val button =
        if (canOpen) {
            Modifier
                .semantics { stateDescription = if (isOpen) "Expanded" else "Collapsed" }
                .clickable(role = Role.Button, onClick = onToggle)
        } else {
            Modifier
        }
    val sentence =
        Modifier.semantics {
            contentDescription = said
            if (isNews) liveRegion = LiveRegionMode.Polite
        }
    Box(modifier = sentence.then(button))
}

/**
 * How it is doing, and the arrow. The room of the arrow stays when there is none, so that what is beside it
 * stands in one column in all cards.
 *
 * @param canOpen is asked when the arrow is drawn, because only then it is known what has no room in the row.
 */
@Composable
internal fun CardEnd(
    isOpen: Boolean,
    canOpen: () -> Boolean,
    status: @Composable RowScope.() -> Unit,
) {
    val turn by animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "nockerlCardArrow",
    )
    Row(
        modifier = Modifier.clearAndSetSemantics {},
        horizontalArrangement = Arrangement.spacedBy(GAP),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        status()
        Icon(
            imageVector = ChevronSign,
            contentDescription = null,
            modifier =
                Modifier
                    .size(16.dp.grownWith(LETTERS))
                    .drawWithContent { if (canOpen()) drawContent() }
                    .rotate(turn),
            tint = LocalNockerlColors.current.onCardMuted,
        )
    }
}

private val LETTERS = 12.sp

/** Between the tile, the words, how it is doing, and the arrow. */
private val GAP = 10.dp

/** What a finger needs. */
private val ROW = 48.dp
