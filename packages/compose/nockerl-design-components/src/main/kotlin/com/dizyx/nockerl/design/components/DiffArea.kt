package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/** What everything in the box of a diff needs to know. */
@Immutable
internal class DiffView(
    val size: DiffSize,
    val grid: DiffGrid,
    val head: CodeHead,
    val place: KeepsItsPlace,
    /** When long lines don't break, all of them scroll sideways together. */
    val scroll: ScrollState?,
    val onUnfold: (id: Int) -> Unit,
)

/** The lines of a diff, and the bands between them. */
@Composable
internal fun DiffArea(
    size: DiffSize,
    layout: DiffLayout,
    blocks: List<DiffBlock>,
    head: CodeHead,
    place: KeepsItsPlace,
    label: String,
    shape: Shape,
    onUnfold: (id: Int) -> Unit,
) {
    val sideways = rememberScrollState()
    val isWrapped = layout.grid.room != null
    val view = DiffView(size, layout.grid, head, place, sideways.takeUnless { isWrapped }, onUnfold)
    val keys = if (isWrapped) Modifier else Modifier.reachedByKeys(sideways, label, shape)
    // Code is written from the left to the right, everywhere.
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Blocks(
            blocks = blocks,
            view = view,
            modifier = Modifier.semantics { group(AFTER_COPY) }.cutTo(shape).then(keys),
            above = size.above(blocks),
            below = size.below(blocks),
        )
    }
}

@Composable
private fun Blocks(
    blocks: List<DiffBlock>,
    view: DiffView,
    modifier: Modifier = Modifier,
    above: Int = 0,
    below: Int = 0,
) {
    NearColumn(remember(blocks) { blocks.map { it.height } }, modifier, above, below) { index ->
        when (val block = blocks[index]) {
            is DiffBlock.Heads -> Heads(block, view)
            is DiffBlock.Band -> Band(block, view)
            is DiffBlock.Fold -> Fold(block, view)
            is DiffBlock.Lines -> Lines(block, view)
        }
    }
}

/** "Before" and "After", above the two halves. */
@Composable
private fun Heads(
    heads: DiffBlock.Heads,
    view: DiffView,
) = DisableSelection {
    val colors = LocalNockerlColors.current
    Row(
        modifier =
            Modifier
                .height(heads.height.inDp())
                .background(colors.onCard.copy(alpha = BAND_WASH))
                .drawBehind { divider(view.grid, colors) },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        for (word in listOf("Before", "After")) {
            Text(
                text = word,
                modifier = Modifier.weight(1f).padding(horizontal = view.head.side),
                style = bandStyle(view.head),
                color = colors.onCardMuted,
            )
        }
    }
}

/** @param onOpen makes it a button, with a sign in front of its words. */
@Composable
private fun Band(
    band: DiffBlock.Band,
    view: DiffView,
    onOpen: (() -> Unit)? = null,
) = DisableSelection {
    val colors = LocalNockerlColors.current
    val button =
        if (onOpen == null) {
            Modifier
        } else {
            Modifier
                .clickable(role = Role.Button, onClick = onOpen)
                .semantics { stateDescription = "Collapsed" }
        }
    Box(
        modifier =
            Modifier
                .fillMaxWidth()
                .height(band.height.inDp())
                .background(colors.onCard.copy(alpha = BAND_WASH))
                .then(button)
                .padding(horizontal = view.head.side),
        contentAlignment = Alignment.CenterStart,
    ) {
        InRows(BandRows) {
            if (band.words != null) BandWords(band.words, view.head, hasSign = onOpen != null)
            if (band.where != null) {
                Text(
                    text = band.where.text,
                    modifier = Modifier.clearAndSetSemantics { contentDescription = band.where.said },
                    style = view.size.sizes.letters.style,
                    color = colors.onCardMuted,
                )
            }
        }
    }
}

private val BandRows = RowsLayout(gap = IN_BAND, betweenRows = Space.space0)

@Composable
private fun BandWords(
    words: String,
    head: CodeHead,
    hasSign: Boolean,
) {
    val colors = LocalNockerlColors.current
    Row(horizontalArrangement = Arrangement.spacedBy(IN_BAND), verticalAlignment = Alignment.CenterVertically) {
        if (hasSign) {
            Icon(
                imageVector = UnfoldSign,
                contentDescription = null,
                modifier = Modifier.size(FOLD.grownWith(12.sp)),
                tint = colors.onCardMuted,
            )
        }
        Text(text = words, style = bandStyle(head), color = colors.onCard)
    }
}

