package com.dizyx.nockerl.design.components

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/*
 * What has changed between two texts, line by line, and between two lines, word by word.
 *
 * It finds the fewest changes, in the way of Myers that Git uses as well: from both ends at once, until they meet. So
 * it needs no table of every line with every other line. Its memory grows with the length of the texts, and its time
 * with the number of changes. The web does it in the same way, in `compare.ts`.
 */

/** For each line of the old text whether it is gone, and for each one of the new text whether it is new. */
internal class Changes(
    val removed: BooleanArray,
    val added: BooleanArray,
)

/** Compares two lists of texts. */
internal fun compare(
    a: List<String>,
    b: List<String>,
): Changes {
    // The same number is the same text.
    val numbers = HashMap<String, Int>()
    val (first, second) =
        listOf(a, b).map { list -> IntArray(list.size) { numbers.getOrPut(list[it]) { numbers.size } } }

    // What is only in one of the two has changed for sure. Without these, two texts that have little in common are as
    // quick as two that are nearly the same.
    fun inBoth(
        list: IntArray,
        other: IntArray,
    ): IntArray {
        val there = BooleanArray(numbers.size)
        for (number in other) there[number] = true
        return list.indices.filter { there[list[it]] }.toIntArray()
    }
    val (ofFirst, ofSecond) = inBoth(first, second) to inBoth(second, first)
    val few = Meeting(IntArray(ofFirst.size) { first[ofFirst[it]] }, IntArray(ofSecond.size) { second[ofSecond[it]] })
    few.compare()
    val changes = Changes(BooleanArray(a.size) { true }, BooleanArray(b.size) { true })
    for ((at, index) in ofFirst.withIndex()) changes.removed[index] = few.removed[at]
    for ((at, index) in ofSecond.withIndex()) changes.added[index] = few.added[at]
    return changes
}

/** Compares two lists of numbers, from both ends to where the two ways meet. */
private class Meeting(
    private val a: IntArray,
    private val b: IntArray,
) {
    val removed = BooleanArray(a.size)
    val added = BooleanArray(b.size)

    /** How far each diagonal has come, from the front and from the back. */
    private val front = IntArray(2 * steps(a.size + b.size) + 3)
    private val back = IntArray(front.size)

    fun compare() = between(0, a.size, 0, b.size)

    private fun between(
        aFrom: Int,
        aUntil: Int,
        bFrom: Int,
        bUntil: Int,
    ) {
        // What is the same at both ends needs no search.
        val least = min(aUntil - aFrom, bUntil - bFrom)
        var before = 0
        while (before < least && a[aFrom + before] == b[bFrom + before]) before++
        var after = 0
        while (after < least - before && a[aUntil - 1 - after] == b[bUntil - 1 - after]) after++
        val (a0, a1) = aFrom + before to aUntil - after
        val (b0, b1) = bFrom + before to bUntil - after
        val middle = if (a0 < a1 && b0 < b1) meet(a0, a1, b0, b1) else null
        if (middle == null) {
            removed.fill(true, a0, a1)
            added.fill(true, b0, b1)
            return
        }
        val (x, y) = middle
        between(a0, a0 + x, b0, b0 + y)
        between(a0 + x, a1, b0 + y, b1)
    }

    /** Where the ways from both ends meet, as far as from the start. */
    private fun meet(
        a0: Int,
        a1: Int,
        b0: Int,
        b1: Int,
    ): Pair<Int, Int>? {
        val (n, m) = a1 - a0 to b1 - b0
        val delta = n - m
        val isOdd = delta % 2 != 0
        val most = steps(n + m)
        val zero = most + 1
        front[zero + 1] = 0
        back[zero + 1] = 0
        for (d in 0..most) {
            // A diagonal further out would lie beside the two texts.
            val (low, high) = -d + 2 * max(0, d - m) to d - 2 * max(0, d - n)
            for (k in low..high step 2) {
                var x = front.next(zero, d, k)
                while (x < n && x - k < m && a[a0 + x] == b[b0 + x - k]) x++
                front[zero + k] = x
                if (isOdd && abs(delta - k) < d && x + back[zero + delta - k] >= n) return x to x - k
            }
            for (k in low..high step 2) {
                var x = back.next(zero, d, k)
                while (x < n && x - k < m && a[a1 - 1 - x] == b[b1 - 1 - x + k]) x++
                back[zero + k] = x
                if (!isOdd && abs(delta - k) <= d && x + front[zero + delta - k] >= n) return n - x to m - x + k
            }
        }
        return null
    }

    private fun IntArray.next(
        zero: Int,
        d: Int,
        k: Int,
    ): Int {
        val (left, right) = zero + k - 1 to zero + k + 1
        return if (k == -d || k != d && this[left] < this[right]) this[right] else this[left] + 1
    }
}

