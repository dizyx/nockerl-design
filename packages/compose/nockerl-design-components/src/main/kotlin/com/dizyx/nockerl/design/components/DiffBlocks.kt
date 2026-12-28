package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.AnnotatedString
import java.util.Locale

/** The lines of a diff, and what there is to say about all of them. */
@Immutable
internal class DiffText(
    val rows: List<DiffRow>,
    /** Stands above the lines, when somebody would wonder about them otherwise. */
    val note: String? = null,
    /** Whether the lines were compared. If not, nobody knows what is new. */
    val isCompared: Boolean = true,
    /** What is copied. */
    val copy: () -> String,
) {
    val added: Int = rows.count { it.kind == NockerlDiffKind.ADDED }
    val removed: Int = rows.count { it.kind == NockerlDiffKind.REMOVED }

    /** So many digits have room in front of a line. */
    val digits: Int = "${rows.maxOfOrNull { maxOf(it.before ?: 0, it.after ?: 0, 10) } ?: 10}".length

    /** The most letters in a line. */
    val longest: Int by lazy {
        rows.maxOfOrNull {
            if (it.plain.hasOnlyNormalLetters()) it.plain.length else it.plain.width(0, it.plain.length)
        } ?: 0
    }

    companion object {
        fun of(
            before: String,
            after: String,
        ): DiffText {
            val rows = compared(before, after)
            if (rows == null) {
                val lines = linesOf(after).mapIndexed { index, line -> notCompared(line, index + 1) }
                return DiffText(lines, TOO_LONG, isCompared = false) { after }
            }
            val hasChanged = rows.any { it.kind != NockerlDiffKind.SAME }
            return DiffText(rows, if (hasChanged || before == after) null else ONLY_BREAKS) { after }
        }

        fun of(lines: List<NockerlDiffLine>): DiffText =
            DiffText(numbered(lines)) {
                lines.filter { it.kind != NockerlDiffKind.REMOVED }.joinToString("\n") { it.text }
            }

        private fun notCompared(
            line: String,
            number: Int,
        ) = DiffRow(NockerlDiffKind.SAME, line, before = null, after = number, place = null)

        private val TOO_LONG =
            "More than %,d lines are not compared. This is the new text.".format(Locale.US, MOST_LINES)
        private const val ONLY_BREAKS = "Only the line breaks are different."
    }
}

/** What stands below each other in the box. */
internal sealed interface DiffBlock {
    /** In pixels. */
    val height: Int

    /** So many rows with lines are in it. */
    val rows: Int get() = 0

    /** "Before" and "After", above the two halves. */
    class Heads(
        override val height: Int,
    ) : DiffBlock

    /** A row without code, over the whole width, with a thin line above and below it. */
    class Band(
        /** What it says, or the place in the file where the next lines are. */
        val words: String?,
        val where: DiffPlace?,
        private val inside: Int,
        /** How thick its lines are. At the edge of the box, or below another band, there is a line already. */
        val above: Int = 0,
        val below: Int = 0,
    ) : DiffBlock {
        override val height: Int = above + inside + below

        fun with(
            above: Int,
            below: Int,
        ) = Band(words, where, inside, above, below)
    }

    /** A band that opens what is folded up there. */
    class Fold(
        val id: Int,
        val band: Band,
        val isOpen: Boolean,
        val inside: List<DiffBlock>,
        /** Free above and below the lines, at the edges of the box. A band has nothing free there. */
        val above: Int = 0,
        val below: Int = 0,
    ) : DiffBlock {
        override val height: Int = if (isOpen) above + inside.sumOf { it.height } + below else band.height
        override val rows: Int = if (isOpen) inside.sumOf { it.rows } else 0

        fun with(
            band: Band = this.band,
            inside: List<DiffBlock> = this.inside,
            above: Int = this.above,
            below: Int = this.below,
        ) = Fold(id, band, isOpen, inside, above, below)
    }

    /** Some lines, in one column or in two. */
    class Lines(
        val columns: List<DiffColumn>,
        private val rowHeight: Int,
    ) : DiffBlock {
        override val rows: Int = columns.first().size
        override val height: Int = rows * rowHeight

        fun part(
            from: Int,
            until: Int,
        ) = Lines(columns.map { it.part(from, minOf(until, rows)) }, rowHeight)
    }
}