/** A band, and in its place the lines that were folded up there, as soon as somebody has opened it. */
@Composable
private fun Fold(
    fold: DiffBlock.Fold,
    view: DiffView,
) {
    val focus = LocalFocusManager.current
    val isReached = remember { booleanArrayOf(false) }
    Box(modifier = Modifier.onFocusChanged { isReached[0] = it.hasFocus }) {
        OpensBelow(
            isOpen = fold.isOpen,
            place = view.place,
            closed = {
                Band(fold.band, view) {
                    // The band is gone then. So the keyboard goes on to whatever comes behind it.
                    if (isReached[0]) focus.moveFocus(FocusDirection.Next)
                    view.place.willChange()
                    view.onUnfold(fold.id)
                }
            },
        ) { Blocks(fold.inside, view, above = fold.above, below = fold.below) }
    }
}

/** Some lines. A changed one has its color over the whole width, also where it is hidden at the side. */
@Composable
private fun Lines(
    lines: DiffBlock.Lines,
    view: DiffView,
) {
    val colors = LocalNockerlColors.current
    val grid = view.grid
    val row = view.size.sizes.letters.height
    Layout(
        content = {
            for ((index, column) in lines.columns.withIndex()) {
                Fronts(column, index, view)
                Code(column, index, view)
            }
        },
        modifier =
            Modifier.drawBehind {
                for ((index, column) in lines.columns.withIndex()) {
                    val left = index * grid.column.toFloat()
                    val right = if (index == lines.columns.lastIndex) size.width else left + grid.column
                    for (at in 0..<column.size) {
                        val wash = column.lines[at].wash(colors) ?: continue
                        drawRect(wash, Offset(left, at * row.toFloat()), Size(right - left, row.toFloat()))
                    }
                }
                divider(grid, colors)
            },
    ) { parts, space ->
        val wide = space.maxWidth
        val placed =
            lines.columns.indices.flatMap { index ->
                val left = index * grid.column
                val right = if (index == lines.columns.lastIndex) wide else left + grid.column
                val code = maxOf(0, right - left - grid.front)
                listOf(
                    parts[2 * index].measure(Constraints(maxWidth = grid.front)) to left + view.size.sizes.side,
                    parts[2 * index + 1].measure(Constraints.fixedWidth(code)) to left + grid.front,
                )
            }
        layout(wide, lines.height) { for ((part, x) in placed) part.place(x, 0) }
    }
}

/** The numbers and the signs. They stay where they are when the code scrolls. Nobody wants to hear or copy them. */
@Composable
private fun Fronts(
    column: DiffColumn,
    index: Int,
    view: DiffView,
) = DisableSelection {
    val colors = LocalNockerlColors.current
    val text =
        remember(column, view.grid, colors) {
            buildAnnotatedString {
                for (at in 0..<column.size) {
                    if (at > 0) append('\n')
                    val line = column.lines[at]
                    if (line == null || !column.isStart(at)) continue
                    withStyle(SpanStyle(color = line.kind.ink(colors) ?: colors.onCardMuted)) {
                        append(view.grid.front(line, index))
                    }
                }
            }
        }
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = view.size.sizes.letters.style,
        softWrap = false,
    )
}

@Composable
private fun Code(
    column: DiffColumn,
    index: Int,
    view: DiffView,
) {
    val colors = LocalNockerlColors.current
    val letters = view.size.sizes.letters
    val text = remember(column, letters, colors) { column.words(letters, colors) }
    val marks = remember(column, letters, colors) { column.marks(letters, colors) }
    // An unchanged line stands in both halves, and is said once.
    val said = remember(column) { column.said(isSecond = index > 0) }
    val moves = if (view.scroll == null) Modifier else Modifier.horizontalScroll(view.scroll, overscrollEffect = null)
    Box(modifier = moves) {
        Parts(
            near = 0..0,
            count = column.size,
            height = letters.height,
            width = if (view.scroll == null) 0f else view.size.text.longest * letters.width,
            start = letters.width.toInt().inDp(),
            end = view.head.side,
        ) {
            Text(
                text = text,
                modifier =
                    Modifier
                        .clearAndSetSemantics { if (said.isNotEmpty()) this.text = AnnotatedString(said) }
                        .drawBehind { for (mark in marks) mark.draw(this, letters.height) },
                softWrap = false,
                style = letters.style,
                color = colors.onCard,
                inlineContent = labelsIn(text, ground = colors.canvasAlt),
            )
        }
    }
}

