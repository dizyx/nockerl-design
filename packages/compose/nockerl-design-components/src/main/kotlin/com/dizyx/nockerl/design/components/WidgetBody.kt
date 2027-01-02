package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/**
 * Draws what stands in a [NockerlWidget] when it comes as plain data: one body in a small card, or up to four bodies below
 * each other in a large one. Graphs above the first list stay fixed while the lists below them scroll.
 *
 * @param title what a screen reader calls a graph.
 * @param side horizontal padding of the card, applied inside large mode so the scroll area reaches the edges.
 * @param low bottom padding of the card.
 * @param hasHeadBelowTitle whether a number or quiet line stands above this body (adds 8dp gap above a large list).
 * @param scrollState how far the lists in a large card are scrolled.
 * @param picture loads a picture of the body.
 * @param onOpen called with the `id` that a server has sent for a row, a line or a picture.
 * @param canOpen whether that leads somewhere.
 * @param isExternal whether a row of a list or a table leads to another website, by the `id` that a server has sent.
 */
@Composable
internal fun WidgetBodies(
    bodies: List<NockerlWidgetLargeBody>,
    title: String,
    side: Dp,
    low: Dp,
    hasHeadBelowTitle: Boolean,
    scrollState: ScrollState,
    picture: (@Composable (src: String) -> Unit)?,
    onOpen: ((id: String) -> Unit)?,
    canOpen: (id: String) -> Boolean,
    isExternal: ((id: String) -> Boolean)? = null,
    rowOpening: WidgetRowOpening? = null,
) {
    val isLarge = LocalWidgetIsLarge.current
    if (!isLarge && bodies.size == 1 && bodies[0].title == null) {
        val body = bodies[0].body
        CompositionLocalProvider(LocalGlideBodySlot provides "${body.kindName()}:0") {
            SingleBody(body, title, isOnlyChild = true, inScroll = false, picture, onOpen, canOpen, isExternal)
        }
        return
    }

    val firstScroll = bodies.indexOfFirst { !it.body.isDrawing() }
    val fixed = if (firstScroll < 0) bodies else bodies.take(firstScroll)
    val scrolled = if (firstScroll < 0) emptyList() else bodies.drop(firstScroll)
    val isOnly = bodies.size == 1
    val scrollAbove =
        if (isLarge &&
            scrolled.isNotEmpty() &&
            (fixed.isNotEmpty() || hasHeadBelowTitle)
        ) {
            Space.space2
        } else {
            0.dp
        }
    val fixedKinds =
        fixed.flatMap { item ->
            buildList {
                if (!item.title.isNullOrEmpty()) add(FixedKind.HEADING)
                add(if (item.body is NockerlWidgetBody.Marks) FixedKind.MARKS else FixedKind.PEAKS)
            }
        }
    val linePx =
        with(LocalDensity.current) {
            MaterialTheme.typography.bodyMedium
                .lineInDp()
                .toPx()
        }
    val headTablePx = with(LocalDensity.current) { LARGE_TABLE_HEAD.toPx() }
    val scrolledIsHeading =
        scrolled.flatMap { item ->
            buildList {
                if (!item.title.isNullOrEmpty()) add(true)
                add(false)
            }
        }
    val scrolledMaxHeights =
        scrolled.flatMap { item ->
            buildList {
                if (!item.title.isNullOrEmpty()) add(null)
                add(item.body.maxLargeHeightPx(linePx, headTablePx))
            }
        }

    fun nthOf(index: Int): Int {
        val kind = bodies[index].body.kindName()
        var n = 0
        for (j in 0 until index) if (bodies[j].body.kindName() == kind) n++
        return n
    }

    Layout(
        contents =
            listOf(
                {
                    for ((i, item) in fixed.withIndex()) {
                        val nth = nthOf(i)
                        val slot = "${item.body.kindName()}:$nth"
                        key(slot) {
                            CompositionLocalProvider(LocalGlideBodySlot provides slot) {
                                item.title?.takeIf { it.isNotEmpty() }?.let { heading ->
                                    SectionHeading(heading, Modifier.padding(horizontal = if (isLarge) side else 0.dp))
                                }
                                Box(
                                    modifier = if (isLarge) Modifier.padding(horizontal = side) else Modifier,
                                    propagateMinConstraints = true,
                                ) {
                                    SingleBody(
                                        body = item.body,
                                        title = item.title ?: title,
                                        isOnlyChild = isOnly,
                                        inScroll = false,
                                        picture = picture,
                                        onOpen = onOpen,
                                        canOpen = canOpen,
                                        isExternal = isExternal,
                                    )
                                }
                            }
                        }
                    }
                },
                {
                    if (scrolled.isNotEmpty()) {
                        WidgetScroll(
                            title = title,
                            side = side,
                            low = low,
                            scrollState = scrollState,
                            isHeading = scrolledIsHeading,
                            maxHeightOf = scrolledMaxHeights,
                        ) {
                            for ((offset, item) in scrolled.withIndex()) {
                                val i = firstScroll + offset
                                val nth = nthOf(i)
                                val slot = "${item.body.kindName()}:$nth"
                                key(slot) {
                                    CompositionLocalProvider(LocalGlideBodySlot provides slot) {
                                        item.title?.takeIf { it.isNotEmpty() }?.let { heading ->
                                            SectionHeading(heading)
                                        }
                                        SingleBody(
                                            body = item.body,
                                            title = item.title ?: title,
                                            isOnlyChild = isOnly,
                                            inScroll = true,
                                            picture = picture,
                                            onOpen = onOpen,
                                            canOpen = canOpen,
                                            isExternal = isExternal,
                                        )
                                    }
                                }
                            }
                        }
                    }
                },
            ),
        measurePolicy =
            remember(fixedKinds, scrolled.isNotEmpty(), isLarge, low, scrollAbove, rowOpening) {
                WidgetInLayout(fixedKinds, scrolled.isNotEmpty(), isLarge, low, scrollAbove, rowOpening)
            },
    )
}

