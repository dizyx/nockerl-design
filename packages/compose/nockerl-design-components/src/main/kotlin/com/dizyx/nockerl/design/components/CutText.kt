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
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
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
) {
    val most = lines.coerceAtLeast(1)
    val all: @Composable () -> Unit = {
        if (whole == null) Words(text, Int.MAX_VALUE, style, color) else Column { whole() }
    }
    val hasFewLetters = text.length / SHORT < most
    if (hasFewLetters && (moreOf == null || text.count { it == '\n' } < most)) {
        Box(modifier) { all() }
        return
    }
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    // A very long text is not laid out as long as only its beginning can be seen.
    val start = remember(text, most) { if (text.length / LONG < most) text else text.subSequence(0, most * LONG) }
    val isPart = start.length < text.length
    val isCounted = moreOf != null && !isPart
    val count = remember { mutableIntStateOf(0) }
    val layout =
        remember(isOpen, isPart, isQuiet, isCounted, most) {
            CutLayout(isOpen, isPart, isQuiet, if (isCounted) most else null, count)
        }
    val keyboard = rememberComesAlong(isOpen)
    val toggle = {
        if (isOpen) place.willCloseAbove(layout.hidden) else place.willChange()
        // Only then the button is another one than before.
        keyboard.comes = isQuiet
        isOpen = !isOpen
    }
    Layout(
        contents =
            listOf(
                // Only one of the two is shown. The other one is there to say how high it would be. For a closed text
                // that is one line more, because this tells whether there is anything else.
                { if (isOpen) Unseen { Words(start, most, style, color, it) } else Words(start, most, style, color) },
                {
                    val unseen = if (isCounted) Int.MAX_VALUE else most + 1
                    if (isOpen) all() else Unseen { Words(start, unseen, style, color, it) }
                },
                {
                    val here = Modifier.focusRequester(keyboard.here)
                    val opens = moreOf?.takeIf { count.intValue > most }?.invoke(count.intValue) ?: more
                    if (isQuiet && !isOpen) {
                        WordsButton(remember(start) { start.said() }, isOpen = false, here, does = opens, toggle)
                    } else {
                        val words = if (isOpen) "Show less" else opens
                        MoreButton(words, "$words: $about", isOpen, here, toggle)
                    }
                },
                // This may have room for all of it without a tap. A longer text has not, also on the largest screen.
                { if (!isOpen && whole != null && text.length / WIDE < most) all() },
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
private fun rememberComesAlong(isOpen: Boolean): ComesAlong {
    val keyboard = remember { ComesAlong() }
    LaunchedEffect(isOpen) {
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
 */
private class CutLayout(
    private val isOpen: Boolean,
    private val isPart: Boolean,
    private val isQuiet: Boolean,
    private val most: Int?,
    private val count: MutableIntState,
) : ArrangedLayout() {
    /** How much higher an open text is than a closed one, in pixels. */
    var hidden = 0
        private set

    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (short, long, more) = parts.map { it.firstOrNull() }
        if (short == null || long == null || more == null) return IntSize.Zero
        // What an app shows by itself may not be able to say beforehand how high it will be. So it is only asked for
        // that when somebody asks this one, too.
        if (isOpen) long.fit(width)
        val (cut, uncut) = short.heightIn(width) to if (isOpen) long.height else long.heightIn(width)
        hidden = uncut - cut
        if (most != null &&
            long.isReal
        ) {
            count.intValue = if (hidden > 0) (uncut * most / cut.toFloat()).roundToInt() else 0
        }
        val isWhole = hidden <= 0 && !isPart
        val text = if (isOpen) long else parts.last().firstOrNull().takeIf { isWhole } ?: short
        // In all of the room there is some behind a short line, too. Otherwise the three dots take the place of its last letter.
        if (!isOpen) {
            if (most != null && !isWhole) {
                text.across(width)
            } else {
                text.fit(width)
            }
        }
        text.at(0, 0)
        val alone = IntSize(text.width, text.height)
        if (isWhole) return alone
        if (isQuiet && !isOpen) {
            more.fill(alone).at(0, 0)
            return alone
        }
        more.fit(width).at(0, text.height)
        return IntSize(maxOf(text.width, more.width), text.height + more.height)
    }
}

/** A text with fewer letters for each line than this is not cut, and needs no button. */
private const val SHORT = 8

/** So many letters never fit into one line of a card. */
private const val WIDE = 300

/** The same for a text that may stand anywhere, and may have letters that nobody sees. */
private const val LONG = 2_000
