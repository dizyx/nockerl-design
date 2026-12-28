package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Constraints

/**
 * Many things below each other. Only the ones near the screen exist, and the rest is empty room. For that, the
 * [heights] of all of them are known beforehand, in pixels. One that is just opening may be lower for a moment.
 *
 * @param above free above the first one, in pixels.
 * @param below free below the last one.
 */
@Composable
internal fun NearColumn(
    heights: List<Int>,
    modifier: Modifier = Modifier,
    above: Int = 0,
    below: Int = 0,
    item: @Composable (Int) -> Unit,
) {
    val tops = remember(heights) { heights.runningFold(0, Int::plus) }
    var near by remember { mutableStateOf(0..<FEW) }
    // A few are there at once.
    val isLong = heights.size > FEW
    val last = heights.lastIndex
    val shown = if (isLong) minOf(near.first, last)..minOf(near.last, last) else heights.indices
    val screen = LocalWindowInfo.current.containerSize.height
    val watch =
        if (isLong) {
            Modifier.onGloballyPositioned { near = near(tops, from = -it.positionInWindow().y - above, screen) }
        } else {
            Modifier
        }
    Layout(
        content = { for (index in shown) key(index) { item(index) } },
        modifier = modifier.then(watch),
    ) { items, space ->
        val wide = space.maxWidth
        val placed = items.map { it.measure(Constraints(minWidth = wide, maxWidth = wide)) }
        val more = placed.indices.sumOf { placed[it].height - heights[shown.first + it] }
        layout(wide, above + tops.last() + more + below) {
            var y = above + if (placed.isEmpty()) 0 else tops[shown.first]
            for (one in placed) {
                one.place(0, y)
                y += one.height
            }
        }
    }
}

/**
 * What is on the screen, and half a screen more at both ends, so that everything is there before somebody sees it.
 *
 * @param tops where each one begins, and at the end how high all of them are.
 * @param from how much is above the screen. When all of it starts further down, this is less than 0.
 */
internal fun near(
    tops: List<Int>,
    from: Float,
    screen: Int,
): IntRange {
    val count = tops.size - 1
    val (start, end) = from - screen / 2 to from + screen * 3 / 2

    // The last one that begins before this place.
    fun at(place: Float): Int {
        val found = tops.binarySearchBy(place) { it.toFloat() }
        return (if (found < 0) -found - 2 else found).coerceIn(0, count - 1)
    }
    return at(start)..at(end)
}

/** Up to so many, all of them exist. */
private const val FEW = 12