@Composable
private fun SectionHeading(
    title: String,
    modifier: Modifier = Modifier,
) {
    val style = widgetTitle()
    Text(
        text = title,
        modifier =
            modifier
                .padding(top = Space.space3)
                .glideWord("word $title", slot = "heading", fontSize = style.fontSize)
                .semantics { heading() },
        color = LocalNockerlColors.current.onCard,
        style = style,
    )
}

@Composable
private fun SingleBody(
    body: NockerlWidgetBody,
    title: String,
    isOnlyChild: Boolean,
    inScroll: Boolean,
    picture: (@Composable (src: String) -> Unit)?,
    onOpen: ((id: String) -> Unit)?,
    canOpen: (id: String) -> Boolean,
    isExternal: ((id: String) -> Boolean)?,
) {
    fun leads(id: String): Boolean = sentId(id)?.let(canOpen) ?: false

    fun outside(id: String): Boolean = sentId(id)?.let { isExternal?.invoke(it) } ?: false
    val opens: ((String) -> Unit)? = onOpen?.let { open -> { id -> sentId(id)?.let(open) } }
    val isLarge = LocalWidgetIsLarge.current
    val glide = LocalCardGlide.current
    val bodySlot = LocalGlideBodySlot.current
    when (body) {
        is NockerlWidgetBody.Peaks -> {
            val drawnKey = "peaks $title"
            val token = GlideId(drawnKey, "", bodySlot)
            val sizing = if (isLarge && inScroll && !isOnlyChild) Modifier.height(PEAKS_IN_SCROLL) else Modifier
            CompositionLocalProvider(LocalGlideEndsPx provides { glide?.drawnTargetWidthPx(token) }) {
                NockerlPeakChart(
                    peaks = body.peaks,
                    modifier = sizing.glideDrawn(drawnKey),
                    max = body.max,
                    contentDescription = title,
                    fillsHeight = true,
                )
            }
        }

        is NockerlWidgetBody.Marks -> {
            val sizing = if (isLarge && inScroll && !isOnlyChild) Modifier.height(MARKS_MULTI) else Modifier
            NockerlMarkLine(
                marks = body.marks,
                from = body.from,
                to = body.to,
                modifier = sizing.glideDrawn("marks $title"),
                contentDescription = title,
            )
        }

        is NockerlWidgetBody.Bars ->
            NockerlBarList(body.bars, max = body.max, more = body.more, fillsHeight = true)

        is NockerlWidgetBody.Rows ->
            NockerlWidgetRows(
                rows =
                    body.rows.map { row ->
                        val can = row.canOpen && leads(row.id)
                        val out = can && (row.external || outside(row.id))
                        if (can != row.canOpen || out != row.external) row.copy(canOpen = can, external = out) else row
                    },
                lines = body.lines,
                more = body.more,
                onOpen = opens,
            )

        is NockerlWidgetBody.Table ->
            NockerlWidgetTable(
                rows =
                    body.rows.map { row ->
                        val can = row.canOpen && leads(row.id)
                        val out = can && (row.external || outside(row.id))
                        if (can != row.canOpen || out != row.external) row.copy(canOpen = can, external = out) else row
                    },
                columns = body.columns,
                more = body.more,
                onOpen = opens,
            )

        is NockerlWidgetBody.Log -> WidgetLog(body, opens, ::leads)
        is NockerlWidgetBody.Words -> WidgetWords(body)
        is NockerlWidgetBody.Pictures -> WidgetPictures(body, picture, opens, ::leads)
    }
}

private enum class FixedKind { HEADING, MARKS, PEAKS }

/**
 * Arranges fixed graphs above the scrollable list area inside a [NockerlWidget].
 * When a graph stands above a list in a large card, marks get 92dp and peaks get between 112dp and 184dp.
 */
