package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/** How a file is called in the head of its window. The [folder] is empty for one that lies in none. */
internal class FileWords(
    path: String,
) {
    val name: String = path.substringAfterLast('/')
    val folder: String = path.substringBeforeLast('/', missingDelimiterValue = "").replace("/", " / ")

    /** What a screen reader calls the window. */
    val said: String get() = listOf(name, folder).filter { it.isNotEmpty() }.joinToString { it.said() }
}

private fun String.said(): String = AnnotatedString(this).withLabels().said()

/**
 * The head of the window for a file: its name, its folder, and what somebody can do with it. With little room, a cyan
 * arrow leads back, and the button that copies stands on the code. Between the names and the buttons somebody chooses how
 * he sees the file.
 *
 * @param facts stand in the place of the folder: how large a picture is.
 * @param counts how many lines have changed, behind the folder.
 * @param isNew says "new file" behind the folder.
 * @param views what one can choose from, and [view] is the one shown.
 * @param copyText the text of the file. Without one there is no button that copies it.
 */
@Composable
internal fun FileHead(
    path: String,
    facts: String?,
    counts: LineSum?,
    isNew: Boolean,
    isWide: Boolean,
    views: List<FileView>,
    view: FileView?,
    onView: (FileView) -> Unit,
    copyText: (() -> String)?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val words = remember(path) { FileWords(path) }
    val below = facts ?: words.folder
    val shownCounts = counts?.takeIf { !isNew && (it.added > 0 || it.removed > 0) }
    val shownView = view?.takeIf { views.size > 1 }
    val extra =
        when {
            isNew -> "new file"
            shownCounts != null -> linesSaid(shownCounts.added, shownCounts.removed).takeIf { it.isNotEmpty() }
            else -> null
        }
    if (!isWide) {
        Row(
            modifier =
                modifier
                    .fillMaxWidth()
                    .heightIn(min = 68.dp)
                    .line(colors.altHairline, atTop = false)
                    // What a finger can hit is a little larger than the button, and the room beside it that much smaller.
                    .padding(start = Space.space1 - BESIDE_BUTTON, top = Space.space2, end = Space.space4),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            CloseButton(BackSign, colors.accentPrimary, onDismiss)
            Spacer(Modifier.width(Space.space1 - BESIDE_BUTTON))
            Column(Modifier.weight(1f).saysName(words.name, below, extra)) {
                FileName(words.name, letters(size = 16, line = 20), colors.onCardAlt)
                if (below.isNotEmpty() || isNew || shownCounts != null) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(Space.space2 + Space.space05),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (below.isNotEmpty()) {
                            Folder(
                                below,
                                letters(size = 12, line = 16),
                                colors.onCardAltMuted,
                                Modifier.weight(1f, fill = false),
                            )
                        }
                        if (isNew) {
                            EdgedPill(AnnotatedString("new file"))
                        } else if (shownCounts != null) {
                            LineCounts(
                                shownCounts.added,
                                shownCounts.removed,
                                Modifier.padding(end = Space.space2),
                                isSaid = true,
                            )
                        }
                    }
                }
            }
            if (shownView != null) Views(views, shownView, onView, Modifier.padding(start = Space.space1))
        }
        return
    }
    Row(
        modifier =
            modifier
                .fillMaxWidth()
                .heightIn(min = 72.dp)
                .padding(start = Space.space6, end = Space.space4 - BESIDE_BUTTON),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            fileSign(path),
            contentDescription = null,
            Modifier.size(20.dp.grownWith(24.sp)),
            tint = colors.onCardMuted,
        )
        Row(
            modifier = Modifier.weight(1f).padding(horizontal = Space.space3).saysName(words.name, below, extra),
            horizontalArrangement = Arrangement.spacedBy(Space.space3),
        ) {
            val large = letters(size = 24, line = 32, FontWeight.ExtraLight)
            FileName(words.name, large, colors.onCard, Modifier.alignByBaseline())
            // It gives away its room first, and the name only after that.
            val beside = Modifier.weight(1f, fill = false).alignByBaseline()
            if (below.isNotEmpty()) Folder(below, letters(size = 14, line = 20), colors.onCardMuted, beside)
            if (isNew) {
                EdgedPill(AnnotatedString("new file"), Modifier.alignByBaseline())
            } else if (shownCounts != null) {
                LineCounts(shownCounts.added, shownCounts.removed, Modifier.alignByBaseline(), isSaid = true)
            }
        }
        if (shownView != null) Views(views, shownView, onView, Modifier.padding(end = Space.space5 - BESIDE_BUTTON))
        if (copyText != null) CopyTextButton(copyText, name = "Copy", colors.onCardMuted, BUTTON, iconSize = 18.dp)
        CloseButton(CloseSign, colors.onCardMuted, onDismiss)
    }
}

