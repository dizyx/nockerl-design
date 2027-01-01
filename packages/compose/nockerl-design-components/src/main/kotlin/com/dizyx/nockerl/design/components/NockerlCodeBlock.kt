package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.withStyle
import com.dizyx.nockerl.design.tokens.CodeColors
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/** What a piece of code is. Each has a color of its own, in `LocalNockerlColors.current.code`. */
enum class NockerlCodeKind { KEYWORD, FUNCTION, STRING, NUMBER, TYPE, COMMENT }

/** A piece of a line of code. Without a [kind], it has the color of the text. */
@Immutable
data class NockerlCodePiece(
    val text: String,
    val kind: NockerlCodeKind? = null,
)

/** How much room a [NockerlCodeBlock] or [NockerlDiff] takes. */
enum class NockerlCodeBlockSize {
    /** For code of its own. */
    REGULAR,

    /** For the input and the result inside a card. It has no bar at the top, and less space. */
    SLIM,

    /** For a whole file: no bar and no edge, larger letters, and fills its place. */
    PAGE,
}

/** What a [NockerlCodeBlock] is about. */
enum class NockerlCodeBlockTone {
    NEUTRAL,

    /** Something went wrong. The edge is a thin red line. */
    ERROR,
}

/**
 * **Code, or what a command has printed.** It is always the same dark, sunken box, with a copy button at
 * the top right that never hides.
 *
 * Nothing in it is cut off without a way to see it. A long line scrolls sideways, or breaks with [wrap].
 * After [maxLines] there is "Show all 214 lines", and never a second scroll bar.
 *
 * **It colors the words by itself,** in the languages that the web knows as well, and with the same rules. Whoever has
 * colors of his own passes an [AnnotatedString] with them, or lines of [NockerlCodePiece]. A long file costs little,
 * because only what is near the screen exists and gets its colors.
 *
 * @param code the code, as it is.
 * @param modifier outer modifier.
 * @param filename stands in the bar at the top: the name of the file, or a word like "Output" or "Command".
 * @param language a small label in the bar, in any spelling. Without it and a [filename] there is no bar. It says how the
 * words are colored, too. Without it, the ending of the [filename] does. In a language without rules, the code stays gray.
 * `command` gives a command its colors, and the bar does not say it.
 * @param showLineNumbers shows numbers in front of the lines. They stay there when the code scrolls sideways.
 * @param firstLine the number of the first line, for a part of a file.
 * @param highlightLines the lines to point out, by the numbers that stand in front of them.
 * @param wrap breaks long lines. It never does that after a hyphen, so `--tests` stays in one piece.
 * @param maxLines shows only so many lines, until somebody wants to see all of them.
 * @param expanded whether all lines are shown, when the app keeps track of it.
 * @param onExpandedChange called when somebody taps "Show all" or "Show less".
 * @param copyText something else to copy than the code.
 * @param size [NockerlCodeBlockSize.SLIM] inside of a card.
 * @param tone [NockerlCodeBlockTone.ERROR] when something went wrong.
 * @param colors whether the words get their colors.
 */
@Composable
fun NockerlCodeBlock(
    code: CharSequence,
    modifier: Modifier = Modifier,
    filename: String? = null,
    language: String? = null,
    showLineNumbers: Boolean = false,
    firstLine: Int = 1,
    highlightLines: List<Int> = emptyList(),
    wrap: Boolean = false,
    maxLines: Int = Int.MAX_VALUE,
    expanded: Boolean? = null,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    copyText: String? = null,
    size: NockerlCodeBlockSize = NockerlCodeBlockSize.REGULAR,
    tone: NockerlCodeBlockTone = NockerlCodeBlockTone.NEUTRAL,
    colors: Boolean = true,
) {
    val lines = rememberCodeLines(code, filename, language, colors)
    val marked = remember(highlightLines, firstLine) { highlightLines.map { it - firstLine }.toSet() }
    val copies = { copyText ?: code.toString() }
    if (size == NockerlCodeBlockSize.PAGE) {
        CodePage(lines, filename.orEmpty(), firstLine, marked, copies, keys = null, modifier = modifier)
        return
    }
    CodeBox(
        head = CodeHead(filename, language, size, tone),
        code = lines,
        firstNumber = if (showLineNumbers) firstLine else null,
        marked = marked,
        wrap = wrap,
        maxLines = maxLines,
        expanded = expanded,
        onExpandedChange = onExpandedChange,
        copyText = copies,
        modifier = modifier,
    )
}

