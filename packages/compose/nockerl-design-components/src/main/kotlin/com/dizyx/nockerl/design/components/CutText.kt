package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSizeIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space

/**
 * The first lines of a text, and a button below them that shows all of it. The list of facts and the cards for
 * subagents have it inside.
 *
 * It cuts only when the button is there, too. So nothing is hidden without a way to see it.
 *
 * @param lines so many are shown at first.
 * @param about which text it is. A screen reader says it behind the words of the button.
 * @param more the words of the button.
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
    whole: (@Composable () -> Unit)? = null,
) {
    val most = lines.coerceAtLeast(1)
    val all: @Composable () -> Unit = {
        if (whole == null) Words(text, Int.MAX_VALUE, style, color) else Column { whole() }
    }
    if (text.length / SHORT < most) {
        Box(modifier) { all() }
        return
    }
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    // A very long text is not laid out as long as only its beginning can be seen.
    val start = remember(text, most) { if (text.length / LONG < most) text else text.subSequence(0, most * LONG) }
    val layout = remember(isOpen, start.length < text.length) { CutLayout(isOpen, start.length < text.length) }
    Layout(
        contents =
            listOf(
                // Only one of the two is shown. The other one is there to say how high it would be. For a closed text
                // that is one line more, because this tells whether there is anything else.
                { if (isOpen) Unseen { Words(start, most, style, color, it) } else Words(start, most, style, color) },
                { if (isOpen) all() else Unseen { Words(start, most + 1, style, color, it) } },
                {
                    MoreButton(if (isOpen) "Show less" else more, about, isOpen) {
                        if (isOpen) place.willCloseAbove(layout.hidden) else place.willChange()
                        isOpen = !isOpen
                    }
                },
                // This may have room for all of it without a tap. A longer text has not, also on the largest screen.
                { if (!isOpen && whole != null && text.length / WIDE < most) all() },
            ),
        modifier = modifier.then(place.modifier),
        measurePolicy = layout,
    )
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
 * The button stands below the text when that has more lines than are shown at first.
 *
 * @param isPart whether a closed text is only the beginning of all of it. Then there is always more.
 */
private class CutLayout(
    private val isOpen: Boolean,
    private val isPart: Boolean,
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
        hidden = (if (isOpen) long.height else long.heightIn(width)) - short.heightIn(width)
        val isWhole = hidden <= 0 && !isPart
        val text = if (isOpen) long else parts.last().firstOrNull().takeIf { isWhole } ?: short
        if (!isOpen) text.fit(width)
        text.at(0, 0)
        if (isWhole) return IntSize(text.width, text.height)
        more.fit(width).at(0, text.height)
        return IntSize(maxOf(text.width, more.width), text.height + more.height)
    }
}

/**
 * Some words with an arrow, below what they open. What shows a touch reaches a little further than the words, and
 * what feels it further still. None of it takes any room.
 */
@Composable
private fun MoreButton(
    words: String,
    about: String,
    isOpen: Boolean,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    val touches = remember { MutableInteractionSource() }
    val turn by animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
        label = "nockerlCutTextArrow",
    )
    Box(modifier = Modifier.padding(top = AROUND)) {
        Row(
            modifier = Modifier.clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = words,
                style = small.copy(lineHeight = 18.sp).withFullLines(),
                color = colors.onCard,
            )
            Icon(
                imageVector = ChevronSign,
                contentDescription = null,
                modifier = Modifier.size(14.dp.grownWith(12.sp)).rotate(turn),
                tint = colors.onCardMuted,
            )
        }
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .beyond(AROUND)
                    .clip(RoundedCornerShape(Space.space2))
                    .indication(touches, LocalIndication.current),
        )
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .requiredSizeIn(minWidth = 48.dp, minHeight = 48.dp)
                    .semantics {
                        contentDescription = "$words: $about"
                        stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    }.clickable(interactionSource = touches, indication = null, role = Role.Button, onClick = onClick),
        )
    }
}

private val AROUND = 4.dp

/** A text with fewer letters for each line than this is not cut, and needs no button. */
private const val SHORT = 8

/** So many letters never fit into one line of a card. */
private const val WIDE = 300

/** The same for a text that may stand anywhere, and may have letters that nobody sees. */
private const val LONG = 2_000
