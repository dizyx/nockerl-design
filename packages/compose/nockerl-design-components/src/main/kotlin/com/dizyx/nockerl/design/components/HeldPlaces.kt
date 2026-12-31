package com.dizyx.nockerl.design.components

/**
 * Where the rows of a list stand, and how far it is scrolled. When a row gets higher or lower, comes or goes, this works out
 * how far it has to be scrolled now, so that what somebody looks at stays where it is on the screen: what he has touched last,
 * as long as he sees it, and otherwise the first row that he sees. At the very beginning, the list stays at its beginning.
 *
 * All of it is in pixels.
 */
internal class HeldPlaces {
    /** One row of the list. */
    private data class Place(
        val top: Int,
        val high: Int,
    )

    private val known = mutableMapOf<String, Int>()
    private var places = mapOf<String, Place>()

    /** The rows that have these places, and how much stands above the first one. */
    private var order = emptyList<String>()
    private var above = 0

    /** The row that somebody has touched last. It stays below his finger. */
    var held: String? = null
        private set

    /** So far below the upper edge of that row is what he has touched in it. */
    private var inside = 0f

    /** Where a row has to be on the screen as soon as there are rows. */
    private var wanted: Pair<String, Float>? = null

    /** The first row that somebody sees, and where it is. */
    fun first(): Pair<String, Float>? =
        places.entries
            .firstOrNull {
                it.value.top + it.value.high > scrolled
            }?.let { it.key to it.value.top - scrolled }

    fun startsAt(row: Pair<String, Float>) {
        wanted = row
    }

    /** A row that has to be in view although nobody has touched it, and in which upper part of the window it can begin. */
    private var led: Pair<String, Float>? = null
    private var isLedUp = false

    /**
     * Brings a row into view as soon as it is there. One that begins in the upper [part] of what somebody sees stays where
     * it is. Every other one begins at the upper edge, also while it still unfolds, until somebody scrolls or touches a row.
     */
    fun leadTo(
        id: String,
        part: Float,
    ) {
        led = id to part
        isLedUp = false
    }

    fun hold(
        id: String?,
        inside: Float = 0f,
    ) {
        held = id
        this.inside = inside
        led = null
    }

    /** How far it is scrolled. */
    var scrolled = 0f
        private set

    /** How high all of it is, and how much of that somebody sees. */
    var whole = 0
        private set
    var window = 0
        private set

    /** So far it can be scrolled. */
    val most: Int get() = maxOf(0, whole - window)

    /** Where a row stands on the screen, or nothing when it has no place yet. */
    fun onScreen(id: String): Float? = places[id]?.let { it.top - scrolled }

    /** Whether somebody sees a row that is so far [beside] its place. */
    fun isSeen(
        id: String,
        beside: Float,
    ): Boolean {
        val (top, high) = places[id] ?: return false
        return top + high + beside > scrolled && top + beside < scrolled + window
    }

    /** Somebody scrolls so much further. This says how much of that it could do. */
    fun scrollBy(more: Float): Float {
        led = null
        val before = scrolled
        val wanted = scrolled + more
        scrolled = wanted.coerceIn(0f, most.toFloat())
        // Whoever scrolls to something stops as soon as anything is missing, also the smallest rounding error.
        return if (scrolled == wanted) more else scrolled - before
    }

    /**
     * The rows have other heights now, or others are there.
     *
     * @param rows their ids, in their order.
     * @param heights the ones of the rows that exist. For the others, the last one counts that is known, or [guess].
     * @param above so much stands above the first row, and [below] the last one.
     * @param room so much of it can be seen at most.
     * @param touched so far below the upper edge of the [held] row is by now what somebody has touched in it. Without that, it
     *   is still where it was.
     * @return whether anything is somewhere else now.
     */
    fun change(
        rows: List<String>,
        heights: Map<String, Int>,
        guess: Int,
        above: Int,
        below: Int,
        room: Int,
        touched: Float? = null,
    ): Boolean {
        val were = Triple(places, whole, window)
        known += heights
        known.keys.retainAll(rows.toSet())
        this.above = above
        val now = placesOf(rows, guess)
        val start = scrolledFor(rows, now, touched ?: inside)
        if (held != null && touched != null) inside = touched
        if (rows.isNotEmpty()) wanted = null
        order = rows
        places = now
        whole = above + now.values.sumOf { it.high } + below
        window = minOf(whole, room)
        scrolled = start.coerceIn(0f, most.toFloat())
        goesUp()
        return were != Triple(places, whole, window)
    }

    /** The row that has to be in view begins at the upper edge, when it is not to be seen well where it is. */
    private fun goesUp() {
        val (id, part) = led ?: return
        val top = places[id]?.top ?: return
        if (!isLedUp && top - scrolled in 0f..window * part) {
            // As long as it does not exist, nobody knows how high the rows above it are.
            if (id in known) led = null
            return
        }
        isLedUp = true
        scrolled = top.coerceAtMost(most).toFloat()
    }

    private fun placesOf(
        rows: List<String>,
        guess: Int,
    ): Map<String, Place> {
        var top = above
        return rows.associateWith { id -> Place(top, known[id] ?: guess).also { top += it.high } }
    }

    /**
     * So far it has to be scrolled as soon as the rows are in these places, so that nothing moves for somebody who looks at it.
     *
     * @param touched so far below the upper edge of the [held] row is by then what somebody has touched in it.
     */
    private fun scrolledFor(
        rows: List<String>,
        now: Map<String, Place>,
        touched: Float = inside,
    ): Float {
        wanted?.let { (id, at) -> now[id]?.let { return it.top - at } }
        val anchor = anchorIn(rows, now) ?: return scrolled
        val moved = now.getValue(anchor).top - places.getValue(anchor).top
        return scrolled + moved + if (anchor == held) touched - inside else 0f
    }

    /** The row that has to stay where it is. */
    private fun anchorIn(
        rows: List<String>,
        now: Map<String, Place>,
    ): String? {
        val touched = held?.takeIf { it in now && isTouchSeen(it) }
        if (touched != null) return touched
        if (scrolled == 0f) return null
        val there = places.entries.asSequence().filter { (id, one) -> id in now && one.top + one.high > scrolled }
        val first = there.firstOrNull()?.key
        if (rows == order || order.filter { it in now } == rows.filter { it in places }) return first
        // One that goes to another place must not take the list along, so most of the ones that he sees stay where they are.
        val seen = there.takeWhile { it.value.top < scrolled + window }
        val together = seen.groupBy({ (id, one) -> now.getValue(id).top - one.top }) { it.key }
        return together.values.maxByOrNull { it.size }?.first() ?: first
    }

    /** Whether he still sees what he has touched in the row that he holds. */
    private fun isTouchSeen(id: String): Boolean {
        val top = places[id]?.top ?: return false
        return top + inside - scrolled in 0f..window.toFloat()
    }

    /** The rows that somebody sees, and the ones that are at most [further] away from that. */
    fun near(
        rows: List<String>,
        guess: Int,
        further: Int,
    ): IntRange {
        // In another order they get other places, and then it is scrolled to another one, too.
        val now = if (rows == order) places else placesOf(rows, guess)
        val from = if (rows == order) scrolled else scrolledFor(rows, now)
        var (first, last) = rows.size to -1
        for ((at, id) in rows.withIndex()) {
            val (top, high) = now.getValue(id)
            val isNear = top + high >= from - further && top <= from + window + further
            if (isNear) {
                first = minOf(first, at)
                last = at
            }
        }
        return first..last
    }
}