/**
 * So many steps from each end, and then it gives up on this place: everything in it is new. That takes more than 2,000
 * lines that only moved.
 */
private fun steps(lines: Int): Int = min(1_000, (lines + 1) / 2)

/**
 * Often a block can stand in several places. Between two functions a new one may begin with its first line and end with
 * the empty line behind it, or begin with the empty line. This moves it to where somebody would see it: to begin with a
 * line that is set in the least, and then as far down as possible.
 *
 * @param changed what has changed in these [lines].
 * @param others what has changed in the other text.
 */
internal fun slide(
    lines: List<String>,
    changed: BooleanArray,
    others: BooleanArray,
) {
    var other = 0
    var start = 0
    while (start < lines.size) {
        if (!changed[start]) {
            while (others.has(other)) other++
            other++
            start++
            continue
        }
        var end = start
        while (changed.has(end)) end++
        // Beside another change, it stands where that one is.
        if (!others.has(other) && !others.has(other - 1)) {
            val by = lines.bestPlace(start, end, changed, others, other)
            if (by != 0) {
                changed.fill(false, start, end)
                changed.fill(true, start + by, end + by)
            }
            other += max(by, 0)
            end += max(by, 0)
        }
        start = end
    }
}

/** How far down the changed lines go, or up when it is less than 0. */
private fun List<String>.bestPlace(
    start: Int,
    end: Int,
    changed: BooleanArray,
    others: BooleanArray,
    other: Int,
): Int {
    fun isFree(
        line: Int,
        inOther: Int,
    ): Boolean = line in indices && !changed[line] && !others.has(inOther)
    var up = 0
    while (isFree(start - up - 1, other - up - 1) && this[start - up - 1] == this[end - up - 1]) up++
    var down = 0
    while (isFree(end + down, other + down) && this[start + down] == this[end + down]) down++
    var best = down
    for (by in down - 1 downTo -up) if (this[start + by].setIn() < this[start + best].setIn()) best = by
    return best
}

private fun BooleanArray.has(index: Int): Boolean = index in indices && this[index]

/** How far a line is set in. An empty one never begins a block, if there is another way. */
private fun String.setIn(): Int = indexOfFirst { !it.isWhitespace() }.let { if (it == -1) Int.MAX_VALUE else it }

/**
 * Words and numbers, spaces, and every other sign by itself. What belongs to a sign stays with it: an accent, a color
 * of skin, the rest of a flag, and all that makes one emoji out of several.
 */
internal fun piecesOf(line: String): List<String> {
    val pieces = mutableListOf<String>()
    var start = 0
    while (start < line.length) {
        val end =
            when {
                line[start].isWhitespace() -> line.endOf(start) { it.toChar().isWhitespace() }
                line.codePointAt(start).isInWord() -> line.endOf(start) { it.isInWord() || it.isMark() }
                else -> line.endOfSign(start)
            }
        pieces += line.substring(start, end)
        start = end
    }
    return pieces
}

private inline fun String.endOf(
    start: Int,
    belongsToIt: (Int) -> Boolean,
): Int {
    var end = start
    while (end < length && belongsToIt(codePointAt(end))) end += Character.charCount(codePointAt(end))
    return end
}

