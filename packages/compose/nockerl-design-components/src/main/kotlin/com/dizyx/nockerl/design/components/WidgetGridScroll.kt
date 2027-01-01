package com.dizyx.nockerl.design.components

import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollDispatcher
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.unit.IntRect
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Lets the page around a grid scroll along with a card that grows, until one sees all of it. The page belongs to the app. So
 * this asks for it as a list does that is at its end: whatever scrolls around it takes the rest of the way.
 */
internal class WidgetGridScroll {
    private val page = NestedScrollDispatcher()
    private var grid: LayoutCoordinates? = null

    /** Something in the grid that begins far above the page and ends far below it. One sees as much of it as of the page. */
    private var column: LayoutCoordinates? = null

    /** What lies over the lower edge of the page. */
    var over: LiesOverPage? = null

    /** How much of the way is left, from 1 to 0, and how far all of it goes. */
    private val left = Moving(0.0)
    private var by = 0f

    /** Where the upper edge of the grid will be at its end, and where it was after the last picture. */
    private var end = 0f
    private var at = 0f

    /** The page was at its end, but it may get higher in this picture. */
    private var triesAgain = false

    val ofGrid: Modifier = Modifier.nestedScroll(object : NestedScrollConnection {}, page).onPlaced { grid = it }
    val ofColumn: Modifier = Modifier.onPlaced { column = it }

    /** @param box where the card will be in the grid, in pixels. */
    fun begins(
        box: IntRect,
        density: Float,
    ) {
        by = 0f
        val seen = column?.takeIf { it.isAttached }?.boundsInWindow()?.takeIf { it.height > 0 } ?: return
        val (top, around) = (topNow() ?: return) to AROUND * density
        val above = top + box.top - around - seen.top
        val below = top + box.bottom + around - seen.bottom + (over?.high ?: 0f)
        by = if (above < 0) above else min(above, max(0f, below))
        end = top - by
        at = top
        left.at = 1.0
        left.speed = 0.0
        triesAgain = true
    }

    fun step() = left.step(0.0, NAV_RUNS_ALONG)

    fun isStill(): Boolean = by == 0f || left.isStill(0.0, UNSEEN / abs(by))

    fun rest() = left.rest(0.0)

    /**
     * For each picture. As soon as somebody scrolls by himself, the page is his.
     *
     * At its end, a page can't go farther, and in the next picture it can, because the grid is still getting higher. So what
     * counts is where it really is.
     *
     * @param isLower the grid is getting lower. Then a page goes back to its end by itself.
     */
    fun goes(
        isLower: Boolean,
        density: Float,
    ) {
        if (by == 0f) return
        val top = topNow()
        val moved = (top ?: at) - at
        if (top == null || (abs(moved) > HIS * density && !(isLower && moved > 0))) {
            by = 0f
            return
        }
        val wanted = (end + by * left.at).toFloat() - top
        val went = scroll(wanted)
        at = top + went
        if (left.at != 0.0) return
        if (!triesAgain || abs(wanted - went) < 1) by = 0f
        triesAgain = false
    }

    private fun scroll(by: Float): Float {
        fun scrolls() = page.dispatchPostScroll(Offset.Zero, Offset(0f, by), NestedScrollSource.SideEffect).y
        return over?.whileItMoves(::scrolls) ?: scrolls()
    }

    private fun topNow(): Float? = grid?.takeIf { it.isAttached }?.positionInWindow()?.y

    companion object {
        /** So high is the column. That is more than any page. */
        const val FAR = 200_000

        /** Free around what comes into view, in dp. */
        private const val AROUND = 16f

        /** Has the page moved by more than this, somebody else has done it. */
        private const val HIS = 1.5f
    }
}
