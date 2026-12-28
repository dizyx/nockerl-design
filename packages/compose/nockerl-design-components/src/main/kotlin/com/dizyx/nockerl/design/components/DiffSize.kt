package com.dizyx.nockerl.design.components

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlin.math.ceil

/** What an app and its user want to see of a diff. */
internal data class DiffOptions(
    val wantsHalves: Boolean,
    val context: Int,
    val hasNumbers: Boolean,
    val wrap: Boolean,
    /** So many rows are shown at first. */
    val most: Int,
    /** What somebody has unfolded, see [DiffSection.Fold.id]. */
    val opened: Set<Int>,
)

/** What stands in the box, when it has this width. */
internal class DiffLayout(
    val grid: DiffGrid,
    /** All blocks, and the first ones for a diff that is cut off. */
    val all: List<DiffBlock>,
    val first: List<DiffBlock>,
    val isCut: Boolean,
    /** So many lines there are. One can have several rows. */
    val count: Int,
)

/** The sizes in a diff, in pixels. */
internal class DiffSizes(
    density: Density,
    head: CodeHead,
    val letters: CodeLetters,
    /** The letters that say where in the file some lines are. */
    val small: CodeLetters,
    /** How high "Show all" is. */
    val showAll: Int,
) {
    val side: Int = with(density) { head.side.roundToPx() }

    /** Free above the first line, and below the last one. */
    val above: Int = with(density) { head.aboveCode.roundToPx() }
    val below: Int = with(density) { Space.space2.roundToPx() }

    /** Free above and below the words of a band, together. The small words of a place in the file have less. */
    val aroundBand: Int = with(density) { 2 * Space.space1.roundToPx() }
    val aroundPlace: Int = with(density) { 2 * Space.space05.roundToPx() }

    /** A line at the edge of a band. */
    val line: Int = with(density) { EDGE.roundToPx() }

    /** The sign of a fold, with the room to its words. */
    val sign: Int = with(density) { IN_BAND.roundToPx() + ceil(FOLD.toPx() * (12.sp.toDp() / 12.dp)).toInt() }

    /** From here on there is room for two halves. */
    val wide: Int = with(density) { 640.dp.roundToPx() }
}

