package com.dizyx.nockerl.design.components

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.buildAnnotatedString
import com.dizyx.nockerl.design.components.NockerlDiffKind.ADDED
import com.dizyx.nockerl.design.components.NockerlDiffKind.REMOVED
import com.dizyx.nockerl.design.components.NockerlDiffKind.SAME

/*
 * What stands in a diff, before anybody knows how it looks. Two texts, or lines that somebody has compared already,
 * become rows with numbers. Rows far from a change fold up, and for two halves side by side, an old line finds the new
 * one that stands for it. The web does it in the same way, in `diffRows.ts`.
 */

/** A line with its numbers in the old text and in the new one. */
internal class DiffRow(
    val kind: NockerlDiffKind,
    val text: String,
    val before: Int?,
    val after: Int?,
    /** The changed lines that it stands beside. An unchanged one has none. */
    private val place: Place?,
) {
    /** Some lines that were replaced by others. */
    class Place {
        val before = mutableListOf<DiffRow>()
        val after = mutableListOf<DiffRow>()

        /** For each old line the new one that stands for it, or -1. It is only looked for when somebody asks. */
        private val mates by lazy { pairs(before.map { it.text }, after.map { it.text }) }

        /** Both lines, when the one with this [index] has another one that stands for it. */
        fun pairOf(
            index: Int,
            isOld: Boolean,
        ): Pair<DiffRow, DiffRow>? {
            val old = if (isOld) index else mates.indexOf(index)
            val new = mates.getOrElse(old) { -1 }
            return if (new < 0) null else before[old] to after[new]
        }

        /** The old lines at the left, and at the right the new ones that stand for them. */
        fun halves(): List<Pair<DiffRow?, DiffRow?>> {
            val all = mutableListOf<Pair<DiffRow?, DiffRow?>>()
            var (a, b) = 0 to 0

            // Lines without a mate stand side by side as well, from the top.
            fun until(
                endA: Int,
                endB: Int,
            ) {
                while (a < endA || b < endB) {
                    all += (if (a < endA) before[a++] else null) to (if (b < endB) after[b++] else null)
                }
            }
            for ((old, new) in mates.withIndex()) {
                if (new < 0) continue
                until(old, new)
                until(old + 1, new + 1)
            }
            until(before.size, after.size)
            return all
        }
    }

    /** The line as it is shown: with labels, and without tabs. The changed words are noted in it. */
    val shown: AnnotatedString by lazy {
        val line = AnnotatedString(text).asShown()
        if (changed.isEmpty()) return@lazy line
        buildAnnotatedString {
            append(line)
            for (words in changed) {
                addStringAnnotation(CHANGED, "", text.shownIndex(words.first), text.shownIndex(words.last + 1))
            }
        }
    }

    /** The same letters, without looking for what has changed. */
    val plain: String by lazy { if (text.hasOnlyNormalLetters()) text else AnnotatedString(text).asShown().text }

    /** Which parts of it have changed, when it stands for another line and only some of its words are different. */
    val changed: List<IntRange> by lazy {
        val isOld = kind == REMOVED
        val index = place?.run { if (isOld) before else after }?.indexOf(this) ?: return@lazy emptyList()
        val (old, new) = place.pairOf(index, isOld) ?: return@lazy emptyList()
        val words = changedWords(old.text, new.text) ?: return@lazy emptyList()
        if (isOld) words.first else words.second
    }

    companion object {
        /** The rows for two halves. An unchanged line stands in both. */
        fun halves(rows: List<DiffRow>): List<Pair<DiffRow?, DiffRow?>> {
            val all = mutableListOf<Pair<DiffRow?, DiffRow?>>()
            var index = 0
            while (index < rows.size) {
                val place = rows[index].place
                if (place == null) {
                    all += rows[index] to rows[index]
                    index++
                } else {
                    all += place.halves()
                    index += place.before.size + place.after.size
                }
            }
            return all
        }
    }
}

/** Marks changed words in a line. */
internal const val CHANGED = "changed"

/** From here on, nothing is compared any more. */
internal const val MOST_LINES = 5_000

/** The lines of a text. One line break at the end is no line. */
internal fun linesOf(text: String): List<String> {
    val lines = text.split('\n').map { it.removeSuffix("\r") }
    return if (lines.last().isEmpty()) lines.dropLast(1) else lines
}

/** Gives every line its numbers, and tells changed lines which others they stand beside. */
internal fun numbered(lines: List<NockerlDiffLine>): List<DiffRow> {
    var (old, now) = 0 to 0
    var place: DiffRow.Place? = null
    return lines.map { line ->
        if (line.kind != ADDED) old = line.before ?: (old + 1)
        if (line.kind != REMOVED) now = line.after ?: (now + 1)
        val here = if (line.kind == SAME) null else place ?: DiffRow.Place()
        place = here
        val numbers = old.takeIf { line.kind != ADDED } to now.takeIf { line.kind != REMOVED }
        DiffRow(line.kind, line.text, numbers.first, numbers.second, here).also {
            if (line.kind == REMOVED) here?.before?.add(it)
            if (line.kind == ADDED) here?.after?.add(it)
        }
    }
}

