package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.lazy.LazyListLayoutInfo
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridLayoutInfo
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.staggeredgrid.LazyStaggeredGridLayoutInfo
import androidx.compose.foundation.lazy.staggeredgrid.LazyStaggeredGridState
import androidx.compose.ui.unit.dp
import kotlin.math.sign

/*
 * The page around a filter: where it goes when somebody has chosen something, and when the pill falls off it. The web has
 * the same rules, and both have the same tests.
 */

/** Where a page is: the thing at its upper edge, and how many pixels of that are above it already. */
internal data class PagePlace(
    val index: Int = 0,
    val offset: Int = 0,
)

/**
 * Where the page goes. For something new it goes to its top, and back to where it was as soon as nothing is chosen any more.
 * Whoever has only tried something comes back, too.
 */
internal class PagePlaces {
    private var value: NockerlFilterValue? = null
    private var tried: NockerlFilterValue? = null

    /** Where he was in "All", and where he was before he has tried something. */
    private var home: PagePlace? = null
    private var back: PagePlace? = null

    /**
     * Hears what is chosen and what somebody only tries.
     *
     * @param at where the page was until now.
     * @return where it goes, or nothing when it stays.
     */
    fun goesTo(
        value: NockerlFilterValue,
        tried: NockerlFilterValue?,
        at: PagePlace,
    ): PagePlace? {
        val (was, hadTried) = this.value to this.tried
        this.value = value
        this.tried = tried
        val isSame = was?.isSame(value) ?: return null
        if (isSame && (if (tried == null) hadTried == null else hadTried?.isSame(tried) == true)) return null
        if (tried != null) {
            back = back ?: at
            return PagePlace()
        }
        val from = back ?: at
        back = null
        return when {
            isSame -> from
            value.isAll -> (home ?: from).also { home = null }
            else -> PagePlace().also { if (was.isAll) home = from }
        }
    }
}

/** Says when the pill falls off the page. */
internal class PillFalls {
    private var way = 0.0

    /**
     * Somebody has scrolled himself.
     *
     * @param down how many dp. Up is less than 0. A finger that only goes to the side has not turned around.
     * @return whether it goes, or comes back, and nothing when it stays as it is.
     */
    fun by(down: Double): Boolean? {
        if (down == 0.0) return null
        way = if (sign(down) == sign(way)) way + down else down
        return when {
            way < -UP -> false
            way > DOWN -> true
            else -> null
        }
    }

    private companion object {
        /** From so many dp down on, it falls off the page, and from so many up on it comes back. */
        const val DOWN = 10.0
        const val UP = 6.0
    }
}

/** Near the top of the page, the pill is always there. */
internal val NEAR_TOP = 8.dp

/** Where the page is. Nobody knows it when something else scrolls there than a list, a grid or a column. */
internal fun ScrollableState.place(): PagePlace? =
    when (this) {
        is LazyListState -> PagePlace(firstVisibleItemIndex, firstVisibleItemScrollOffset)
        is LazyGridState -> PagePlace(firstVisibleItemIndex, firstVisibleItemScrollOffset)
        is LazyStaggeredGridState -> PagePlace(firstVisibleItemIndex, firstVisibleItemScrollOffset)
        is ScrollState -> PagePlace(offset = value)
        else -> null
    }

/**
 * How far the page can still scroll down, in pixels, or nothing when nobody knows it. A page that cannot scroll has 0,
 * and one whose last thing is not in view yet counts as long as any page.
 */
internal fun ScrollableState.rest(): Float? =
    when (this) {
        is ScrollState -> (maxValue - value).toFloat()
        is LazyListState -> layoutInfo.rest(canScrollForward)
        is LazyGridState -> layoutInfo.rest(canScrollForward)
        is LazyStaggeredGridState -> layoutInfo.rest(canScrollForward)
        else -> null
    }

/** How far a list can still scroll down, in pixels. */
internal fun LazyListLayoutInfo.rest(forward: Boolean): Float =
    restOf(forward, visibleItemsInfo.any { it.index == totalItemsCount - 1 }) {
        visibleItemsInfo.maxOf { it.offset + it.size } + afterContentPadding - viewportEndOffset
    }

/** How far a grid can still scroll down, in pixels. */
internal fun LazyGridLayoutInfo.rest(forward: Boolean): Float =
    restOf(forward, visibleItemsInfo.any { it.index == totalItemsCount - 1 }) {
        visibleItemsInfo.maxOf { it.offset.y + it.size.height } + afterContentPadding - viewportEndOffset
    }

/** How far a staggered grid can still scroll down, in pixels. */
internal fun LazyStaggeredGridLayoutInfo.rest(forward: Boolean): Float =
    restOf(forward, visibleItemsInfo.any { it.index == totalItemsCount - 1 }) {
        visibleItemsInfo.maxOf { it.offset.y + it.size.height } + afterContentPadding - viewportEndOffset
    }

/**
 * The rule of [rest] for all three kinds of lazy pages. Only when the last thing is in view, somebody knows where the page ends, and that is [below] the
 * lower edge: what ends the lowest counts, because in a grid that can be another one than the last.
 */
private inline fun restOf(
    forward: Boolean,
    isLastInView: Boolean,
    below: () -> Int,
): Float =
    when {
        !forward -> 0f
        isLastInView -> below().coerceAtLeast(0).toFloat()
        else -> Float.POSITIVE_INFINITY
    }

/** Moves the page there. A finger on it stops that. */
internal suspend fun ScrollableState.goTo(place: PagePlace) {
    when (this) {
        is LazyListState -> animateScrollToItem(place.index, place.offset)
        is LazyGridState -> animateScrollToItem(place.index, place.offset)
        is LazyStaggeredGridState -> animateScrollToItem(place.index, place.offset)
        is ScrollState -> animateScrollTo(place.offset)
    }
}
