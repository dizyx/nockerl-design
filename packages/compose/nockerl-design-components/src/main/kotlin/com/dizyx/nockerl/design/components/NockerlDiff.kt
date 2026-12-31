package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/** What happened to a line in a [NockerlDiff]. */
enum class NockerlDiffKind {
    /** It is in both texts. */
    SAME,

    /** It is new. */
    ADDED,

    /** It is gone. */
    REMOVED,
}

/** A line of a [NockerlDiff] that was compared already, for example one of a patch from Git. */
@Immutable
data class NockerlDiffLine(
    /** What happened to it. */
    val kind: NockerlDiffKind,
    /** The line itself, without its line break. */
    val text: String,
    /** Its number in the old text. Without it, it goes on from the line above. */
    val before: Int? = null,
    /** Its number in the new text. */
    val after: Int? = null,
)

/** How a [NockerlDiff] shows the old text and the new one. */
enum class NockerlDiffView {
    /** In one column, an old line above the new one. */
    UNIFIED,

    /** The old text at the left and the new one at the right. With less than 640dp it is always [UNIFIED]. */
    SPLIT,
}

/**
 * **What has changed in a file:** new lines, old lines, and the words that are different in them. It compares two texts
 * by itself, and stands in the same dark box as all code.
 *
 * Unchanged lines far from a change fold up, and a tap brings them back. In the card of a tool, turn on [wrap], so that
 * nobody has to scroll sideways to see all that he allows. [showLineNumbers] is better off there, because a tool rarely
 * knows where in the file it is. A long file costs little, because only what is near the screen exists. With more than
 * 5,000 lines nothing is compared, and the new text stands there with a line that says so.
 *
 * @param before the old text.
 * @param after the new text.
 * @param modifier outer modifier.
 * @param path the file. Its folder is gray, and its name is not.
 * @param language a small label in the bar, in any spelling.
 * @param view [NockerlDiffView.SPLIT] shows the two texts side by side, where there is room for both.
 * @param collapseContext so many unchanged lines stay beside a change. When more than that are behind them, they fold
 *   up. `Int.MAX_VALUE` folds nothing.
 * @param size [NockerlCodeBlockSize.SLIM] has no bar at the top, less space, and no numbers.
 * @param showLineNumbers the old and the new number in front of each line, and `@@` where a place in the file begins.
 * @param wrap breaks long lines, by default only in the slim size. A line goes on below its own words, and not below
 *   its sign.
 * @param maxLines shows only so many lines, until somebody wants to see all of them.
 * @param expanded whether all lines are shown, when the app keeps track of it.
 * @param onExpandedChange called when somebody taps "Show all" or "Show less".
 * @param isNew says "new file" in the bar.
 * @param copyText something else to copy than the new text.
 */
@Composable
fun NockerlDiff(
    before: String,
    after: String,
    modifier: Modifier = Modifier,
    path: String? = null,
    language: String? = null,
    view: NockerlDiffView = NockerlDiffView.UNIFIED,
    collapseContext: Int = 3,
    size: NockerlCodeBlockSize = NockerlCodeBlockSize.REGULAR,
    showLineNumbers: Boolean = size == NockerlCodeBlockSize.REGULAR,
    wrap: Boolean = size == NockerlCodeBlockSize.SLIM,
    maxLines: Int = Int.MAX_VALUE,
    expanded: Boolean? = null,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    isNew: Boolean = false,
    copyText: String? = null,
) = DiffBox(
    text = remember(before, after) { DiffText.of(before, after) },
    head = remember(path, language, size) { CodeHead(path, language, size, hasFacts = true) },
    wantsHalves = view == NockerlDiffView.SPLIT,
    context = collapseContext,
    hasNumbers = showLineNumbers,
    wrap = wrap,
    maxLines = maxLines,
    expanded = expanded,
    onExpandedChange = onExpandedChange,
    isNew = isNew,
    copyText = copyText,
    modifier = modifier,
)

/**
 * The same with **lines that somebody has compared already,** for example a patch from Git. Only the first line of each
 * place in the file needs its two numbers, and the others go on counting. Everything else is as in the one above.
 *
 * @param lines the lines, from the first to the last.
 */
@Composable
fun NockerlDiff(
    lines: List<NockerlDiffLine>,
    modifier: Modifier = Modifier,
    path: String? = null,
    language: String? = null,
    view: NockerlDiffView = NockerlDiffView.UNIFIED,
    collapseContext: Int = 3,
    size: NockerlCodeBlockSize = NockerlCodeBlockSize.REGULAR,
    showLineNumbers: Boolean = size == NockerlCodeBlockSize.REGULAR,
    wrap: Boolean = size == NockerlCodeBlockSize.SLIM,
    maxLines: Int = Int.MAX_VALUE,
    expanded: Boolean? = null,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    isNew: Boolean = false,
    copyText: String? = null,
) = DiffBox(
    text = remember(lines) { DiffText.of(lines) },
    head = remember(path, language, size) { CodeHead(path, language, size, hasFacts = true) },
    wantsHalves = view == NockerlDiffView.SPLIT,
    context = collapseContext,
    hasNumbers = showLineNumbers,
    wrap = wrap,
    maxLines = maxLines,
    expanded = expanded,
    onExpandedChange = onExpandedChange,
    isNew = isNew,
    copyText = copyText,
    modifier = modifier,
)

