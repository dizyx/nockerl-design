package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.MutableIntState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/**
 * The first lines of a text, and a button below them that shows all of it. The list of facts and the cards for
 * subagents have it inside.
 *
 * It cuts only when there is a button, too. So nothing is hidden without a way to see it.
 *
 * @param lines so many are shown at first.
 * @param about which text it is. A screen reader says it behind the words of the button.
 * @param more the words of the button.
 * @param moreOf the words of the button when it should say how many lines there are, as one sees them. The number of a
 *   text that is far too long for a card is not known.
 * @param isQuiet for a place with little room. The text itself is the button there, and "Show less" stands below it
 *   when it is open.
 * @param whole all of it as the app shows it, for example with lists and code. It stands there instead of the text as
 *   soon as nothing is cut off.
 * @param corner what stands in its top corner, like the button that copies. A short text goes around it. A long one is
 *   narrower, so that no word moves when it opens. In a quiet place it is only there while the text is open, so a short
 *   text has none.
 */
@Composable
internal fun CutText(
    text: AnnotatedString,
    lines: Int,
    about: String,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
    more: String = "Show all",
    moreOf: ((Int) -> String)? = null,
    isQuiet: Boolean = false,
    whole: (@Composable () -> Unit)? = null,
    corner: (@Composable () -> Unit)? = null,
) {
    val most = lines.coerceAtLeast(1)
    val reach = moreButtonReach()
    val all: @Composable (Modifier, onTapBelow: () -> Unit) -> Unit = { here, press ->
        if (whole == null) {
            WordsToMark(reach, press) { Words(text, Int.MAX_VALUE, style, color, here) }
        } else {
            Column(here) { whole() }
        }
    }
    val hasFewLetters = text.length / SHORT < most
    if (hasFewLetters && (moreOf == null || text.count { it == '\n' } < most)) {
        Box(modifier) { if (corner == null || isQuiet) all(Modifier) {} else WordsAround(text, style, color, corner) }
        return
    }
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(isOpen, place)
    val isThere = isOpen || unfolding.isSeen
    // A very long text is not laid out as long as only its beginning can be seen.
    val start = remember(text, most) { if (text.length / LONG < most) text else text.subSequence(0, most * LONG) }
    val isPart = start.length < text.length
    val isCounted = moreOf != null && !isPart
    val count = remember { mutableIntStateOf(0) }
    val beside = if (corner == null) 0.dp else besideCorner()
    val line = style.lineInDp()
    val layout =
        remember(isThere, isPart, isQuiet, isCounted, most, unfolding, beside, line) {
            CutLayout(isThere, isPart, isQuiet, if (isCounted) most else null, count, unfolding, beside, line)
        }
    val keyboard = rememberComesAlong(isThere)
    val toggle = {
        // Only then the button is another one than before.
        keyboard.comes = isQuiet
        isOpen = !isOpen
    }
    Layout(
        contents =
            listOf(
                // Only one of the two is shown. The other one is there to say how high it would be. For a closed text
                // that is one line more, because this tells whether there is anything else.
                {
                    if (isThere) {
                        Unseen { Words(start, most, style, color, it) }
                    } else {
                        WordsToMark(reach, toggle) { Words(start, most, style, color) }
                    }
                },
                {
                    val unseen = if (isCounted) Int.MAX_VALUE else most + 1
                    if (isThere) all(unfolding.clip(), toggle) else Unseen { Words(start, unseen, style, color, it) }
                },
                {
                    val here = Modifier.focusRequester(keyboard.here)
                    val opens = moreOf?.takeIf { count.intValue > most }?.invoke(count.intValue) ?: more
                    if (isQuiet && !isThere) {
                        WordsButton(remember(start) { start.said() }, isOpen = false, here, does = opens, toggle)
                    } else {
                        // Below a quiet text it is only there to close it, and goes away together with the rest.
                        val words = if (isOpen || isQuiet) "Show less" else opens
                        val seen = if (isQuiet) Modifier.graphicsLayer { alpha = unfolding.part } else Modifier
                        Box(seen) { MoreButton(words, "$words: $about", isOpen, here, onClick = toggle) }
                    }
                },
                // This may have room for all of it without a tap. A longer text has not, also on the largest screen.
                {
                    if (!isThere && text.length / WIDE < most) {
                        if (corner != null && !isQuiet) {
                            WordsAround(text, style, color)
                        } else if (whole != null) {
                            all(Modifier) {}
                        }
                    }
                },
                {
                    if (corner != null && (isThere || !isQuiet)) {
                        Box(if (isQuiet) Modifier.graphicsLayer { alpha = unfolding.part } else Modifier) { corner() }
                    }
                },
            ),
        modifier = modifier.then(place.modifier),
        measurePolicy = layout,
    )
}

