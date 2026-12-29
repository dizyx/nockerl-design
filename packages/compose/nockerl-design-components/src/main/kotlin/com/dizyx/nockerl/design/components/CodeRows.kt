package com.dizyx.nockerl.design.components

import android.icu.lang.UCharacter
import android.icu.lang.UProperty
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString

/**
 * Code as lines. Most of a long file is never on the screen, so the colors of a line are only worked
 * out when it comes near.
 */
internal class CodeLines(
    private val lines: List<String>,
    /** Finds the colors while somebody reads. Whoever shows a line looks again when it has them. */
    val inColor: CodeInColor? = null,
    private val colored: (IntRange) -> List<AnnotatedString>,
) {
    val size: Int get() = lines.size

    operator fun get(line: Int): String = lines[line]

    fun colored(range: IntRange): List<AnnotatedString> = colored.invoke(range)
}

/**
 * Any text as lines. The last line break of a file is not one more line.
 *
 * @param inColor finds the colors of its words, for a text that has none.
 * @param style how a word of each kind looks.
 */
internal fun codeLines(
    code: CharSequence,
    inColor: CodeInColor? = null,
    style: (NockerlCodeKind) -> SpanStyle = { SpanStyle() },
): CodeLines {
    val text = code.toString()
    val starts = mutableListOf(0)
    for (index in text.indices) if (text[index] == '\n') starts += index + 1
    if (starts.size > 1 && starts.last() == text.length) starts.removeAt(starts.lastIndex)

    fun end(line: Int): Int {
        val last = text.length - if (text.endsWith('\n')) 1 else 0
        val end = if (line < starts.lastIndex) starts[line + 1] - 1 else last
        return if (end > starts[line] && text[end - 1] == '\r') end - 1 else end
    }
    val lines = starts.indices.map { AnnotatedString(text.substring(starts[it], end(it))).asShown() }
    val colors = code as? AnnotatedString
    return CodeLines(lines.map { it.text }, inColor) { range ->
        if (inColor != null) {
            range.map { line ->
                val words = inColor.inLine(line)
                val plain = text.substring(starts[line], end(line))
                val spans = words.map { AnnotatedString.Range(style(it.kind), it.from, minOf(it.to, plain.length)) }
                if (words.isEmpty()) {
                    lines[line]
                } else {
                    AnnotatedString(
                        plain,
                        spans.filter { it.start < it.end },
                    ).asShown()
                }
            }
        } else if (colors == null) {
            range.map { lines[it] }
        } else {
            // All lines of the range at once, because each cut goes through every color of the text.
            val from = starts[range.first]
            val piece = colors.subSequence(from, end(range.last))
            range.map { piece.subSequence(starts[it] - from, end(it) - from).asShown() }
        }
    }
}

/** A line with labels for the letters that nobody sees, and with spaces instead of tabs. */
internal fun AnnotatedString.asShown(): AnnotatedString = withLabels().withoutTabs()

/** Every fourth column has a tab stop. A normal text has none, and a tab would be as narrow as a letter. */
private const val TAB = 4

private fun AnnotatedString.withoutTabs(): AnnotatedString {
    if ('\t' !in text) return this
    return buildAnnotatedString {
        var from = 0
        for (index in text.indices) {
            if (text[index] != '\t') continue
            append(this@withoutTabs.subSequence(from, index))
            repeat(spacesFor(length)) { append(' ') }
            from = index + 1
        }
        append(this@withoutTabs.subSequence(from, text.length))
    }
}

/** So many spaces stand for a tab, behind so many letters. */
private fun spacesFor(letters: Int): Int = TAB - letters % TAB

/** Where the letter at this [index] is, when there are spaces instead of the tabs before it. */
internal fun String.shownIndex(index: Int): Int {
    var shown = 0
    for (at in 0..<index) shown += if (this[at] == '\t') spacesFor(shown) else 1
    return shown
}

/** What stands below each other in the box: a line, or a part of one that had to break. */
internal class CodeRows(
    private val lines: IntArray,
    private val starts: IntArray,
) {
    val size: Int get() = lines.size

    /** The line that this row is a part of. */
    fun line(row: Int): Int = lines[row]

    /** The place in its line where this row begins. */
    fun start(row: Int): Int = starts[row]

    /** All rows that belong to these [lines]. */
    fun partsOf(lines: Set<Int>): List<Int> = (0..<size).filter { line(it) in lines }
}

/**
 * The rows for all lines, when a row has [room] for so many letters. Without a limit, each line has one
 * row. Only an endless one breaks after [ENDLESS] letters, because nobody scrolls that far, and a text
 * can't be wider than that.
 */
internal fun rowsOf(
    code: CodeLines,
    room: Int?,
): CodeRows {
    val lines = ArrayList<Int>(code.size)
    val starts = ArrayList<Int>(code.size)
    for (line in 0 until code.size) {
        for (start in code[line].rowStarts(room)) {
            lines += line
            starts += start
        }
    }
    return CodeRows(lines.toIntArray(), starts.toIntArray())
}