/**
 * The same with **colored pieces**, as a highlighter finds them: a list of lines, and each line is a list
 * of pieces. Everything else is as in the one above.
 *
 * @param code the lines.
 */
@Composable
fun NockerlCodeBlock(
    code: List<List<NockerlCodePiece>>,
    modifier: Modifier = Modifier,
    filename: String? = null,
    language: String? = null,
    showLineNumbers: Boolean = false,
    firstLine: Int = 1,
    highlightLines: List<Int> = emptyList(),
    wrap: Boolean = false,
    maxLines: Int = Int.MAX_VALUE,
    expanded: Boolean? = null,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    copyText: String? = null,
    size: NockerlCodeBlockSize = NockerlCodeBlockSize.REGULAR,
    tone: NockerlCodeBlockTone = NockerlCodeBlockTone.NEUTRAL,
) {
    val colors = LocalNockerlColors.current.code
    val lines = remember(code, colors) { codeLines(code, colors) }
    val marked = remember(highlightLines, firstLine) { highlightLines.map { it - firstLine }.toSet() }
    val copies = { copyText ?: code.joinToString("\n") { line -> line.joinToString("") { it.text } } }
    if (size == NockerlCodeBlockSize.PAGE) {
        CodePage(lines, filename.orEmpty(), firstLine, marked, copies, keys = null, modifier = modifier)
        return
    }
    CodeBox(
        head = CodeHead(filename, language, size, tone),
        code = lines,
        firstNumber = if (showLineNumbers) firstLine else null,
        marked = marked,
        wrap = wrap,
        maxLines = maxLines,
        expanded = expanded,
        onExpandedChange = onExpandedChange,
        copyText = copies,
        modifier = modifier,
    )
}

/** The lines of a [code], with the colors that it has, or with the ones that the rules of its language find. */
@Composable
internal fun rememberCodeLines(
    code: CharSequence,
    filename: String?,
    language: String? = null,
    colors: Boolean = true,
): CodeLines {
    val hasOwn = code is AnnotatedString && code.spanStyles.isNotEmpty()
    val rules = remember(language, filename) { codeRulesFor(language, filename) }
    val text = remember(code) { code.toString() }
    val inColor = rememberCodeInColor(text, rules.takeIf { colors && !hasOwn })
    val palette = LocalNockerlColors.current.code
    return remember(code, inColor, palette) { codeLines(code, inColor, palette::styleOf) }
}

internal fun codeLines(
    code: List<List<NockerlCodePiece>>,
    colors: CodeColors,
): CodeLines {
    val lines = code.map { line -> AnnotatedString(line.joinToString("") { it.text }).asShown().text }
    // The last line break of a file is not one more line.
    val shown = if (lines.size > 1 && lines.last().isEmpty()) lines.dropLast(1) else lines
    return CodeLines(shown.ifEmpty { listOf("") }) { range ->
        range.map { line ->
            buildAnnotatedString {
                for ((text, kind) in code.getOrElse(line) { emptyList() }) {
                    if (kind == null) append(text) else withStyle(colors.styleOf(kind)) { append(text) }
                }
            }.asShown()
        }
    }
}

private fun CodeColors.styleOf(kind: NockerlCodeKind): SpanStyle =
    when (kind) {
        NockerlCodeKind.KEYWORD -> SpanStyle(color = keyword)
        NockerlCodeKind.FUNCTION -> SpanStyle(color = function)
        NockerlCodeKind.STRING -> SpanStyle(color = string)
        NockerlCodeKind.NUMBER -> SpanStyle(color = number)
        NockerlCodeKind.TYPE -> SpanStyle(color = type)
        NockerlCodeKind.COMMENT -> SpanStyle(color = comment, fontStyle = FontStyle.Italic)
    }