/** The box around a word that has changed. */
private class Mark(
    private val row: Int,
    private val left: Float,
    private val right: Float,
    private val color: Color,
) {
    fun draw(
        scope: DrawScope,
        rowHeight: Int,
    ) = with(scope) {
        // As high as the letters, but never higher than the row.
        val high = minOf(rowHeight.toFloat(), MARK.toPx())
        drawRoundRect(
            color = color,
            topLeft = Offset(left, row * rowHeight + (rowHeight - high) / 2),
            size = Size(right - left, high),
            cornerRadius = CornerRadius(Radius.track.toPx()),
        )
    }
}

private fun DiffColumn.marks(
    letters: CodeLetters,
    colors: NockerlColors,
): List<Mark> =
    (0..<size).flatMap { row ->
        val tone = lines[row]?.kind?.tone(colors) ?: return@flatMap emptyList()
        val words = text(row)
        words.getStringAnnotations(CHANGED, 0, words.length).map {
            val left = words.text.width(0, it.start) * letters.width
            Mark(row, left, left + words.text.width(it.start, it.end) * letters.width, tone.copy(alpha = MARK_WASH))
        }
    }

private fun DiffColumn.words(
    letters: CodeLetters,
    colors: NockerlColors,
): AnnotatedString =
    buildAnnotatedString {
        for (row in 0..<size) {
            if (row > 0) append('\n')
            val words = text(row)
            val (kind, start) = lines[row]?.kind to length
            withStyle(SpanStyle(color = kind?.ink(colors) ?: Color.Unspecified)) { append(words) }
            // What has changed in the line stands on a stronger wash, so it needs more ink.
            val strong = kind?.tone(colors)?.let { SpanStyle(color = softInk(it, colors)) }
            if (strong != null) {
                for (part in words.getStringAnnotations(CHANGED, 0, words.length)) {
                    addStyle(strong, start + part.start, start + part.end)
                }
            }
            if (!words.text.hasOnlyNormalLetters()) addSpaces(words.text, letters)
        }
    }

/** For somebody who can't see the colors and the signs. */
private fun DiffColumn.said(isSecond: Boolean): String =
    (0..<size)
        .mapNotNull { row -> lines[row].takeIf { isStart(row) } }
        .filterNot { isSecond && it.kind == NockerlDiffKind.SAME }
        .joinToString("\n") { line ->
            val words = line.shown.said().ifBlank { if (line.kind == NockerlDiffKind.SAME) "" else "an empty line" }
            when (line.kind) {
                NockerlDiffKind.SAME -> words
                NockerlDiffKind.ADDED -> "New: $words"
                NockerlDiffKind.REMOVED -> "Old: $words"
            }
        }

private fun DiffRow?.wash(colors: NockerlColors): Color? =
    if (this == null) colors.onCard.copy(alpha = NOTHING_WASH) else kind.tone(colors)?.copy(alpha = WASH)

internal val NockerlDiffKind.sign: String
    get() =
        when (this) {
            NockerlDiffKind.SAME -> " "
            NockerlDiffKind.ADDED -> "+"
            NockerlDiffKind.REMOVED -> "-"
        }

internal fun NockerlDiffKind.tone(colors: NockerlColors): Color? =
    when (this) {
        NockerlDiffKind.SAME -> null
        NockerlDiffKind.ADDED -> colors.statusSuccess
        NockerlDiffKind.REMOVED -> colors.statusError
    }

/**
 * The color of its words. In the pure tone they can't be read on its wash. An unchanged line has the one of all code.
 */
internal fun NockerlDiffKind.ink(colors: NockerlColors): Color? =
    tone(colors)?.copy(alpha = INK)?.compositeOver(colors.onCard)

/** Between two halves. */
private fun DrawScope.divider(
    grid: DiffGrid,
    colors: NockerlColors,
) {
    if (!grid.isSplit) return
    drawRect(colors.cardHairline, Offset(grid.column.toFloat(), 0f), Size(EDGE.toPx(), size.height))
}

@Composable
private fun Int.inDp() = with(LocalDensity.current) { toDp() }

/** How much of its color is in the words of a changed line. */
private const val INK = 0.75f

/** How much of it is behind a changed line, and how much more behind its changed words. */
private const val WASH = 0.14f
private const val MARK_WASH = 0.3f

private const val BAND_WASH = 0.05f

/** Beside a line that only the other half has. */
private const val NOTHING_WASH = 0.03f

/** How high Space Mono is by nature. */
private val MARK = (12 * 1.481f).sp