/** The first [most] rows. A band below the last one would say something about lines that nobody sees. */
internal fun List<DiffBlock>.firstRows(most: Int): List<DiffBlock> {
    var free = most
    val first = mutableListOf<DiffBlock>()
    for (block in this) {
        if (free <= 0) break
        first +=
            when (block) {
                is DiffBlock.Lines -> block.part(0, free)
                is DiffBlock.Fold -> if (block.isOpen) block.with(inside = block.inside.firstRows(free)) else block
                is DiffBlock.Band, is DiffBlock.Heads -> block
            }
        free -= block.rows
    }
    return first
}

/** Some rows of a column. A long line can have several of them. */
internal class DiffColumn(
    /** The line of each row. `null` is a row where the other column has a line, and this one has none. */
    val lines: List<DiffRow?>,
    /** The place in its line where a row begins. Without one, the line is over, but not the one beside it. */
    private val starts: List<Int?>,
    /** The place where it ends. */
    private val ends: List<Int>,
) {
    val size: Int get() = lines.size

    fun isStart(row: Int): Boolean = starts[row] == 0

    fun part(
        from: Int,
        until: Int,
    ) = DiffColumn(lines.subList(from, until), starts.subList(from, until), ends.subList(from, until))

    fun text(row: Int): AnnotatedString {
        val (line, start) = lines[row] to starts[row]
        return if (line == null || start == null) AnnotatedString("") else line.shown.subSequence(start, ends[row])
    }
}

/** Collects the rows of a column. When a row has [room] for so many letters, long lines break. */
internal class ColumnBuilder(
    private val room: Int?,
) {
    private val lines = ArrayList<DiffRow?>()
    private val starts = ArrayList<Int?>()
    private val ends = ArrayList<Int>()
    private var used = 0

    /** @return how many rows this [line] needs. */
    fun add(line: DiffRow?): Int {
        val places = line?.plain?.rowStarts(room) ?: listOf(null)
        for ((index, start) in places.withIndex()) {
            lines += line
            starts += start
            ends += places.getOrNull(index + 1) ?: line?.plain?.length ?: 0
        }
        used = places.size
        return used
    }

    /** The one beside it needs so many [rows], and both should end together. */
    fun fill(rows: Int) {
        repeat(rows - used) {
            lines += lines.last()
            starts += null
            ends += 0
        }
    }

    fun build(): DiffColumn = DiffColumn(lines, starts, ends)
}

/** How the lines stand in a box of this width. */
internal class DiffGrid(
    val isSplit: Boolean,
    /** So many numbers stand in front of a line. */
    val numbers: Int,
    val digits: Int,
    /** How wide a column is, in pixels. */
    val column: Int,
    /** How much of that is in front of the code: the numbers and the sign, with the free room at the edge. */
    val front: Int,
    /** So many letters have room in a row. Without a limit, long lines scroll sideways. */
    val room: Int?,
) {
    /** The numbers of a line and its sign, as wide as in every other row. */
    fun front(
        line: DiffRow,
        column: Int,
    ): String {
        val shown =
            when {
                numbers == 0 -> return line.kind.sign
                numbers == 2 -> listOf(line.before, line.after)
                column == 0 && isSplit -> listOf(line.before)
                else -> listOf(line.after)
            }
        return shown.joinToString(BETWEEN) { "${it ?: ""}".padStart(digits) } + " " + line.kind.sign
    }

    companion object {
        /** Between the old number and the new one, with a thin line in the middle. */
        private const val BETWEEN = "  "

        /** How many letters stand in front of each line. */
        fun lettersInFront(
            numbers: Int,
            digits: Int,
        ): Int = if (numbers == 0) 1 else numbers * digits + (numbers - 1) * BETWEEN.length + 2
    }
}

/** "1 new line", "1,204 new lines". */
internal fun countOf(
    number: Int,
    word: String,
): String = "%,d %s%s".format(Locale.US, number, word, if (number == 1) "" else "s")
