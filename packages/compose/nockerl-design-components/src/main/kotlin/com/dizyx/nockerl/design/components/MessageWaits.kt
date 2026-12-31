package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusTarget
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.focused
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import kotlinx.coroutines.delay

/** When a message will be read that somebody has sent while a reply is still being written. */
enum class NockerlWaits(
    /** The word for it, below the message. */
    val label: String,
    /** What a screen reader says for that. */
    internal val said: String,
    /** And about the button that chooses it. */
    internal val does: String,
) {
    /** At once. The reply stops, and a command that runs goes on in the background. */
    NOW("Now", said = "Stops the reply and reads it", does = "stops the reply and reads it"),

    /** As soon as the command that runs is done. The reply goes on with it in mind. */
    NEXT_STEP("Next step", said = "Reads it at the next step", does = "reads it and goes on"),

    /** When the reply is finished. */
    WHEN_DONE("When done", said = "Reads it when done", does = "finishes the reply first"),
    ;

    internal val sign: ImageVector
        get() =
            when (this) {
                NOW -> BoltSign
                NEXT_STEP -> CornerArrowSign
                WHEN_DONE -> ClockSign
            }
}

/**
 * A message that waits, and what somebody can do about it. With "Now" there is nothing left to choose, and nothing is in
 * the way any more.
 *
 * @param until for something else than a reply: the moment that it waits for.
 * @param reason why it takes longer.
 */
internal data class Waiting(
    val waits: NockerlWaits,
    val until: String?,
    val reason: String?,
    val onChange: ((NockerlWaits) -> Unit)?,
    val onTakeBack: (() -> Unit)?,
) {
    private val isOver get() = waits == NockerlWaits.NOW
    private val moment get() = until.unlessOver()?.let { "Waits until $it" }

    /** What only the app knows. Without that, the word says it all. */
    val more get() = listOfNotNull(moment, reason.unlessOver()).joinToString(": ").ifEmpty { null }
    val words get() = with(waits.label)
    val said get() = with(waits.said)
    val hasButtons get() = !isOver && (onChange != null || onTakeBack != null)

    private fun String?.unlessOver() = this?.takeIf { it.isNotEmpty() && !isOver }

    private fun with(word: String) = listOfNotNull(moment ?: word, reason.unlessOver()).joinToString(": ")
}

/**
 * A gray dot, and when it will be read. The dot pulses only for the moment until that has happened.
 *
 * @param text other words for all of it.
 */
@Composable
internal fun WaitsWord(
    message: Waiting,
    text: String?,
) {
    val gray = LocalNockerlColors.current.onCanvasMuted
    val said = text ?: message.said
    val isNews = isNew(message.waits, text ?: message.more)
    Row(
        modifier = Modifier.padding(vertical = LINE_ROOM),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(modifier = Modifier.height(LINE.grown()), contentAlignment = Alignment.Center) {
            NockerlStatusDot(
                color = gray,
                contentDescription = null,
                size = STATUS_DOT.grown(),
                pulse = message.waits == NockerlWaits.NOW,
            )
        }
        Text(
            text = text ?: message.words,
            modifier =
                Modifier.clearAndSetSemantics {
                    contentDescription = said
                    if (isNews) liveRegion = LiveRegionMode.Polite
                },
            style = LineStyle,
            fontWeight = NockerlLabelWeight,
            color = gray,
        )
    }
}

/** Another way, or new words for it, are read out once. Words that go again are no news. */
@Composable
private fun isNew(
    waits: NockerlWaits,
    text: String?,
): Boolean {
    val before = remember { arrayOf<Any?>(waits, text) }
    return remember(waits, text) {
        val isNew = waits != before[0] || (text != null && text != before[1])
        before[0] = waits
        before[1] = text
        isNew
    }
}

/**
 * What there is to choose: the other two ways, and "Take back". They belong together, so all of them go into the next row
 * when one has no room. One that waits for a moment has only one other way, and nobody knows whether that works.
 *
 * In the place of the one that somebody has chosen stands another one after that. So the second tap of a quick one does
 * not count, because it would take the choice back. And the focus of a keyboard stays in its place, because each button
 * belongs to one.
 */
@Composable
internal fun OtherWays(
    message: Waiting,
    rows: RowsLayout,
    focus: MessageFocus,
) {
    val (waits, until) = message
    var counts by remember { mutableStateOf(false) }
    var taps by remember { mutableIntStateOf(0) }
    LaunchedEffect(waits, until, taps) {
        counts = false
        delay(NOT_TWICE)
        counts = true
    }
    if (!message.hasButtons) return
    val button = @Composable { word: String, sign: ImageVector, does: String, choose: () -> Unit ->
        val once = {
            if (counts) {
                counts = false
                taps++
                choose()
            }
        }
        ActionWord(NockerlMessageAction(word, sign, onClick = once), said = "$word: $does")
    }
    InRows(rows, focus.atButtons) {
        message.onChange?.let { choose ->
            for (way in NockerlWaits.entries.filter { it != waits && (until == null || it == NockerlWaits.NOW) }) {
                button(way.label, way.sign, if (until == null) way.does else "tries it right away") { choose(way) }
            }
        }
        message.onTakeBack?.let { button("Take back", UndoSign, "nobody reads it", it) }
    }
}

/**
 * Whoever is at one of the [OtherWays] with the keyboard when they go is at the message after that, and not at the
 * beginning of the page. The keyboard does not stop at a message by itself.
 */
@Stable
internal class MessageFocus {
    private val message = FocusRequester()
    private var isAtButtons = false

    /** Whether the message has it. */
    var isAtMessage by mutableStateOf(false)
        private set

    /** For what is around the buttons. */
    val atButtons: Modifier = Modifier.onFocusChanged { isAtButtons = it.hasFocus }

    /** For what stands behind the words of the message and is as large as the bubble. */
    val atMessage: Modifier =
        Modifier
            .focusRequester(message)
            .onFocusChanged { if (!it.isFocused) isAtMessage = false }
            .focusProperties { canFocus = isAtMessage }
            .semantics { if (isAtMessage) focused = true }
            .focusTarget()

    @Composable
    fun StaysHere(hasButtons: Boolean) {
        // Right now the buttons are still there. After they have gone, nobody says where the focus was.
        val wasAtButtons = isAtButtons
        SideEffect {
            if (wasAtButtons && !hasButtons) {
                isAtButtons = false
                isAtMessage = true
                message.requestFocus()
            }
        }
    }
}

/** So many milliseconds after a change, a tap does not count yet. Whoever taps then has seen what stood there before. */
private const val NOT_TWICE = 500L
