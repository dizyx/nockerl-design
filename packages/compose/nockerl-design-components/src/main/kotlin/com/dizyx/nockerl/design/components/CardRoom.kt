package com.dizyx.nockerl.design.components

/**
 * How many rows of a list have room in a card, and whether they begin at its top. Only numbers, in dp.
 *
 * @property shown so many rows have room, from the first one on. Is there one more, a line behind them says how many.
 * @property isFew they begin at the top, and do not share the height.
 */
internal data class CardRoom(
    val shown: Int,
    val isFew: Boolean,
) {
    companion object {
        /** At least so far are two rows from each other. */
        const val LEAST = 4f

        /** So far are they from each other in a tall card with only a few. */
        const val APART = 22f

        /** From so many rows on, they share all of its height. */
        private const val ENOUGH = 5

        /** A card is tall when the room for its list is so much higher than it is wide. */
        private const val TALL = 1.2f

        /** Nobody sees half a dp. */
        private const val ROUNDED = 0.5f

        /**
         * @param rows how high each row is, with the least room around it.
         * @param line the same for the line that says how many more there are.
         * @param high how high the place for all of them is, and [wide] how wide.
         * @param hasMore that line is always there, because the app does not have all of them.
         */
        fun of(
            rows: List<Float>,
            line: Float,
            high: Float,
            wide: Float,
            hasMore: Boolean = false,
        ): CardRoom {
            var used = rows.sum() + if (hasMore) line else 0f
            var shown = rows.size
            if (used > high + ROUNDED) {
                if (!hasMore) used += line
                // One is there in any case, or nobody would know what the others are.
                while (shown > 1 && used > high + ROUNDED) used -= rows[--shown]
            }
            // So many stand below each other, and so much room is between them, when they share the height.
            val all = shown + if (hasMore) 1 else 0
            val between = (high - used) / (all + 1)
            val isAlone = shown == rows.size && all < ENOUGH
            return CardRoom(shown, isFew = isAlone && high > wide * TALL && between > APART - LEAST)
        }
    }
}

/**
 * Where rows begin that share the height of a card, one below the other, and where the last one ends. Each has all of the
 * room up to the next one. Everything here is in one unit, such as pixels.
 */
internal object RowPlaces {
    /**
     * The room between two of them is the same as above the first and below the last one.
     *
     * @param highs how high each of them is by itself, with the least room around it.
     * @param room how high the place for all of them is.
     */
    fun sharing(
        highs: List<Float>,
        room: Float,
    ): List<Float> {
        val between = maxOf(0f, room - highs.sum()) / (highs.size + 1)
        return edges(from = between / 2, highs.map { it + between })
    }

    /** The first one begins at the top, the last one ends at the lower edge, and between two of them it is always the same. */
    fun apart(
        highs: List<Float>,
        room: Float,
    ): List<Float> {
        val between = if (highs.size < 2) 0f else maxOf(0f, room - highs.sum()) / (highs.size - 1)
        return edges(from = 0f, highs.map { it + between })
    }

    /** Only a few begin at the top, all of them with [between] above and below them, and [above] over the first one. */
    fun fromTheTop(
        highs: List<Float>,
        above: Float,
        between: Float,
    ): List<Float> = edges(above, highs.map { it + between })

    /**
     * They grow, all of them by the same, and each one until it is as high as it may be. They begin at the top.
     *
     * @param most how high each of them may be.
     */
    fun growing(
        highs: List<Float>,
        room: Float,
        most: List<Float>,
    ): List<Float> {
        val now = highs.toMutableList()
        var free = room - highs.sum()
        while (free > NOTHING) {
            val some = now.indices.filter { now[it] < most[it] }
            if (some.isEmpty()) break
            val part = minOf(free / some.size, some.minOf { most[it] - now[it] })
            for (i in some) now[i] += part
            free -= part * some.size
        }
        return edges(0f, now)
    }

    /** All of them are equally high, and none is lower than it has to be. */
    fun equal(
        highs: List<Float>,
        room: Float,
    ): List<Float> {
        var free = room
        var some = highs.indices.toList()
        while (some.isNotEmpty()) {
            val tooHigh = some.filter { highs[it] > free / some.size }
            if (tooHigh.isEmpty()) break
            free -= tooHigh.sumOf { highs[it].toDouble() }.toFloat()
            some = some - tooHigh.toSet()
        }
        return edges(0f, highs.mapIndexed { i, high -> if (i in some) free / some.size else high })
    }

    private fun edges(
        from: Float,
        highs: List<Float>,
    ): List<Float> = highs.runningFold(from) { at, high -> at + high }

    /** Less than this is not worth to be given to anybody. */
    private const val NOTHING = 0.01f
}
