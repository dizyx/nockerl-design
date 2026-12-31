package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.spring
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.overscroll
import androidx.compose.foundation.rememberOverscrollEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.HorizontalAlignmentLine
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.scrollBy
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.verticalScrollAxisRange
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import kotlinx.coroutines.launch
import kotlin.math.min
import kotlin.math.roundToInt

/** What a [HeldList] knows about itself. */
@Stable
internal class HeldListState {
    private val places = HeldPlaces()

    /** How far it is scrolled, in pixels. */
    private var scrolled by mutableFloatStateOf(0f)

    /** Becomes another one each time that something about the rows has changed. */
    private var turn by mutableIntStateOf(0)

    /** The row that has the keyboard. It exists also when nobody sees it. */
    var focused by mutableStateOf<String?>(null)
        private set

    fun hasFocus(
        id: String,
        has: Boolean,
    ) {
        if (has) {
            focused = id
        } else if (focused == id) {
            focused = null
        }
    }

    /** Whether somebody has scrolled into it, so that rows are above its upper edge. */
    val isScrolled by derivedStateOf { scrolled > 0f }

    /** How much of it is below its lower edge. Nobody knows that before its first picture. */
    fun below(): Float? {
        turn
        return if (places.whole > 0) places.most - scrolled else null
    }

    val range = ScrollAxisRange(value = { scrolled }, maxValue = { (below() ?: 0f) + scrolled })

    val scrolls =
        ScrollableState { more ->
            places.scrollBy(more).also { scrolled = places.scrolled }
        }

    /** Where the list is on the screen. */
    var place: LayoutCoordinates? = null

    /** What somebody has touched inside of the row that he holds. */
    private var touched: HeldLine? = null

    /** Somebody has touched this row, or a [line] in it. That stays below his finger while others open and close. */
    fun hold(
        id: String,
        line: HeldLine? = null,
    ) {
        touched = line
        val (list, one) = place to line?.place
        val top = places.onScreen(id)
        val isThere = top != null && list != null && one != null && list.isAttached && one.isAttached
        places.hold(id, if (isThere) list.localPositionOf(one, Offset.Zero).y - top else 0f)
    }

    /** Nobody has touched this row, and it has to be in view all the same. [HeldPlaces.leadTo] says more. */
    fun leadTo(
        id: String,
        part: Float,
    ) = places.leadTo(id, part)

    /** From now on, new rows at the beginning can push the others down again. */
    fun letGo() {
        touched = null
        places.hold(null)
    }

    fun near(
        rows: List<String>,
        guess: Int,
        further: Int,
    ): IntRange {
        turn
        scrolled
        return places.near(rows, guess, further)
    }

    /** How far each row still has to slide to its place, in pixels. */
    val slides = mutableMapOf<String, Animatable<Float, AnimationVector1D>>()
    private var stood = mapOf<String, Float>()

    /** The rows stand in another order from now on, and slide from where they are on the screen. */
    fun willSlide(rows: List<String>) {
        stood =
            rows.mapNotNull { id -> places.onScreen(id)?.let { id to it + (slides[id]?.value ?: 0f) } }.toMap()
    }

    fun change(
        rows: List<String>,
        now: Map<String, Placeable>,
        guess: Int,
        above: Int,
        below: Int,
        room: Int,
    ): HeldPlaces {
        val heights = now.mapValues { it.value.height }
        val line = touched?.let { now[places.held]?.get(it.line) }?.takeIf { it != AlignmentLine.Unspecified }
        if (places.change(rows, heights, guess, above, below, room, touched = line?.toFloat())) turn++
        if (scrolled != places.scrolled) scrolled = places.scrolled
        for ((id, before) in stood) {
            val now = places.onScreen(id) ?: continue
            if (id in heights && before != now) slides[id] = Animatable(before - now) else slides -= id
        }
        stood = emptyMap()
        return places
    }

    companion object {
        /** After the screen has been made anew, as when somebody opens his Fold, the same rows are there. */
        val Saved =
            listSaver<HeldListState, Any>(
                save = {
                    it.places
                        .first()
                        ?.toList()
                        .orEmpty()
                },
                restore = { (id, at) -> HeldListState().apply { places.startsAt(id as String to at as Float) } },
            )
    }
}

/** Something inside of a row of a [HeldList] that can be held, too. The [modifier] says where it is. */
@Stable
internal class HeldLine {
    val line = HorizontalAlignmentLine(::min)
    var place: LayoutCoordinates? = null
        private set

    val modifier =
        Modifier.onPlaced { place = it }.layout { measurable, space ->
            val one = measurable.measure(space)
            layout(one.width, one.height, mapOf(line to 0)) { one.place(0, 0) }
        }
}

