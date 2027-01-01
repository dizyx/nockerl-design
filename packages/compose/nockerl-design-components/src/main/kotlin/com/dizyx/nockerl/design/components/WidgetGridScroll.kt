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
import kotlin.math.sign

/**
 * Lets the page around a grid scroll along with a card that grows or moves with the keyboard, and scrolls at the upper and
 * lower edges while a card is held there. The page belongs to the app, so this asks through nested scroll while telling
 * [LiesOverPage] not to hide a floating pill for it.
 */
internal class WidgetGridScroll {
    private val page = NestedScrollDispatcher()
    private var grid: LayoutCoordinates? = null

    /** Something in the grid that begins far above the page and ends far below it. One sees as much of it as of the page. */
    private var column: LayoutCoordinates? = null

    /** What lies over the lower edge of the page. */
    var over: LiesOverPage? = null

    /** Current upper edge of the grid in window pixels, updated synchronously on edge scroll so a held card never jitters. */
    var gridTop = 0f

    /** How much of the reveal way is left, from 1 to 0, and how far all of it goes. */
    private val left = Moving(0.0)
    private var by = 0f

    /** Where the upper edge of the grid will be at its end, and where it was after the last picture. */
    private var end = 0f
    private var at = 0f

    /** The page was at its end, but it may get higher in this picture. */
    private var triesAgain = false

    /** Edge-scroll speed in px/s (positive scrolls down, negative scrolls up), sub-pixel accumulator, and limit latch. */
    private var edgeSpeed = 0f
    private var edgeLeft = 0.0
    private var edgeAtLimit = false

    /** Called right after edge-scrolling shifts the page, so a held card updates its grid position in the same frame. */
    var onEdgeScrolled: (() -> Unit)? = null

    val isEdgeScrolling: Boolean get() = edgeSpeed != 0f && !edgeAtLimit

    val ofGrid: Modifier =
        Modifier.nestedScroll(object : NestedScrollConnection {}, page).onPlaced {
            grid = it
            gridTop = it.positionInWindow().y
        }
    val ofColumn: Modifier = Modifier.onPlaced { column = it }

    fun toWindowY(localY: Float): Float? = grid?.takeIf { it.isAttached }?.localToWindow(Offset(0f, localY))?.y

    fun stopReveal() {
        by = 0f
        left.rest(0.0)
    }

    /** @param box where the card will be in the grid, in pixels. */
    fun begins(
        box: IntRect,
        density: Float,
    ) {
        stopEdge()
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

    /** Updates edge-scrolling speed for a finger/cursor at [windowY]. Faster the closer to the visible edge. */
    fun edgeAt(
        windowY: Float,
        density: Float,
    ): Boolean {
        stopReveal()
        val seen = column?.takeIf { it.isAttached }?.boundsInWindow()?.takeIf { it.height > 0 }
        if (seen == null) {
            stopEdge()
            return false
        }
        val top = seen.top
        val bottom = seen.bottom - (over?.high ?: 0f)
        val zone = EDGE_ZONE * density
        val fastest = EDGE_FASTEST * density

        fun into(far: Float): Float = ((zone - far) / zone).coerceIn(0f, 1f).let { it * it }
        val speed = fastest * (into(bottom - windowY) - into(windowY - top))
        if (speed == 0f) {
            stopEdge()
            return false
        }
        if (edgeSpeed == 0f || sign(speed) != sign(edgeSpeed)) {
            edgeAtLimit = false
        }
        edgeSpeed = speed
        return !edgeAtLimit
    }

    fun stopEdge() {
        edgeSpeed = 0f
        edgeLeft = 0.0
        edgeAtLimit = false
    }

    fun step() {
        left.step(0.0, NAV_RUNS_ALONG)
        if (edgeSpeed != 0f && !edgeAtLimit) {
            edgeLeft += edgeSpeed / 1000.0
        }
    }

    fun isStill(): Boolean = !isEdgeScrolling && (by == 0f || left.isStill(0.0, UNSEEN / abs(by)))

    fun rest() {
        left.rest(0.0)
    }

    /**
     * For each picture. Drives edge scrolling while a card is held at an edge, or reveal scrolling after growing/keyboard
     * movement. As soon as somebody scrolls by himself, reveal stops and the page is his.
     *
     * @param isLower the grid is getting lower. Then a page goes back to its end by itself.
     */
    fun goes(
        isLower: Boolean,
        density: Float,
    ) {
        if (edgeSpeed != 0f && !edgeAtLimit) {
            val want = edgeLeft.toInt()
            if (want != 0) {
                edgeLeft -= want
                val went = scroll(-want.toFloat())
                if (went != 0f) {
                    gridTop += went
                    onEdgeScrolled?.invoke()
                } else {
                    edgeAtLimit = true
                    edgeLeft = 0.0
                }
            }
            return
        }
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

        /** So close to an edge auto-scrolling begins, in dp, and its top speed in dp/s. */
        private const val EDGE_ZONE = 72f
        private const val EDGE_FASTEST = 1000f

        /** Has the page moved by more than this, somebody else has done it. */
        private const val HIS = 1.5f
    }
}
