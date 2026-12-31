package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.paddingFromBaseline
import androidx.compose.foundation.layout.requiredHeight
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInParent
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.flow.collectLatest

/** A page, and the word that leads to it. */
@Immutable
data class NockerlPageWord(
    /** Its own name for the app. */
    val id: String,
    /** The word. */
    val label: String,
    /**
     * A number behind the word while the page is open, like how many tasks there are. A screen reader hears it at each
     * word.
     */
    val count: Int = 0,
)

/** What the words of a head look like, and where they stand. */
@Immutable
internal data class WordsLook(
    /** How large the open one is, and the others. */
    val open: TextUnit,
    val others: TextUnit,
    /** All of them stand so far below the top of their line. */
    val baseline: TextUnit,
    /** What is free in front of the first letter, behind the last word, and between two of them. */
    val start: Dp,
    val end: Dp,
    val between: Dp,
)

/** The line of the words is so high. */
internal val WORDS_LINE = 44.sp

/**
 * The words that lead to the pages, beside each other. The open one is large. A single one is a title, and leads nowhere.
 *
 * What has no room scrolls sideways, up to the edge, and the open one is always in view.
 */
@Composable
internal fun PageWords(
    pages: List<NockerlPageWord>,
    open: String,
    look: WordsLook,
    onOpen: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val isChoice = pages.size > 1
    val scroll = rememberScrollState()
    // What is free between two words belongs to both of them, so that no tap is lost there.
    val half = look.between / 2
    val before = look.start - AROUND_WORD - half
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    var place by remember { mutableStateOf<OpenWord?>(null) }
    StaysInView(scroll, before) { place }
    Row(
        modifier =
            modifier
                .horizontalScroll(scroll)
                .then(if (isChoice) Modifier.selectableGroup() else Modifier)
                .padding(start = before, end = look.end - half),
    ) {
        for (page in pages) {
            key(page.id) {
                val isOpen = page.id == open || !isChoice
                val stands =
                    if (isOpen) Modifier.onPlaced { place = it.placeOf(page.id, isMirrored) } else Modifier
                Word(page, isOpen, look, onOpen.takeIf { isChoice }, Modifier.padding(horizontal = half).then(stands))
            }
        }
    }
}

/** @param room what is free beside the word. A finger hits it there, too. */
@Composable
private fun Word(
    page: NockerlPageWord,
    isOpen: Boolean,
    look: WordsLook,
    onOpen: ((String) -> Unit)?,
    room: Modifier,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val does =
        if (onOpen == null) {
            Modifier.semantics(mergeDescendants = true) { heading() }
        } else {
            Modifier.selectable(isOpen, touches, indication = null, role = Role.Tab) { onOpen(page.id) }
        }
    val ink =
        when {
            onOpen == null -> colors.onCanvas
            isOpen -> colors.accentPrimary
            else -> colors.onCanvasMuted
        }
    val style =
        MaterialTheme.typography.headlineMedium.copy(
            fontSize = if (isOpen) look.open else look.others,
            lineHeight = if (isOpen) WORDS_LINE else 28.sp,
            fontWeight = if (isOpen) FontWeight.ExtraLight else FontWeight.Light,
        )
    Box(
        modifier =
            does
                .semantics { if (page.count > 0) contentDescription = "${page.label}, ${page.count}" }
                .requiredHeight(WORDS_LINE.inDp())
                .then(room),
    ) {
        Row(Modifier.paddingFromBaseline(top = look.baseline).underFinger(touches).padding(horizontal = AROUND_WORD)) {
            Text(page.label, Modifier.alignByBaseline(), color = ink, style = style, maxLines = 1, softWrap = false)
            if (isOpen && page.count > 0) {
                Text(
                    text = "${page.count}",
                    modifier = Modifier.alignByBaseline().padding(start = Space.space2).clearAndSetSemantics {},
                    color = colors.onCanvasMuted,
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light),
                    maxLines = 1,
                )
            }
        }
    }
}

/** Something of a page is open itself. This stands in place of all words then, and leads back to one of them. */
@Composable
internal fun WayBack(
    to: String,
    look: WordsLook,
    onBack: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    // "Back" of the system does the same.
    if (onBack != null) GoesBack(true, onBack)
    Box(modifier.padding(start = look.start - AROUND_WORD)) {
        Row(
            modifier =
                Modifier
                    .clickable(touches, indication = null, role = Role.Button) { onBack?.invoke() }
                    .semantics { contentDescription = "Back to $to" }
                    .underFinger(touches)
                    .heightIn(min = 44.dp)
                    .padding(start = AROUND_WORD, end = Space.space3),
            horizontalArrangement = Arrangement.spacedBy(Space.space2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = BackSign,
                contentDescription = null,
                modifier = Modifier.size(20.dp.grownWith(16.sp)).scale(if (isMirrored) -1f else 1f, 1f),
                tint = colors.accentPrimary,
            )
            Text(
                text = to,
                color = colors.onCanvasMuted,
                style =
                    MaterialTheme.typography.bodyLarge.copy(
                        fontSize = FontSize.size16,
                        lineHeight = 20.sp,
                        fontWeight = FontWeight.Light,
                    ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/** What shows a touch around words, and that the keyboard is there. */
@Composable
private fun Modifier.underFinger(touches: MutableInteractionSource): Modifier =
    ringForKeys(touches, Radius.control).lightUnderFinger(touches, within = NockerlControlShape)

/** Where the open word stands in its row, in pixels from the side where one begins to read. */
private data class OpenWord(
    val id: String,
    val from: Int,
    val to: Int,
)

private fun LayoutCoordinates.placeOf(
    id: String,
    isMirrored: Boolean,
): OpenWord {
    val here = boundsInParent()
    val from = if (isMirrored) (parentLayoutCoordinates?.size?.width ?: 0) - here.right else here.left
    return OpenWord(id, from.toInt(), (from + here.width).toInt())
}

/**
 * Brings the open word into view, with some room beside it, so that one sees that there are more. Another one comes there
 * slowly. In the beginning it is there at once, and also when the room gets smaller.
 */
@Composable
private fun StaysInView(
    scroll: ScrollState,
    before: Dp,
    open: () -> OpenWord?,
) {
    val (first, beside) = with(LocalDensity.current) { before.roundToPx() to BESIDE.roundToPx() }
    LaunchedEffect(scroll, first, beside) {
        var last: String? = null
        snapshotFlow { open() to scroll.viewportSize }.collectLatest { (word, wide) ->
            if (word == null || wide == 0) return@collectLatest
            val isAnother = last != null && last != word.id
            last = word.id
            val seen = scroll.value - first
            val starts = word.from - beside - seen
            val ends = word.to + beside - seen - wide
            // One that is wider than the row shows its beginning.
            val by = if (starts < 0) starts else minOf(maxOf(ends, 0), starts)
            if (isAnother) scroll.animateScrollTo(scroll.value + by) else scroll.scrollTo(scroll.value + by)
        }
    }
}

@Composable
internal fun TextUnit.inDp(): Dp = with(LocalDensity.current) { toDp() }

private val AROUND_WORD = Space.space1
private val BESIDE = Space.space4
