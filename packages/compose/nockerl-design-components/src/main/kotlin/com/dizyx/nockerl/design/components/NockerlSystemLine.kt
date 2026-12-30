package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.offset
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * A short **line from the system** between the messages of a conversation, about the conversation
 * itself: "Context compacted", "Context cleared". It is quiet and gray, because nothing is wrong and
 * nobody has to do anything. Amber would say that something waits for an answer.
 *
 * With nothing but a [text] and an [icon], the words stand in its middle. With more to say they stand at the start, and
 * a tap opens it: both ends bend down, and the line becomes the edge of a box. **Whatever has no room in the line stands
 * in that box in full.** It finds out by itself what that is, and again when its width changes. Without an arrow,
 * nothing is hidden and a tap does nothing.
 *
 * It is as wide as the column. Like a [NockerlMessage], it brings its space along, 16dp above it, so
 * put both into the same list.
 *
 * @param text what happened, in normal words.
 * @param modifier outer modifier.
 * @param icon a small sign in front of the text.
 * @param line a few words about it, behind the text. Of several lines, the row shows the first.
 * @param time when it was, ready to read: "3:12 PM".
 * @param fullText what stands in the box, exactly as it was written. Of a long text it shows the first 12 lines, and a
 *   button for the rest.
 * @param expanded whether it is open, when the app keeps track of it.
 * @param defaultExpanded whether it is open in the beginning.
 * @param onExpandedChange called when somebody opens or closes it.
 * @param status how something is doing, like a job that runs in the background: a ring, a gray check, a red cross. Its
 *   sign takes the place of the [icon], and only that has a color. So the words have to say it, too: "Job failed".
 * @param onCopy shows a button at the top end in the box, and is called after a tap on it. Write to the clipboard there.
 * @param content anything else in the box, below the [fullText]. It only exists while the box is open. Without anything
 *   to show, pass `null`, so that there is no arrow.
 */
@Composable
fun NockerlSystemLine(
    text: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    line: String? = null,
    time: String? = null,
    fullText: String? = null,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: ((Boolean) -> Unit)? = null,
    status: NockerlToolStatus? = null,
    onCopy: (() -> Unit)? = null,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val words = remember(text, line, time, fullText) { LineWords(text, line, time, fullText) }
    val sign = LineSign(icon, status)
    if (words.isShort && content == null) {
        WordsInTheMiddle(text, modifier, sign)
    } else {
        LineThatOpens(words, sign, expanded, defaultExpanded, onExpandedChange, onCopy, modifier, content)
    }
}

/** The words with a line on both sides. */
@Composable
private fun WordsInTheMiddle(
    text: String,
    modifier: Modifier,
    sign: LineSign,
) {
    Layout(
        modifier = modifier.padding(top = Space.space4),
        content = {
            Words(text, sign)
            Line()
            Line()
        },
    ) { (words, before, after), space ->
        // The lines take what the words leave free, and each keeps a little of it in any case.
        val gap = Space.space3.roundToPx()
        val shortest = Space.space4.roundToPx()
        val middle = words.measure(space.copy(minWidth = 0, minHeight = 0).offset(horizontal = -2 * (gap + shortest)))
        val width = if (space.hasBoundedWidth) space.maxWidth else middle.width + 2 * (gap + shortest)
        val free = width - middle.width - 2 * gap
        val left = before.measure(Constraints.fixed(free / 2, LINE_WIDTH.roundToPx()))
        val right = after.measure(Constraints.fixed(free - free / 2, LINE_WIDTH.roundToPx()))
        layout(width, middle.height) {
            left.placeRelative(0, (middle.height - left.height) / 2)
            middle.placeRelative(left.width + gap, 0)
            right.placeRelative(left.width + middle.width + 2 * gap, (middle.height - right.height) / 2)
        }
    }
}

/** The sign stands in the text, so it stays in front of the first word when the words break. */
@Composable
private fun Words(
    text: String,
    sign: LineSign,
) {
    val color = LocalNockerlColors.current.onCanvasMuted
    val shown = remember(text) { AnnotatedString(text).asShown() }
    val words =
        buildAnnotatedString {
            if (sign.isThere) appendInlineContent(SIGN)
            append(shown)
        }
    val inFront =
        // 13 wide and high beside letters of 12, and 7 to the first word. It grows with them.
        InlineTextContent(Placeholder(width = (20 / 12f).em, height = (13 / 12f).em, PlaceholderVerticalAlign.Center)) {
            sign.Draw(13.dp.grownWith(SmallStyle.fontSize), color)
        }
    Text(
        text = words,
        modifier = Modifier.clearAndSetSemantics { this.text = AnnotatedString(shown.said()) },
        style = SmallStyle.copy(lineBreak = LineBreak.Heading),
        color = color,
        textAlign = TextAlign.Center,
        inlineContent = labelsIn(shown, SmallStyle.fontSize) + (SIGN to inFront),
    )
}

@Composable
private fun Line() {
    val color = LocalNockerlColors.current.onCanvasMuted.copy(alpha = LINE_ALPHA)
    Box(modifier = Modifier.background(color))
}

private const val SIGN = "sign"

/** As thin as the lines around our cards. */
private val LINE_WIDTH = 1.dp

/** They are paler than the words between them. */
internal const val LINE_ALPHA = 0.35f