/**
 * A list that scrolls by itself. It is as high as what is in it, and never higher than its room. Whatever happens in it, what
 * somebody has touched stays where it is, or else the first row that he sees. Compose's own lists keep only one of these two.
 * Only rows near the window exist, and a row that somebody has opened a text in still knows it when it comes back.
 *
 * @param rows also the ones that come or go right now.
 * @param guess so high is a row that nobody has seen yet.
 * @param above stands in it before the first row, and [below] behind the last one.
 */
@Composable
internal fun <T> HeldList(
    state: HeldListState,
    rows: List<T>,
    idOf: (T) -> String,
    guess: Dp,
    modifier: Modifier = Modifier,
    above: @Composable () -> Unit = {},
    below: @Composable () -> Unit = {},
    row: @Composable (item: T, isFirst: Boolean) -> Unit,
) {
    val ids = rows.map(idOf)
    val before = remember { arrayOf(ids) }
    val moves = remember { intArrayOf(0) }
    if (before[0] != ids) {
        val were = before[0].filter { it in ids }
        // Somebody who only comes or goes makes room for himself. Whoever changes his place slides there.
        if (were != ids.filter { it in were }) {
            state.willSlide(were)
            moves[0]++
        }
        before[0] = ids
    }
    LaunchedEffect(moves[0]) { for (slide in state.slides.values) launch { slide.animateTo(0f, SLIDES) } }

    val screen = LocalWindowInfo.current.containerSize.height
    val high = with(LocalDensity.current) { guess.roundToPx() }
    val near by remember(state, ids, high, screen) { derivedStateOf { state.near(ids, high, further = screen) } }
    val kept = rememberSaveableStateHolder()
    val scope = rememberCoroutineScope()
    val stretches = rememberOverscrollEffect()
    Layout(
        contents =
            listOf(
                { Box { above() } },
                {
                    for ((at, item) in rows.withIndex()) {
                        val id = ids[at]
                        if (at !in near && id != state.focused) continue
                        key(id) {
                            val focus = Modifier.onFocusChanged { state.hasFocus(id, it.hasFocus) }
                            Box(focus.layoutId(id)) { kept.SaveableStateProvider(id) { row(item, at == 0) } }
                        }
                    }
                },
                { Box { below() } },
            ),
        modifier =
            modifier
                .onPlaced { state.place = it }
                .overscroll(stretches)
                .clipToBounds()
                .scrollable(state.scrolls, Orientation.Vertical, stretches, reverseDirection = true)
                .semantics {
                    isTraversalGroup = true
                    verticalScrollAxisRange = state.range
                    collectionInfo = CollectionInfo(rowCount = rows.size, columnCount = 1)
                    scrollBy { _, y ->
                        scope.launch { state.scrolls.animateScrollBy(y) }
                        true
                    }
                },
        measurePolicy = remember(state, ids, high) { HeldLayout(state, ids, high) },
    )
}

private class HeldLayout(
    private val state: HeldListState,
    private val ids: List<String>,
    private val guess: Int,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (above, rows, below) = measurables
        val space = Constraints(minWidth = constraints.minWidth, maxWidth = constraints.maxWidth)
        val first = above.single().measure(space)
        val last = below.single().measure(space)
        val real = rows.associate { it.layoutId as String to it.measure(space) }
        val places =
            Snapshot.withoutReadObservation {
                state.change(ids, real, guess, first.height, last.height, room = constraints.maxHeight)
            }
        val wide = maxOf(constraints.minWidth, first.width, last.width, real.values.maxOfOrNull { it.width } ?: 0)
        return layout(wide, maxOf(constraints.minHeight, places.window)) {
            val top = state.range.value().roundToInt()
            first.placeRelative(0, -top)
            for ((id, row) in real) {
                val y = places.onScreen(id)?.roundToInt() ?: continue
                row.placeRelativeWithLayer(0, y) { translationY = state.slides[id]?.value ?: 0f }
            }
            last.placeRelative(0, places.whole - last.height - top)
        }
    }

    /** Whoever only asks how large it will be changes nothing in it. */
    private fun highOf(
        parts: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = parts.flatten().sumOf { it.maxIntrinsicHeight(width) } + guess * (ids.size - parts[1].size)

    private fun wideOf(
        parts: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = parts.flatten().maxOf { it.maxIntrinsicWidth(height) }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = wideOf(measurables, height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = wideOf(measurables, height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = highOf(measurables, width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = highOf(measurables, width)
}

private val SLIDES = spring<Float>(dampingRatio = 0.9f, stiffness = 380f)
