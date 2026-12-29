package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import java.util.concurrent.ConcurrentHashMap
import java.util.regex.Matcher
import java.util.regex.Pattern
import kotlin.math.max

/** A word that has a color: from where to where it stands in its line, and what it is. */
internal data class CodeWord(
    val from: Int,
    val to: Int,
    val kind: NockerlCodeKind,
)

/** What a [CodeReader] has found until now. It never changes, so that one thread can read on while another one draws it. */
@Immutable
internal class CodeWords(
    /** The beginning, the end and the kind of each word, one after the other. */
    private val found: IntArray,
    private val starts: IntArray,
    /** So many lines have all of their colors. */
    val finished: Int,
) {
    /** A comment can go on over many lines. Then each of them has its part of it. */
    fun inLine(line: Int): List<CodeWord> {
        if (line >= finished) return emptyList()
        val from = starts[line]
        val to = if (line + 1 < starts.size) starts[line + 1] - 1 else Int.MAX_VALUE
        // The first word that ends behind the beginning of the line.
        var (low, high) = 0 to found.size / 3
        while (low < high) {
            val middle = (low + high) / 2
            if (found[middle * 3 + 1] <= from) low = middle + 1 else high = middle
        }
        return generateSequence(low) { it + 1 }
            .takeWhile { it * 3 < found.size && found[it * 3] < to }
            .map {
                val kind = NockerlCodeKind.entries[found[it * 3 + 2]]
                CodeWord(max(found[it * 3], from) - from, minOf(found[it * 3 + 1], to) - from, kind)
            }.toList()
    }
}

/**
 * Reads a code by the rules of a language, from its beginning and only as far as somebody looks. So the end of a long file
 * costs nothing until it is on the screen. Only one thread at a time may do that.
 *
 * @param rules the name of a language in [CodeRules].
 */
internal class CodeReader private constructor(
    private val lines: ReadLines,
    private val rules: String,
    private val found: Ints,
    private var next: Int,
) {
    constructor(text: String, rules: String) : this(ReadLines(text), rules, Ints(), next = 0)

    /** Where it was before the last piece, and how many numbers it had found until there. */
    private var before = next to found.size
    private var finished = lines.countUpTo(next)

    /** Reads on until so many lines have their colors, or until the end. */
    fun read(lines: Int): CodeWords {
        val table = tableOf(rules)
        val matcher = table.pattern.matcher(this.lines.code)
        while (finished < lines && finished < this.lines.count) {
            val here = next to found.size
            next = tryOrStop { found.readOne(matcher, table, next, offset = 0) }
            if (next != Int.MAX_VALUE && matcher.end() > matcher.start()) before = here
            finished = this.lines.countUpTo(next)
        }
        return CodeWords(found.toArray(), this.lines.starts, finished)
    }

    /**
     * The same code with more behind it, as while it is being written. What has been read stays. Only the last piece is read
     * again when it has gone to the end, because it can go on now. All of that is only so when the old code ended with a line.
     */
    fun grown(text: String): CodeReader? {
        val more = ReadLines(text)
        if (!lines.code.endsWith('\n') || !more.code.startsWith(lines.code)) return null
        val (from, count) = if (next < lines.code.length) next to found.size else before
        return CodeReader(more, rules, found.first(count), from)
    }
}

/** The lines as they are read. One of 2,000 letters was not written by hand, and the rules would take their time for it. */
private class ReadLines(
    text: String,
) {
    val code: String
    val starts: IntArray

    init {
        val short = StringBuilder(text.length)
        val begins = Ints()
        if (text.length <= MOST) {
            var from = 0
            while (from <= text.length) {
                val end = text.indexOf('\n', from).let { if (it < 0) text.length else it }
                begins.add(short.length)
                if (end - from < LONG_LINE) short.append(text, from, end)
                if (end < text.length) short.append('\n')
                from = end + 1
            }
        }
        code = short.toString()
        starts = begins.toArray()
    }

    val count: Int get() = starts.size

    /** How many lines end before this place. */
    fun countUpTo(place: Int): Int {
        if (place > code.length) return count
        val at = starts.binarySearch(place)
        return if (at >= 0) at else -at - 2
    }

    private companion object {
        const val LONG_LINE = 2_000
        const val MOST = 1_000_000
    }
}