/** How the lines of a diff break, and how high all of it is, for any width and before any of it exists. */
internal class DiffSize(
    val text: DiffText,
    private val options: DiffOptions,
    val sizes: DiffSizes,
    /** How many rows some words need in so much room, and how wide they are when there is no end to it. */
    private val measure: (words: String, room: Int) -> Pair<Int, Int>,
) : EarlySize {
    private val letters = sizes.letters
    private val sections = sectionsOf(text.rows, options.context, options.hasNumbers && text.isCompared)
    private var last: Pair<Int, DiffLayout>? = null

    override val widest: Int by lazy {
        val lines = frontOf(numbers(isSplit = false)) + ceil((text.longest + 1) * letters.width).toInt() + sizes.side
        val bands = sections.maxOfOrNull(::widthOf) ?: 0
        val note = if (text.note == null) 0 else measure(text.note, Constraints.Infinity).second
        maxOf(lines, 2 * sizes.side + maxOf(bands, note), if (options.wantsHalves) sizes.wide else 0)
    }

    override fun height(
        width: Int,
        isOpen: Boolean,
    ): Int {
        val layout = layout(if (width == Constraints.Infinity) widest else width)
        return heightOf(if (isOpen) layout.all else layout.first) + if (layout.isCut) sizes.showAll else 0
    }

    /** With the free room above and below. */
    fun heightOf(blocks: List<DiffBlock>): Int = above(blocks) + blocks.sumOf { it.height } + below(blocks)

    /** A band touches the edge, and a fold brings its own free room. */
    fun above(blocks: List<DiffBlock>): Int = if (blocks.firstOrNull().hasNoLines()) 0 else sizes.above

    fun below(blocks: List<DiffBlock>): Int = if (blocks.lastOrNull().hasNoLines()) 0 else sizes.below

    private fun DiffBlock?.hasNoLines(): Boolean = this != null && this !is DiffBlock.Lines

    fun layout(width: Int): DiffLayout {
        last?.let { (known, layout) -> if (known == width) return layout }
        val grid = gridFor(width)
        val blocks = blocks(grid, inBand = width - 2 * sizes.side)
        val isCut = blocks.sumOf { it.rows } > options.most
        val all = blocks.withEdges()
        val first = if (isCut) blocks.firstRows(options.most).withEdges() else all
        // An old line and the new one beside it are one.
        val shown = sections.filter { it.isShown }.map { it.rows }
        val count = shown.sumOf { if (grid.isSplit) DiffRow.halves(it).size else it.size }
        return DiffLayout(grid, all, first, isCut, count).also { last = width to it }
    }

    private fun gridFor(width: Int): DiffGrid {
        val isSplit = options.wantsHalves && width >= sizes.wide
        val numbers = numbers(isSplit)
        val column = if (isSplit) width / 2 else width
        val front = frontOf(numbers)
        // One letter of space is behind the sign.
        val room = ((column - front - sizes.side) / letters.width - 1).toInt()
        return DiffGrid(isSplit, numbers, text.digits, column, front, room.takeIf { isSplit || options.wrap })
    }

    /** The old number and the new one. Each half has its own, and when nothing was compared, nobody knows the old one. */
    private fun numbers(isSplit: Boolean): Int =
        when {
            !options.hasNumbers -> 0
            isSplit || !text.isCompared -> 1
            else -> 2
        }

    private fun frontOf(numbers: Int): Int =
        sizes.side + ceil(DiffGrid.lettersInFront(numbers, text.digits) * letters.width).toInt()

    private fun blocks(
        grid: DiffGrid,
        inBand: Int,
    ): List<DiffBlock> {
        fun band(
            words: String,
            sign: Int = 0,
        ) = DiffBlock.Band(words, null, sizes.aroundBand + measure(words, inBand - sign).first * letters.height)

        fun band(place: DiffPlace): DiffBlock.Band {
            val inRow = maxOf(1, (inBand / sizes.small.width).toInt())
            val rows = breaks(place.text, inRow).size
            return DiffBlock.Band(null, place, sizes.aroundPlace + rows * sizes.small.height)
        }
        val blocks = mutableListOf<DiffBlock>()
        if (grid.isSplit) blocks += DiffBlock.Heads(sizes.aroundBand + letters.height + sizes.line)
        if (text.note != null) blocks += band(text.note)
        for ((index, section) in sections.withIndex()) {
            when (section) {
                is DiffSection.Rows -> blocks += linesOf(section.rows, grid)

                // Side by side, "Before" and "After" stand at the top already.
                is DiffSection.Where -> if (index > 0 || !grid.isSplit) blocks += band(section.place)

                is DiffSection.Fold -> {
                    val inside = if (section.isShown) linesOf(section.rows, grid) else emptyList()
                    val closed = band(section.title, sizes.sign)
                    blocks += DiffBlock.Fold(section.id, closed, section.isShown, inside)
                }
            }
        }
        return blocks
    }

    private fun linesOf(
        rows: List<DiffRow>,
        grid: DiffGrid,
    ): List<DiffBlock> {
        val lines = if (grid.isSplit) DiffRow.halves(rows).map { it.toList() } else rows.map { listOf(it) }
        val columns = List(if (grid.isSplit) 2 else 1) { ColumnBuilder(grid.room) }
        for (line in lines) {
            val needed = columns.zip(line).maxOf { (column, half) -> column.add(half) }
            for (column in columns) column.fill(needed)
        }
        val all = DiffBlock.Lines(columns.map { it.build() }, letters.height)
        return (0..<all.rows step PART).map { all.part(it, it + PART) }
    }

    /**
     * Lines have free room at the edges of the box. A band has none, and it has no line there, because the box has one.
     * Two bands share theirs, and so do a band and what stands above two halves.
     */
    private fun List<DiffBlock>.withEdges(): List<DiffBlock> =
        mapIndexed { index, block ->
            val (isFirst, isLast) = (index == 0) to (index == lastIndex)
            val above = if (isFirst || get(index - 1).endsWithLine) 0 else sizes.line
            val below = if (isLast) 0 else sizes.line
            when (block) {
                is DiffBlock.Band -> block.with(above, below)

                is DiffBlock.Fold ->
                    block.with(
                        band = block.band.with(above, below),
                        above = if (isFirst) sizes.above else 0,
                        below = if (isLast) sizes.below else 0,
                    )

                is DiffBlock.Lines, is DiffBlock.Heads -> block
            }
        }

    private val DiffBlock.endsWithLine: Boolean
        get() =
            when (this) {
                is DiffBlock.Band, is DiffBlock.Heads -> true
                is DiffBlock.Fold -> !isOpen
                is DiffBlock.Lines -> false
            }

    private val DiffSection.isShown: Boolean
        get() =
            when (this) {
                is DiffSection.Rows -> true
                is DiffSection.Fold -> id in options.opened
                is DiffSection.Where -> false
            }

    private val DiffSection.Fold.title: String get() = "Expand ${countOf(rows.size, "unchanged line")}"

    private fun widthOf(section: DiffSection): Int =
        when (section) {
            is DiffSection.Rows -> 0
            is DiffSection.Fold -> sizes.sign + measure(section.title, Constraints.Infinity).second
            is DiffSection.Where -> ceil(section.place.text.length * sizes.small.width).toInt()
        }
}