@Composable
private fun DiffBox(
    text: DiffText,
    head: CodeHead,
    wantsHalves: Boolean,
    context: Int,
    hasNumbers: Boolean,
    wrap: Boolean,
    maxLines: Int,
    expanded: Boolean?,
    onExpandedChange: ((Boolean) -> Unit)?,
    isNew: Boolean,
    copyText: String?,
    modifier: Modifier,
) {
    var isOpenHere by rememberSaveable { mutableStateOf(false) }
    val isOpen = expanded ?: isOpenHere
    var opened by rememberSaveable { mutableStateOf(listOf<Int>()) }
    val options =
        DiffOptions(wantsHalves, context, hasNumbers, wrap, most = maxLines.coerceAtLeast(1), opened = opened.toSet())
    val size = rememberDiffSize(head, text, options)
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(isOpen, place)
    val path = head.filename?.takeIf { it.isNotEmpty() }
    val hasTitle = head.title != null
    CodeFrame(
        head = head,
        place = place,
        copyText = { copyText ?: text.copy() },
        modifier = modifier,
        name = { here, style ->
            when {
                path != null -> DiffPath(path, head.isSlim, here, style)
                hasTitle -> CodeTitle(head, here, style)
                else -> Box(here.height(style.lineInDp()), contentAlignment = Alignment.CenterStart) { Counts(text) }
            }
        },
        facts = {
            if (isNew) EdgedPill(AnnotatedString("new file"))
            if (hasTitle) Counts(text)
        },
    ) { inner ->
        BoxWithConstraints(AnswersEarly(size, unfolding)) {
            val layout = size.layout(constraints.maxWidth)
            val isThere = isOpen || unfolding.isSeen
            val rest = size.heightOf(layout.all) - size.heightOf(layout.first)
            val below = if (layout.isCut) 0.dp else inner
            Column {
                DiffArea(
                    size = size,
                    layout = layout,
                    blocks = if (isThere) layout.all else layout.first,
                    head = head,
                    place = place,
                    label = if (path != null) "Changes in ${path.nameOfFile()}" else "Changes",
                    shape = RoundedCornerShape(bottomStart = below, bottomEnd = below),
                    modifier = if (isThere) unfolding.fold(rest, size.below(layout.first)) else Modifier,
                ) { opened = opened + it }
                if (layout.isCut) {
                    // A few lines can break into many rows. Then there is nothing to count.
                    val count = if (layout.count > options.most) " " + countOf(layout.count, "line") else ""
                    ShowAll(
                        text = if (isOpen) "Show less" else "Show all$count",
                        isOpen = isOpen,
                        head = head,
                        shape = RoundedCornerShape(bottomStart = inner, bottomEnd = inner),
                    ) {
                        isOpenHere = !isOpen
                        onExpandedChange?.invoke(!isOpen)
                    }
                }
            }
        }
    }
}

private fun String.nameOfFile(): String = substring(lastIndexOfAny(charArrayOf('/', '\\')) + 1)

/** The folder is gray, and the name of the file is not. Right behind that is a sign that copies all of it. */
@Composable
private fun DiffPath(
    path: String,
    isSlim: Boolean,
    modifier: Modifier,
    style: TextStyle,
) {
    val colors = LocalNockerlColors.current
    // On the bar, the plain gray would be hard to read in the dark theme.
    val gray = colors.onCard.copy(alpha = 0.25f).compositeOver(colors.onCardMuted)
    val words =
        remember(path, gray) {
            val name = path.nameOfFile()
            buildAnnotatedString {
                withStyle(SpanStyle(color = gray)) { append(path.removeSuffix(name)) }
                append(name)
            }.withLabels()
        }
    val text =
        remember(words) {
            words +
                buildAnnotatedString {
                    append(STAYS_THERE)
                    appendInlineContent(COPY, STAYS_THERE)
                }
        }
    Text(
        text = text,
        // A screen reader stops at the path, and then at the button in it.
        modifier = modifier.semantics(mergeDescendants = true) { this.text = AnnotatedString(words.said()) },
        style = style,
        color = colors.onCard,
        inlineContent = labelsIn(words) + (COPY to copyPath(path, isSlim, gray)),
    )
}

/** It makes no line higher, and a finger hits more than the sign. */
@Composable
private fun copyPath(
    path: String,
    isSlim: Boolean,
    color: Color,
): InlineTextContent {
    val sign = (if (isSlim) 14.dp else 16.dp).grownWith(LETTERS)
    val size = (if (isSlim) 24.dp else 28.dp).grownWith(LETTERS)
    val wide = with(LocalDensity.current) { 22.dp.grownWith(LETTERS).toSp() }
    return InlineTextContent(Placeholder(wide, height = 0.7.em, PlaceholderVerticalAlign.TextCenter)) {
        Box(Modifier.fillMaxSize().padding(start = (size - sign) / 2), contentAlignment = Alignment.CenterStart) {
            CopySign(text = { path }, name = "Copy the path", color, sign, size)
        }
    }
}

private const val COPY = "copy"

/** Stands between the last letter and the sign. No line breaks there, so the sign takes the last word with it. */
private const val STAYS_THERE = "\u2060"

private val LETTERS = 12.sp

/** How many lines are new, and how many are gone. */
@Composable
private fun Counts(text: DiffText) {
    if (!text.isCompared) return
    val colors = LocalNockerlColors.current
    val said = "${countOf(text.added, "new line")}, ${countOf(text.removed, "old line")}"
    Row(
        modifier = Modifier.clearAndSetSemantics { contentDescription = said },
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
    ) {
        Count("+${text.added}", colors.softInk(NockerlDiffKind.ADDED.ink(colors) ?: colors.onCard))
        Count("-${text.removed}", colors.softInk(NockerlDiffKind.REMOVED.ink(colors) ?: colors.onCard))
    }
}

@Composable
private fun Count(
    number: String,
    color: Color,
) = Text(text = number, style = MaterialTheme.typography.bodySmall.nockerlMono(), color = color, softWrap = false)