/**
 * Finds the next piece from a place on, and adds its words.
 *
 * @param offset where the text begins in the whole code, when it is a part of it with the rules of another language.
 * @return where the next one begins, or a place behind the end when there is none.
 */
private fun Ints.readOne(
    matcher: Matcher,
    table: RuleTable,
    from: Int,
    offset: Int,
): Int {
    val end = matcher.regionEnd()
    if (from > end || !matcher.find(from)) return Int.MAX_VALUE
    val (start, stop) = matcher.start() to matcher.end()
    // Between two tags can be nothing at all. Then it goes on with the next letter.
    if (start == stop) return stop + 1
    when (val kind = table.kindOf(matcher)) {
        is Kind.Word -> add(offset + start, offset + stop, kind.kind.ordinal)
        is Kind.Inside -> {
            val inside = tableOf(kind.rules)
            val part = inside.pattern.matcher(matcher.group())
            var next = 0
            while (next != Int.MAX_VALUE) next = readOne(part, inside, next, offset + start)
        }
        Kind.Plain -> Unit
    }
    return stop
}

/**
 * A text that nobody would write can be too deep for an engine: ten thousand brackets that are open, for example. Java says
 * so with one error, and Android with another one. Then the rest of the code stays gray, and nothing else happens.
 */
private inline fun tryOrStop(read: () -> Int): Int =
    try {
        read()
    } catch (_: StackOverflowError) {
        Int.MAX_VALUE
    } catch (_: RuntimeException) {
        Int.MAX_VALUE
    }

/** What a rule finds: a word with a color, something without one, or a part in another language. */
private sealed interface Kind {
    data object Plain : Kind

    class Word(
        val kind: NockerlCodeKind,
    ) : Kind

    class Inside(
        val rules: String,
    ) : Kind
}

/** All rules of a language as one expression. */
private class RuleTable(
    rules: List<CodeRule>,
) {
    val pattern: Pattern = Pattern.compile(rules.joinToString("|") { it.find })
    private val groups = IntArray(rules.size) { rules[it].group }
    private val kinds =
        rules.map { rule ->
            when {
                rule.kind == "plain" -> Kind.Plain
                rule.kind.startsWith(">") -> Kind.Inside(rule.kind.drop(1))
                else -> Kind.Word(NockerlCodeKind.valueOf(rule.kind.uppercase()))
            }
        }

    fun kindOf(matcher: Matcher): Kind = kinds[groups.indexOfFirst { matcher.start(it) >= 0 }]
}

/** The languages that somebody has read already. */
private val Tables = ConcurrentHashMap<String, RuleTable>()

private fun tableOf(language: String): RuleTable = Tables.getOrPut(language) { RuleTable(CodeRules.getValue(language)) }

/** Numbers in a row, without a box around each of them. */
private class Ints(
    private var all: IntArray = IntArray(48),
    size: Int = 0,
) {
    var size = size
        private set

    fun add(vararg numbers: Int) {
        if (size + numbers.size > all.size) all = all.copyOf(all.size * 2)
        for (number in numbers) all[size++] = number
    }

    fun toArray(): IntArray = all.copyOf(size)

    fun first(count: Int) = Ints(all.copyOf(max(count, 48)), count)
}

/**
 * The rules for a language in any spelling. Without one, the ending of the file says which it is. Most languages have none,
 * and then their code stays gray.
 */
internal fun codeRulesFor(
    language: String?,
    file: String?,
): String? {
    val (written, known) = languageNames(language, file.orEmpty())
    return listOfNotNull(written, SameCodeRules[written], known, known?.let(SameCodeRules::get)).firstOrNull {
        it in
            CodeRules
    }
}