/** Compares two texts. Nothing, when they are too long for that. */
internal fun compared(
    before: String,
    after: String,
): List<DiffRow>? {
    val (a, b) = linesOf(before) to linesOf(after)
    if (maxOf(a.size, b.size) > MOST_LINES) return null
    val changes = compare(a, b)
    slide(a, changes.removed, changes.added)
    slide(b, changes.added, changes.removed)
    val lines = ArrayList<NockerlDiffLine>(maxOf(a.size, b.size))
    var (i, j) = 0 to 0
    while (i < a.size || j < b.size) {
        when {
            i < a.size && changes.removed[i] -> lines += NockerlDiffLine(REMOVED, a[i++])

            j < b.size && changes.added[j] -> lines += NockerlDiffLine(ADDED, b[j++])

            else -> {
                lines += NockerlDiffLine(SAME, a[i++])
                j++
            }
        }
    }
    return numbered(lines)
}

/** What stands below each other in a diff. */
internal sealed interface DiffSection {
    val rows: List<DiffRow> get() = emptyList()

    /** Where the lines are in the file, for the first ones of a place. */
    val where: DiffPlace? get() = null

    /** Lines that everybody sees. */
    class Rows(
        override val rows: List<DiffRow>,
    ) : DiffSection

    /** Unchanged lines far from a change. Somebody can open them. */
    class Fold(
        override val rows: List<DiffRow>,
        /** The number of the first one in the old text. It stays the same when something else opens. */
        val id: Int,
        override val where: DiffPlace?,
    ) : DiffSection

    /** Only says where the next lines are. */
    class Where(
        override val where: DiffPlace,
    ) : DiffSection
}

/** A place in a file. */
internal class DiffPlace(
    rows: List<DiffRow>,
) {
    /** As Git writes it: `@@ -1,9 +1,11 @@`. */
    val text: String

    /** For somebody who hears it. */
    val said: String

    init {
        val (old, now) = rows.mapNotNull { it.before } to rows.mapNotNull { it.after }
        text = "@@ -${old.firstOrNull() ?: 0},${old.size} +${now.firstOrNull() ?: 0},${now.size} @@"
        said = "From line ${now.firstOrNull() ?: old.firstOrNull() ?: 0}"
    }
}

/**
 * The [rows] in groups. When more than [context] unchanged lines are behind the ones that stay beside each change, they
 * fold up. With [hasWhere], each place in the file says where it is.
 */
internal fun sectionsOf(
    rows: List<DiffRow>,
    context: Int,
    hasWhere: Boolean,
): List<DiffSection> =
    placesOf(rows).flatMap { lines ->
        val where = if (hasWhere) DiffPlace(lines) else null
        val sections = lines.folded(context.coerceAtLeast(0), where)
        // It stands in the same row as what is folded up there.
        val needsRow = where != null && sections.first() !is DiffSection.Fold
        if (needsRow) listOf(DiffSection.Where(where)) + sections else sections
    }

private fun List<DiffRow>.folded(
    context: Int,
    where: DiffPlace?,
): List<DiffSection> {
    val sections = mutableListOf<DiffSection>()
    var from = 0
    var index = 0
    while (index < size) {
        var end = index
        while (end < size && this[end].kind == SAME) end++
        // Unchanged lines at the beginning and at the end have a change on one side only.
        val first = if (index == 0) 0 else minOf(end.toLong(), index.toLong() + context).toInt()
        val last = if (end == size) end else maxOf(index, end - context)
        val id = getOrNull(first)?.before
        if (id != null && last - first > context) {
            if (first > from) sections += DiffSection.Rows(subList(from, first))
            sections += DiffSection.Fold(subList(first, last), id, where.takeIf { first == 0 })
            from = last
        }
        index = end
        while (index < size && this[index].kind != SAME) index++
    }
    if (from < size) sections += DiffSection.Rows(subList(from, size))
    return sections
}

/** Rows that follow each other without a gap in their numbers. */
private fun placesOf(rows: List<DiffRow>): List<List<DiffRow>> {
    val places = mutableListOf<List<DiffRow>>()
    var from = 0
    // The number of the last line on each side, as far as it is known. A new line has no number in the old text.
    var old: Int? = null
    var now: Int? = null
    for ((index, row) in rows.withIndex()) {
        if (index > from && !(row.before.follows(old) && row.after.follows(now))) {
            places += rows.subList(from, index)
            from = index
            old = null
            now = null
        }
        old = row.before ?: old
        now = row.after ?: now
    }
    if (from < rows.size) places += rows.subList(from, rows.size)
    return places
}

private fun Int?.follows(last: Int?): Boolean = this == null || last == null || this == last + 1
