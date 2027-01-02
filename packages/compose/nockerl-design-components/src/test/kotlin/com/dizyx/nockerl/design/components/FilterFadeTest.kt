package com.dizyx.nockerl.design.components

import androidx.compose.foundation.MutatePriority
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.ScrollScope
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.lazy.LazyListItemInfo
import androidx.compose.foundation.lazy.LazyListLayoutInfo
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.staggeredgrid.LazyStaggeredGridState
import androidx.compose.ui.unit.IntSize
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * How far a page of a filter can still scroll down: nothing at its end, and as long as any page before that. The other
 * kinds of page are in the gallery, where a grid and a staggered grid stand on a real screen.
 */
class FilterFadeTest {
    @Test
    fun `a page that does not scroll has nothing left`() {
        assertEquals(0f, LazyListState().rest()!!, 0f)
        assertEquals(0f, LazyGridState().rest()!!, 0f)
        assertEquals(0f, LazyStaggeredGridState().rest()!!, 0f)
    }

    @Test
    fun `a kind of page that nobody knows counts as long`() {
        assertNull(Unknown().rest())
    }

    @Test
    fun `a list has left what of its last thing is below its edge, with the padding after it`() {
        assertEquals(0f, ListInfo(end = 900, at = 950).rest(forward = false), 0f)
        assertEquals(Float.POSITIVE_INFINITY, ListInfo(end = 940, at = null).rest(forward = true), 0f)
        assertEquals(52f, ListInfo(end = 900, pad = 12, at = 940).rest(forward = true), 0f)
        // Its last thing already ends above the lower edge of the list.
        assertEquals(0f, ListInfo(end = 900, pad = 12, at = 800).rest(forward = true), 0f)
    }

    /** A page that nobody among the known ones scrolls. */
    private class Unknown : ScrollableState {
        override val isScrollInProgress: Boolean = false

        override suspend fun scroll(
            scrollPriority: MutatePriority,
            block: suspend ScrollScope.() -> Unit,
        ) = Unit

        override fun dispatchRawDelta(delta: Float): Float = 0f
    }

    /** A list with so many things. Its last one ends at [at], or is not in view. */
    private class ListInfo(
        end: Int,
        at: Int?,
        pad: Int = 0,
    ) : LazyListLayoutInfo {
        override val visibleItemsInfo: List<LazyListItemInfo> =
            at?.let { listOf(ListItem(index = end - 1, offset = it - 60, size = 60)) }.orEmpty()
        override val viewportStartOffset = 0
        override val viewportEndOffset = end
        override val totalItemsCount = end
        override val viewportSize = IntSize(400, 800)
        override val orientation = Orientation.Vertical
        override val reverseLayout = false
        override val beforeContentPadding = 0
        override val afterContentPadding = pad
        override val mainAxisItemSpacing = 0
    }

    private class ListItem(
        override val index: Int,
        override val offset: Int,
        override val size: Int,
    ) : LazyListItemInfo {
        override val key: Any = index
    }
}