/** So many rows exist or don't exist together, as in the code box. */
private const val PART = 20

/** The sign of a fold. */
internal val FOLD: Dp = 14.dp

/** Between that and its words. */
internal val IN_BAND: Dp = 6.dp

@Composable
internal fun rememberDiffSize(
    head: CodeHead,
    text: DiffText,
    options: DiffOptions,
): DiffSize {
    val type = MaterialTheme.typography.bodySmall
    val line = if (head.isSlim) 16.sp else 20.sp
    val letters = rememberCodeLetters(remember(type, line) { type.copy(lineHeight = line).nockerlMono() })
    val small = rememberCodeLetters(remember(type) { type.copy(fontSize = 10.sp, lineHeight = 20.sp).nockerlMono() })
    val words = bandStyle(head)
    val showAll = showAllStyle()
    val measurer = rememberTextMeasurer(cacheSize = 16)
    val density = LocalDensity.current
    val sizes =
        remember(density, head.size, letters, small, showAll) {
            val around = with(density) { EDGE.roundToPx() + 2 * head.besideShowAll.roundToPx() }
            DiffSizes(density, head, letters, small, showAll = around + measurer.measure("S", showAll).size.height)
        }
    return remember(text, options, sizes, words) {
        val known = HashMap<Pair<String, Int>, Pair<Int, Int>>()
        DiffSize(text, options, sizes) { said, room ->
            // All digits are nearly as wide as each other, and a long file can have hundreds of folds.
            val sample = said.replace(DIGIT, "0")
            known.getOrPut(sample to room) {
                val wide = measurer.measure(sample, words, softWrap = false).size.width
                if (wide <= room) return@getOrPut 1 to wide
                val broken = measurer.measure(sample, words, constraints = Constraints(maxWidth = maxOf(room, 1)))
                broken.lineCount to wide
            }
        }
    }
}

/** The words of a band are as high as a line of the code. */
@Composable
internal fun bandStyle(head: CodeHead): TextStyle {
    val small = MaterialTheme.typography.bodySmall
    return small.copy(lineHeight = if (head.isSlim) 16.sp else 20.sp).withFullLines()
}

private val DIGIT = Regex("""\d""")
