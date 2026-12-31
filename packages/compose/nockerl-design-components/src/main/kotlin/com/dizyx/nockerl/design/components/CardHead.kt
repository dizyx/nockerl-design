package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * The row at the top of the cards for a tool, for thinking and for a subagent: a tile, a title with labels, a
 * second line, and how it is doing.
 *
 * A label that has no room behind the title goes below it. When there is very little room for the words, what
 * is at the right goes below them.
 *
 * @param behind lies below everything and is as large as the row: the button.
 * @param title the title, and each label behind it.
 * @param second another line below them, or nothing.
 * @param end what is at the right.
 * @param endOfNarrow the same with less in it, for a card that is narrow.
 */
@Composable
internal fun CardHead(
    behind: @Composable () -> Unit,
    tile: @Composable () -> Unit,
    title: @Composable () -> Unit,
    second: @Composable () -> Unit,
    end: @Composable () -> Unit,
    kind: HeadKind = HeadKind.BUTTON,
    endOfNarrow: (@Composable () -> Unit)? = null,
) {
    val least = kind.least.grownWith(LETTERS)
    Layout(
        contents = listOf(behind, tile, title, second, end, endOfNarrow ?: {}),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(least, kind) { HeadLayout(least, kind) },
    )
}

/** What the row at the top of a card is for. */
internal enum class HeadKind(
    /** With less room than this for the words, what is at the right goes below them. */
    val least: Dp,
    /** So high it is at least. */
    val height: Dp,
    /** Between the words and what went below them. */
    val gap: Dp,
) {
    /** The whole row opens the card, so it is as high as a finger needs. */
    BUTTON(least = Space.space16, height = 48.dp, gap = Space.space1),

    /** The title of a card that is always open. It is a sentence, and nothing in the row is ever cut off. */
    TITLE(least = 200.dp, height = Space.space10, gap = GAP),
}

/** On a card that is less than 480 wide there is no room to say something twice. The head is inside of the edge of the card. */
private val NARROW = 480.dp - EDGE * 2
private const val END_OF_NARROW = 5

private class HeadLayout(
    private val least: Dp,
    private val kind: HeadKind,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (behind, tile, title, second, end) = parts
        // On a narrow card a word that its sign says already leaves its room to the words at the left.
        val shown = parts[END_OF_NARROW].takeIf { it.isNotEmpty() && width < NARROW.roundToPx() } ?: end
        val side = Space.space3.roundToPx()
        val gap = GAP.roundToPx()
        val inner = width.without(2 * side)
        val sign = tile.single().fit(inner)
        val besideSign = inner.without(sign.width + gap)
        // What goes below a title keeps to its left edge, and below the name of a tool it stands at the right.
        val isTitle = kind == HeadKind.TITLE
        val right = shown.single().fit(if (isTitle) besideSign else inner)
        val beside = if (right.width == 0) besideSign else besideSign.without(gap + right.width)
        val isBelow = right.width > 0 && beside < least.roundToPx()
        val room = if (isBelow) besideSign else beside

        val betweenLabels = Space.space2.roundToPx()
        val betweenRows = Space.space05.roundToPx()
        val rows = inRows(title.map { it.fit(room) }, room, betweenLabels) + second.map { listOf(it.fit(room)) }
        val wordsWide = rows.maxOf { row -> row.sumOf { it.width } + betweenLabels * (row.size - 1) }
        val wordsHigh = rows.sumOf { row -> row.maxOf { it.height } } + betweenRows * (rows.size - 1)
        // As wide as it would like to be, everything stands in one row.
        val needed = 2 * side + sign.width + gap + maxOf(wordsWide, least.roundToPx()) + gap + right.width

        val first = maxOf(sign.height, wordsHigh, if (isBelow) 0 else right.height)
        val content = if (isBelow) first + kind.gap.roundToPx() + right.height else first
        val all =
            IntSize(
                width = if (width == Constraints.Infinity) needed else width,
                height = maxOf(kind.height.roundToPx(), content + 2 * Space.space2.roundToPx()),
            )
        val top = (all.height - content) / 2
        val rightAt = if (isBelow) content - right.height else (first - right.height) / 2
        for (part in behind) part.fill(all).at(0, 0)
        sign.at(side, top + (first - sign.height) / 2)
        right.at(if (isBelow && isTitle) side + sign.width + gap else all.width - side - right.width, top + rightAt)
        var y = top + (first - wordsHigh) / 2
        for (row in rows) {
            val high = row.maxOf { it.height }
            var x = side + sign.width + gap
            for (part in row) {
                part.at(x, y + (high - part.height) / 2)
                x += part.width + betweenLabels
            }
            y += high + betweenRows
        }
        return all
    }
}

/** The round sign at the start of the row. It is gray, so that the only color in the row says how something is doing. */
@Composable
internal fun CardTile(icon: ImageVector) {
    val colors = LocalNockerlColors.current
    Box(
        modifier =
            Modifier
                .size(24.dp.grownWith(LETTERS))
                .nockerlHardShadow(elevation = NockerlElevation.Level1, shape = CircleShape)
                .background(colors.cardSurface3, CircleShape)
                .nockerlLitSurface(shape = CircleShape, highlight = Color.White.copy(alpha = 0.28f)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(14.dp.grownWith(LETTERS)),
            tint = colors.onCard,
        )
    }
}

/**
 * What a card is about, in one sentence for a screen reader. It lies behind the words.
 *
 * @param isNews whether a screen reader says it at once, because it needs attention now.
 */
@Composable
internal fun CardSentence(
    said: String,
    isNews: Boolean,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier =
            modifier.semantics {
                contentDescription = said
                if (isNews) liveRegion = LiveRegionMode.Polite
            },
    )
}

/**
 * The whole row for a screen reader, in one sentence, and for a finger, when the card can be opened. It lies
 * behind the words. So a link in them works by itself.
 *
 * @param isNews whether a screen reader says it at once, because it needs attention now.
 */
@Composable
internal fun CardButton(
    said: String,
    isNews: Boolean,
    isOpen: Boolean,
    canOpen: Boolean,
    onToggle: () -> Unit,
) {
    val button =
        if (canOpen) {
            Modifier
                .semantics { stateDescription = if (isOpen) "Expanded" else "Collapsed" }
                .clickable(role = Role.Button, onClick = onToggle)
        } else {
            Modifier
        }
    CardSentence(said, isNews, button)
}

/**
 * How it is doing, and the arrow. The room of the arrow stays when there is none, so that what is beside it
 * stands in one column in all cards.
 *
 * @param canOpen is asked when the arrow is drawn, because only then it is known what has no room in the row.
 */
@Composable
internal fun CardEnd(
    isOpen: Boolean,
    canOpen: () -> Boolean,
    status: @Composable RowScope.() -> Unit,
) {
    val turn by arrowTurn(isOpen)
    Row(
        modifier = Modifier.clearAndSetSemantics {},
        horizontalArrangement = Arrangement.spacedBy(GAP),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        status()
        Icon(
            imageVector = ChevronSign,
            contentDescription = null,
            modifier =
                Modifier
                    .size(16.dp.grownWith(LETTERS))
                    .drawWithContent { if (canOpen()) drawContent() }
                    .rotate(turn),
            tint = LocalNockerlColors.current.onCardMuted,
        )
    }
}

private val LETTERS = 12.sp

/** An arrow points down, and up when something is open. */
@Composable
internal fun arrowTurn(isOpen: Boolean): State<Float> =
    animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "nockerlCardArrow",
    )

/** Between the tile, the words, how it is doing, and the arrow. */
private val GAP = 10.dp