/** How somebody sees the file: its change, as a page, or as code. */
@Composable
private fun Views(
    views: List<FileView>,
    view: FileView,
    onView: (FileView) -> Unit,
    modifier: Modifier,
) = NockerlSegmented(
    options = views,
    selected = view,
    onSelect = onView,
    label = FileView::label,
    size = NockerlSegmentedSize.SM,
    modifier = modifier.width((VIEW_WIDTH * views.size).grownWith(12.sp)),
)

@Composable
private fun CloseButton(
    sign: ImageVector,
    tint: Color,
    onDismiss: () -> Unit,
) = NockerlIconButton(sign, "Close", onDismiss, tint = tint, size = BUTTON, iconSize = 22.dp)

/** The name of a file, cut in front of its ending: `a-very-long-na….test.tsx`. Always left to right. */
@Composable
internal fun FileName(
    name: String,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val ltr = style.copy(textDirection = TextDirection.Ltr)
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(modifier) {
            val (stem, ending) = remember(name) { stemAndEnding(name) }
            OneLine(stem, ltr, color, TextOverflow.Ellipsis, Modifier.weight(1f, fill = false).alignByBaseline())
            if (ending.isNotEmpty()) OneLine(ending, ltr, color, TextOverflow.Clip, Modifier.alignByBaseline())
        }
    }
}

/** A folder is cut at its beginning, because its end says more. */
@Composable
private fun Folder(
    folder: String,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
) = OneLine(folder, style, color, TextOverflow.StartEllipsis, modifier)

@Composable
private fun OneLine(
    words: String,
    style: TextStyle,
    color: Color,
    overflow: TextOverflow,
    modifier: Modifier,
) {
    val text = remember(words) { AnnotatedString(words).withLabels() }
    Text(
        text = text,
        modifier = modifier,
        color = color,
        style = style,
        overflow = overflow,
        softWrap = false,
        maxLines = 1,
        inlineContent = labelsIn(text),
    )
}

/** A screen reader says both at once, and doesn't stop in front of the ending. */
private fun Modifier.saysName(
    name: String,
    below: String,
    extra: String?,
): Modifier =
    clearAndSetSemantics {
        text = AnnotatedString(listOfNotNull(name, below.takeIf { it.isNotEmpty() }, extra).joinToString { it.said() })
        heading()
    }

/** Letters of that size, in lines of that height, both in sp. */
@Composable
internal fun letters(
    size: Int,
    line: Int,
    weight: FontWeight = FontWeight.Light,
): TextStyle =
    MaterialTheme.typography.bodyMedium
        .copy(fontSize = size.sp, lineHeight = line.sp, fontWeight = weight, letterSpacing = 0.sp)
        .withFullLines()

private val BUTTON: Dp = 44.dp

/** So wide is each word to choose from ("Change", "Preview", "Code"). */
private val VIEW_WIDTH: Dp = 64.dp

/** So much larger is what a finger can hit, on every side of a button. */
private val BESIDE_BUTTON: Dp = 2.dp