private fun Int.isInWord(): Boolean =
    this == '_'.code ||
        when (Character.getType(this).toByte()) {
            Character.DECIMAL_DIGIT_NUMBER, Character.LETTER_NUMBER, Character.OTHER_NUMBER -> true
            else -> Character.isLetter(this)
        }

private fun Int.isMark(): Boolean =
    when (Character.getType(this).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK -> true
        else -> false
    }

/**
 * How much of two lines is the same, from 0 to 1. The spaces do not count. It looks at both together and at the shorter
 * one, so a line that was only continued is still the same, and a single brace in a long line is not.
 */
private fun share(
    same: Int,
    a: String,
    b: String,
): Double {
    val (x, y) = listOf(a, b).map { line -> max(1, line.count { !it.isWhitespace() }).toDouble() }
    return same * sqrt(2 / ((x + y) * min(x, y)))
}

/** A line that has less than this in common with another is not the same line any more. */
private const val ALIKE = 0.5

/** Longer lines were not written by hand. */
private const val LONG_LINE = 2_000

/** Which parts of an old line and of the new one have changed. Nothing, when the two have too little in common. */
internal fun changedWords(
    before: String,
    after: String,
): Pair<List<IntRange>, List<IntRange>>? {
    if (max(before.length, after.length) > LONG_LINE) return null
    val (a, b) = piecesOf(before) to piecesOf(after)
    val changes = compare(a, b)
    val same = a.indices.sumOf { if (changes.removed[it] || a[it].isBlank()) 0 else a[it].length }
    return if (share(same, before, after) < ALIKE) null else changes.removed.places(a) to changes.added.places(b)
}

/** Where the changed [pieces] are in their line. A space between two changed words belongs to them. */
private fun BooleanArray.places(pieces: List<String>): List<IntRange> {
    val places = mutableListOf<IntRange>()
    var from = 0
    for ((index, piece) in pieces.withIndex()) {
        val until = from + piece.length
        if (this[index] || piece.isBlank() && has(index - 1) && has(index + 1)) {
            val last = places.lastOrNull()
            if (last?.last == from - 1) places[places.lastIndex] = last.first..<until else places += from..<until
        }
        from = until
    }
    return places
}

/** Up to so many comparisons of one line with another in one place. */
private const val PAIRS = 400

/**
 * Which new line stands for which old one, where some lines were replaced by others: for each old line the place of the
 * new one, or -1. The order stays, and only lines that are alike belong together.
 */
internal fun pairs(
    before: List<String>,
    after: List<String>,
): IntArray {
    val (n, m) = before.size to after.size
    if (n.toLong() * m > PAIRS) return IntArray(n) { if (n == m) it else -1 }
    val words = { line: String -> piecesOf(line).filter { it.isNotBlank() }.sorted() }
    val (a, b) = before.map(words) to after.map(words)
    // The best sum from each place to the end, and then the way along it.
    val best = Array(n + 1) { DoubleArray(m + 1) }
    val together = Array(n) { DoubleArray(m) }
    for (i in n - 1 downTo 0) {
        for (j in m - 1 downTo 0) {
            val alike = share(inCommon(a[i], b[j]), before[i], after[j])
            together[i][j] = if (alike >= ALIKE) alike + best[i + 1][j + 1] else -1.0
            best[i][j] = maxOf(best[i + 1][j], best[i][j + 1], together[i][j])
        }
    }
    val found = IntArray(n) { -1 }
    var (i, j) = 0 to 0
    while (i < n && j < m) {
        when (best[i][j]) {
            together[i][j] -> found[i++] = j++
            best[i + 1][j] -> i++
            else -> j++
        }
    }
    return found
}

/** How many letters the words have that are in both lists. Both are sorted. */
private fun inCommon(
    a: List<String>,
    b: List<String>,
): Int {
    var same = 0
    var (i, j) = 0 to 0
    while (i < a.size && j < b.size) {
        val order = a[i].compareTo(b[j])
        if (order == 0) same += a[i].length
        if (order <= 0) i++
        if (order >= 0) j++
    }
    return same
}