/** Brings the keyboard along, when a tap puts another button into the place of the one that it was on. */
private class ComesAlong {
    val here = FocusRequester()
    var comes = false
}

@Composable
private fun rememberComesAlong(isThere: Boolean): ComesAlong {
    val keyboard = remember { ComesAlong() }
    LaunchedEffect(isThere) {
        if (keyboard.comes) keyboard.here.requestFocus()
        keyboard.comes = false
    }
    return keyboard
}

@Composable
private fun Words(
    text: AnnotatedString,
    lines: Int,
    style: TextStyle,
    color: Color,
    modifier: Modifier = Modifier,
) {
    TextWithCode(text, modifier.sayingLabels(text), style, color, labelsIn(text), maxLines = lines)
}

/** For something that is only measured. Nobody can select it, and a screen reader doesn't know it. */
@Composable
private fun Unseen(content: @Composable (Modifier) -> Unit) {
    DisableSelection { content(Modifier.clearAndSetSemantics {}) }
}

/**
 * The button stands below the text when that has more lines than are shown at first. A quiet one lies over them.
 *
 * @param isPart whether a closed text is only the beginning of all of it. Then there is always more.
 * @param most so many lines are shown at first, when somebody wants to know the [count] of all of them.
 * @param beside so much narrower the text is, because something stands in its corner, in the middle of its first [line].
 */
private class CutLayout(
    private val isThere: Boolean,
    private val isPart: Boolean,
    private val isQuiet: Boolean,
    private val most: Int?,
    private val count: MutableIntState,
    private val unfolding: Unfolding,
    private val beside: Dp,
    private val line: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (short, long, more, whole, corner) = parts.map { it.firstOrNull() }
        if (short == null || long == null || more == null) return IntSize.Zero
        // Nothing stands in the corner of a quiet text that has room for all of its words.
        if (isQuiet && !isThere && !isPart && long.heightIn(width) <= short.heightIn(width)) {
            if (long.isReal) unfolding.rest = 0
            val all = (whole ?: short).fit(width)
            all.at(0, 0)
            return IntSize(all.width, all.height)
        }
        val room = width.without(beside.roundToPx())
        // What an app shows by itself may not be able to say beforehand how high it will be. So it is only asked for
        // that when somebody asks this one, too.
        if (isThere) long.fit(room)
        val (cut, uncut) = short.heightIn(room) to if (isThere) long.height else long.heightIn(room)
        val rest = maxOf(0, uncut - cut)
        if (long.isReal) {
            unfolding.rest = rest
            if (most != null) count.intValue = if (rest > 0) (uncut * most / cut.toFloat()).roundToInt() else 0
        }
        val isWhole = rest == 0 && !isPart
        val text = if (isThere) long else whole.takeIf { isWhole } ?: short
        // In all of the room there is some behind a short line, too. Otherwise the three dots take the place of its last letter.
        if (!isThere) {
            when {
                text == whole -> text.fit(width)
                most != null && !isWhole -> text.across(room)
                else -> text.fit(room)
            }
        }
        text.at(0, 0)
        val wide =
            when {
                corner == null || text == whole -> text.width
                width == Constraints.Infinity -> text.width + beside.roundToPx()
                else -> width
            }
        if (corner != null) putAtCorner(corner.fit(Constraints.Infinity), wide, line)
        val alone = IntSize(wide, text.height)
        if (isWhole) return alone
        if (isQuiet && !isThere) {
            more.fill(alone).at(0, 0)
            return alone
        }
        val end = if (isThere) text.height - unfolding.hidden(rest) else text.height
        more.fit(width).at(0, end)
        if (isQuiet && more.isReal) unfolding.button = more.height
        val button = if (isQuiet) (more.height * unfolding.part).roundToInt() else more.height
        return IntSize(maxOf(wide, more.width), end + button)
    }
}

/** A text with fewer letters for each line than this is not cut, and needs no button. */
private const val SHORT = 8

/** So many letters never fit into one line of a card. */
private const val WIDE = 300

/** The same for a text that may stand anywhere, and may have letters that nobody sees. */
private const val LONG = 2_000
