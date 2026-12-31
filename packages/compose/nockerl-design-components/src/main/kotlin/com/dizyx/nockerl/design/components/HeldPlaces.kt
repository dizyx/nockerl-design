package com.dizyx.nockerl.design.components

/**
 * Where the rows of a list stand, and how far it is scrolled. When a row gets higher or lower, comes or goes, this works out
 * how far it has to be scrolled now, so that what somebody looks at stays where it is on the screen: the row that he has
 * touched last, and otherwise the first one that he sees. At the very beginning, the list stays at its beginning.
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

    /** The row that somebody has touched last. It stays below his finger until he scrolls. */
    var held: String? = null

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

    /** Somebody scrolls so much further. This says how much of that it could do. */
    fun scrollBy(more: Float): Float {
        val before = scrolled
        scrolled = (scrolled + more).coerceIn(0f, most.toFloat())
        if (scrolled != before) held = null
        return scrolled - before
    }

    /**
     * The rows have other heights now, or others are there.
     *
     * @param rows their ids, in their order.
     * @param heights the ones of the rows that exist. For the others, the last one counts that is known, or [guess].
     * @param above so much stands above the first row, and [below] the last one.
     * @param room so much of it can be seen at most.
     * @return whether anything is somewhere else now.
     */
    fun change(
        rows: List<String>,
        heights: Map<String, Int>,
        guess: Int,
        above: Int,
        below: Int,
        room: Int,
    ): Boolean {
        val were = Triple(places, whole, window)
        val anchor = anchorIn(rows)
        val before = anchor?.let { places.getValue(it).top }
        known += heights
        known.keys.retainAll(rows.toSet())
        var top = above
        places =
            rows.associateWith { id ->
                val high = known[id] ?: guess
                Place(top, high).also { top += high }
            }
        whole = top + below
        window = minOf(whole, room)
        val moved = if (anchor == null || before == null) 0 else places.getValue(anchor).top - before
        scrolled = (scrolled + moved).coerceIn(0f, most.toFloat())
        return were != Triple(places, whole, window)
    }

    /** The row that has to stay where it is. */
    private fun anchorIn(rows: List<String>): String? {
        val isThere = rows.toHashSet()
        val touched = held?.takeIf { it in isThere && it in places }
        if (touched != null) return touched
        if (scrolled == 0f) return null
        return places.entries.firstOrNull { (id, one) -> id in isThere && one.top + one.high > scrolled }?.key
    }

    /** The rows that somebody sees, and the ones that are at most [further] away from that. */
    fun near(
        rows: List<String>,
        guess: Int,
        further: Int,
    ): IntRange {
        var top = 0
        var (first, last) = rows.size to -1
        for ((at, id) in rows.withIndex()) {
            val high = places[id]?.also { top = it.top }?.high ?: guess
            val isNear = top + high >= scrolled - further && top <= scrolled + window + further
            if (isNear) {
                first = minOf(first, at)
                last = at
            }
            top += high
        }
        return first..last
    }
}
