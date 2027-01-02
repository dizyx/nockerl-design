package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection

/**
 * A layout that works out where everything goes from the sizes of its parts. They can tell these before they
 * exist. So it can say beforehand how high it will be, and a row can be as high as what is in it.
 */
internal abstract class ArrangedLayout : MultiContentMeasurePolicy {
    /**
     * Gives the [parts] of each slot their sizes and places. A part without a place is not shown.
     *
     * @param width how much room there is, or [Constraints.Infinity].
     * @return how large all of it is.
     */
    abstract fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize

    /**
     * The same for one that does something with the height of its place, such as a list in a card. Most of them do not, and
     * are as high as what is in them.
     *
     * @param high how high it has to be at least, and how high it may be. There can be no end to that.
     */
    protected open fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize = arrange(parts, width)

    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val parts = measurables.map { slot -> slot.map { Part(it, isReal = true) } }
        val size = arrangeIn(parts, constraints.maxWidth, constraints.minHeight..constraints.maxHeight)
        return layout(maxOf(size.width, constraints.minWidth), size.height) {
            for (slot in parts) for (part in slot) part.show(this)
        }
    }

    private fun Density.ask(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int = Constraints.Infinity,
    ): IntSize = arrange(measurables.map { slot -> slot.map { Part(it, isReal = false) } }, width)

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
}

/** Something in an [ArrangedLayout]. When it is not real, somebody only wants to know how large it would be. */
internal class Part(
    private val what: IntrinsicMeasurable,
    val isReal: Boolean,
) {
    private var measured: Placeable? = null
    private var place: IntOffset? = null
    private var dynamicPlace: (() -> IntOffset)? = null
    private var zIndex: Float = 0f
    private var layerBlock: (GraphicsLayerScope.() -> Unit)? = null

    var width = 0
        private set
    var height = 0
        private set

    /** Makes it as large as it wants to be in so much [room]. */
    fun fit(room: Int): Part {
        if (isReal) return measure(Constraints(maxWidth = room))
        width = minOf(what.maxIntrinsicWidth(Constraints.Infinity), room)
        height = what.minIntrinsicHeight(width)
        return this
    }

    /** Makes it as wide as all of the [room]. */
    fun across(room: Int): Part {
        if (room == Constraints.Infinity) return fit(room)
        if (isReal) return measure(Constraints.fixedWidth(room))
        width = room
        height = what.minIntrinsicHeight(room)
        return this
    }

    /** The same for something that may be higher or lower than it wants to be. */
    fun across(
        room: Int,
        high: IntRange,
    ): Part {
        if (isReal) return measure(Constraints(room, room, high.first, high.last))
        width = room
        height = what.minIntrinsicHeight(room).coerceIn(high)
        return this
    }

    /** Makes it exactly so large. */
    fun fill(size: IntSize): Part {
        if (isReal) return measure(Constraints.fixed(size.width, size.height))
        width = size.width
        height = size.height
        return this
    }

    private fun measure(constraints: Constraints): Part {
        val now = (what as Measurable).measure(constraints)
        measured = now
        width = now.width
        height = now.height
        return this
    }

    /** How high it would be in so much [room]. This does not make it so. */
    fun heightIn(room: Int): Int = what.minIntrinsicHeight(room)

    /** How wide it would be if there was no end to the room. */
    val wanted: Int get() = what.maxIntrinsicWidth(Constraints.Infinity)

    /** Optional parent data attached by the child's modifiers. */
    val parentData: Any? get() = what.parentData

    /** Where the letters of its first line stand, when it has some. Only something real knows that. */
    val feet: Int? get() = measured?.get(FirstBaseline)?.takeIf { it != AlignmentLine.Unspecified }

    fun at(
        x: Int,
        y: Int,
        zIndex: Float = 0f,
        layer: (GraphicsLayerScope.() -> Unit)? = null,
    ) {
        place = IntOffset(x, y)
        dynamicPlace = null
        this.zIndex = zIndex
        this.layerBlock = layer
    }

    fun atDynamic(
        zIndex: Float = 0f,
        layer: (GraphicsLayerScope.() -> Unit)? = null,
        position: () -> IntOffset,
    ) {
        place = null
        dynamicPlace = position
        this.zIndex = zIndex
        this.layerBlock = layer
    }

    fun show(scope: Placeable.PlacementScope) {
        val pos = dynamicPlace?.invoke() ?: place ?: return
        val block = layerBlock
        with(scope) {
            if (block != null) {
                measured?.placeRelativeWithLayer(pos.x, pos.y, zIndex, block)
            } else {
                measured?.placeRelative(pos.x, pos.y, zIndex)
            }
        }
    }
}

/** What is left of the room. Somebody may ask how wide something would like to be, and then there is no end to it. */
internal fun Int.without(width: Int): Int = if (this == Constraints.Infinity) this else maxOf(0, this - width)

/** Puts parts beside each other, and into the next row when there is no room. */
internal fun inRows(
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

/** Parts beside each other. What has no room goes into the next row, and nothing is ever cut off. */
@Composable
internal fun InRows(
    layout: RowsLayout,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) = Layout(contents = listOf(content), modifier = modifier, measurePolicy = layout)

/**
 * The parts of a row stand in the middle of it. Compose has a `FlowRow` for this, but that often says a wrong height
 * beforehand.
 *
 * @param gap between two parts.
 * @param betweenRows between two rows.
 * @param side where the rows begin, or end, or have their middle.
 * @param fills whether all of it is as wide as the room, and not only as wide as its widest row.
 */
internal class RowsLayout(
    private val gap: Dp,
    private val betweenRows: Dp,
    private val side: Alignment.Horizontal = Alignment.Start,
    private val fills: Boolean = side == Alignment.End,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val rows = Rows(parts.single(), width, gap.roundToPx(), betweenRows.roundToPx(), side, fills)
        rows.at(0, 0)
        return rows.size
    }
}

/** The same in the middle of another layout: parts in rows, with a size of their own. */
internal class Rows(
    parts: List<Part>,
    room: Int,
    gap: Int,
    betweenRows: Int,
    side: Alignment.Horizontal = Alignment.Start,
    fills: Boolean = side == Alignment.End,
) {
    private val places = mutableListOf<Pair<Part, IntOffset>>()
    val size: IntSize

    init {
        val rows = inRows(parts.map { it.fit(room) }, room, gap)
        val needed = rows.map { row -> row.sumOf { it.width } + gap * (row.size - 1) }
        val widest = needed.maxOrNull() ?: 0
        val wide = if (fills && room != Constraints.Infinity) maxOf(room, widest) else widest
        var y = 0
        rows.forEachIndexed { i, row ->
            if (i > 0) y += betweenRows
            val high = row.maxOf { it.height }
            // Somebody else turns all of it around for a language that goes to the left.
            var x = side.align(needed[i], wide, LayoutDirection.Ltr)
            for (part in row) {
                places += part to IntOffset(x, y + (high - part.height) / 2)
                x += part.width + gap
            }
            y += high
        }
        size = IntSize(wide, y)
    }

    fun at(
        left: Int,
        top: Int,
    ) = places.forEach { (part, place) -> part.at(left + place.x, top + place.y) }
}