private class WidgetInLayout(
    private val fixedKinds: List<FixedKind>,
    private val hasScroll: Boolean,
    private val isLarge: Boolean,
    private val low: Dp,
    private val scrollAbove: Dp,
    private val rowOpening: WidgetRowOpening?,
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
        val (fixed, scrollSlot) = parts
        val scroll = scrollSlot.singleOrNull()
        val wide = if (width == Constraints.Infinity) parts.flatten().maxOfOrNull { it.wanted } ?: 0 else width
        val padLow = if (isLarge && !hasScroll) low.roundToPx() else 0
        val gap = scrollAbove.roundToPx()

        if (fixed.size == 1 && scroll == null) {
            val part = fixed[0]
            val avail = (high.first - padLow).coerceAtLeast(0)..high.last.without(padLow)
            if (avail.first == avail.last) {
                part.fill(IntSize(wide, avail.first))
            } else {
                part.across(wide, avail)
            }
            part.at(0, 0)
            return IntSize(wide, (part.height + padLow).coerceIn(high))
        }

        val openPart = rowOpening?.currentPart() ?: 0f
        val marksH = MARKS_MULTI.shrunkWith(openPart).roundToPx()
        val peaksMin = PEAKS_ABOVE_MIN.shrunkWith(openPart).roundToPx()
        val peaksMax = PEAKS_ABOVE_MAX.roundToPx()
        var usedFixed = 0
        val peakIndices = mutableListOf<Int>()
        for ((i, part) in fixed.withIndex()) {
            when (fixedKinds[i]) {
                FixedKind.HEADING -> usedFixed += part.across(wide).height
                FixedKind.MARKS -> usedFixed += part.fill(IntSize(wide, marksH)).height
                FixedKind.PEAKS -> peakIndices += i
            }
        }
        val bounded = high.last != Constraints.Infinity
        val targetTotal = if (bounded) high.last else high.first
        if (peakIndices.isNotEmpty()) {
            val scrollNatural = scroll?.heightIn(wide) ?: 0
            val freeForPeaks =
                if (bounded) {
                    (targetTotal - usedFixed - gap - padLow - scrollNatural).coerceAtLeast(0)
                } else {
                    peaksMax * peakIndices.size
                }
            val each = (freeForPeaks / peakIndices.size).coerceIn(peaksMin, peaksMax)
            for (i in peakIndices) {
                fixed[i].fill(IntSize(wide, each))
                usedFixed += each
            }
        }

        var y = 0
        for (part in fixed) {
            part.at(0, y)
            y += part.height
        }
        if (scroll != null) {
            y += gap
            val remainLow = (high.first - y).coerceAtLeast(0)
            val remainHigh = high.last.without(y)
            if (bounded) {
                scroll.fill(IntSize(wide, remainHigh))
            } else {
                scroll.across(wide, remainLow..remainHigh)
            }
            scroll.at(0, y)
            y += scroll.height
        }
        return IntSize(wide, (y + padLow).coerceIn(high))
    }
}

private fun NockerlWidgetBody.isDrawing(): Boolean = this is NockerlWidgetBody.Peaks || this is NockerlWidgetBody.Marks

private fun NockerlWidgetBody.kindName(): String =
    when (this) {
        is NockerlWidgetBody.Peaks -> "peaks"
        is NockerlWidgetBody.Marks -> "marks"
        is NockerlWidgetBody.Bars -> "bars"
        is NockerlWidgetBody.Rows -> "rows"
        is NockerlWidgetBody.Table -> "table"
        is NockerlWidgetBody.Log -> "log"
        is NockerlWidgetBody.Words -> "words"
        is NockerlWidgetBody.Pictures -> "pictures"
    }

/** Upper limit on how high a list may grow when sharing extra room inside a large card (3.8 lines per row). */
private fun NockerlWidgetBody.maxLargeHeightPx(
    linePx: Float,
    tableHeadPx: Float,
): Int? =
    when (this) {
        is NockerlWidgetBody.Rows -> {
            val hasValues = rows.any { it.values != null }
            val count = rows.size + if (more > 0) (if (hasValues) 0.5f else 0.8f) else 0f
            if (hasValues) {
                val perRow = if (rows.any { it.values != null && it.sign == null }) 97f else 77f
                (count * perRow * (linePx / 20f)).roundToInt()
            } else {
                (count * LARGE_ROW_LINES * linePx).roundToInt()
            }
        }

        is NockerlWidgetBody.Table -> {
            val count = rows.size + if (more > 0) 1 else 0
            val head = if (columns.isNotEmpty()) tableHeadPx else 0f
            (count * LARGE_ROW_LINES * linePx + head).roundToInt()
        }

        is NockerlWidgetBody.Bars -> {
            val count = bars.size + if (more > 0) 0.8f else 0f
            (count * LARGE_ROW_LINES * linePx).roundToInt()
        }

        else -> null
    }

internal val MARKS_MULTI = 92.dp
internal val PEAKS_ABOVE_MIN = 112.dp
internal val PEAKS_ABOVE_MAX = 184.dp
internal val GRAPH_OPEN_MIN = 80.dp

internal fun Dp.shrunkWith(openPart: Float): Dp = this - (this - GRAPH_OPEN_MIN) * openPart

private val PEAKS_IN_SCROLL = 128.dp
private val LARGE_TABLE_HEAD = 28.dp
private const val LARGE_ROW_LINES = 3.8f