/** Where the rows of this line begin. */
internal fun String.rowStarts(room: Int?): List<Int> {
    val most = room ?: ENDLESS
    return if (length <= most && hasOnlyNormalLetters()) FromTheStart else breaks(this, most)
}

private val FromTheStart = listOf(0)

private const val ENDLESS = 2_000

/**
 * Where the rows of a line begin. It breaks after a space. Only a path that is longer than a row breaks after a slash,
 * and any other word that is longer is cut in two. It never breaks after a hyphen, as a normal text does. So `--tests`
 * stays in one piece.
 */
internal fun breaks(
    line: String,
    room: Int,
): List<Int> {
    val starts = mutableListOf(0)
    var used = 0
    // The last place where the row could end, and how much of it was used up to there.
    var place = -1
    var usedThere = 0
    // A row with nothing but the spaces from the start of a line would look empty.
    var hasWord = false
    var isLongWord = false
    line.forEachSign { index, next ->
        val isSpace = line[index] == ' '
        if (!isSpace && (index == 0 || line[index - 1] == ' ')) isLongWord = line.isLongWordAt(index, room)
        val columns = line.columns(index, next)
        // Spaces at the end of a row don't need any room. A label is so wide that it can need two breaks:
        // one before the word that it stands behind, and one before itself.
        while (!isSpace && used + columns > room && index > starts.last()) {
            val start = if (place > starts.last()) place else index
            used -= if (start == place) usedThere else used
            starts += start
            hasWord = start < index
        }
        used += columns
        val isAfterWord = index > starts.last() && line[index - 1] != ' '
        val isLastSlash = line[index] in SLASHES && line.getOrNull(next) != line[index]
        if (isSpace && hasWord || isLongWord && isAfterWord && isLastSlash || columns > 1) {
            place = next
            usedThere = used
        }
        hasWord = hasWord || !isSpace
    }
    return starts
}

/** Whether the word that begins here is longer than a row. */
private fun String.isLongWordAt(
    start: Int,
    room: Int,
): Boolean = width(start, until = indexOf(' ', start).takeIf { it > 0 } ?: length) > room

private const val SLASHES = "/\\"

/** How many letters wide a part of a line is. */
internal fun String.width(
    from: Int,
    until: Int,
): Int {
    var width = 0
    forEachSign(from, until) { start, end -> width += columns(start, end) }
    return width
}

/**
 * How many letters wide one sign is, as in a terminal: 1, or 2 for a Chinese letter and an emoji. So a
 * table that a command has drawn stays straight. A label is as wide as what stands on it.
 */
internal fun String.columns(
    start: Int,
    end: Int,
): Int {
    val first = codePointAt(start)
    return when {
        hasLabel(start) -> labelOf(substring(start, end)).length
        end - start > 1 && (start..<end).any { this[it] == AS_EMOJI } -> 2
        first < NORMAL -> 1
        isAccent(first) -> 0
        else -> columnsOf(first)
    }
}

private fun columnsOf(character: Int): Int =
    when (UCharacter.getIntPropertyValue(character, UProperty.EAST_ASIAN_WIDTH)) {
        UCharacter.EastAsianWidth.WIDE, UCharacter.EastAsianWidth.FULLWIDTH -> 2
        else -> 1
    }

/**
 * Goes through a line. An accent belongs to the letter before it, an emoji can be made of several, and
 * letters that nobody sees have one label.
 */
internal inline fun String.forEachSign(
    from: Int = 0,
    until: Int = length,
    what: (start: Int, end: Int) -> Unit,
) {
    var index = from
    while (index < until) {
        val end = endOfSign(index)
        what(index, end)
        index = end
    }
}

internal fun String.endOfSign(start: Int): Int {
    if (hasLabel(start)) return endOfUnseen(start)
    var end = endOfSeen(start)
    // Two letters of a country are one flag.
    var isHalfFlag = codePointAt(start) in Flags
    while (end < length && this[end].code >= NORMAL && !hasLabel(end)) {
        val next = codePointAt(end)
        val belongsToIt = isAccent(next) || next in SkinTones || isHalfFlag && next in Flags
        if (!belongsToIt) break
        isHalfFlag = false
        end = endOfSeen(end)
    }
    return end
}

internal fun String.hasLabel(start: Int): Boolean = endOfUnseen(start) > start

private fun isAccent(character: Int): Boolean =
    when (Character.getType(character).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK -> true
        else -> false
    }

private val Flags = 0x1F1E6..0x1F1FF

/** Behind a sign, this asks for its colored picture. */
private const val AS_EMOJI = '\uFE0F'

internal fun String.hasOnlyNormalLetters(): Boolean = all { it.code < NORMAL && !it.mayBeUnseen() }

/** Up to here Space Mono has every letter, and all of them are as wide as each other. */
private const val NORMAL = 0x250
