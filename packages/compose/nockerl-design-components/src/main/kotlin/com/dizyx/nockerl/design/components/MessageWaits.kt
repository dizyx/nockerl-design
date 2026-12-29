package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.FlowRow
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
import com.dizyx.nockerl.design.tokens.Space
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
 * A gray dot, and when it will be read. The dot pulses only for the moment until that has happened.
 *
 * @param text other words for it, like the reason why "Now" is not possible.
 */
@Composable
internal fun WaitsWord(
    waits: NockerlWaits,
    text: String?,
) {
    val gray = LocalNockerlColors.current.onCanvasMuted
    val said = text ?: waits.said
    val isNews = isNew(waits, text)
    Row(
        modifier = Modifier.padding(vertical = LINE_ROOM),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(modifier = Modifier.height(LINE.grown()), contentAlignment = Alignment.Center) {
            NockerlStatusDot(
                color = gray,
                contentDescription = null,
                size = STATUS_DOT.grown(),
                pulse = waits == NockerlWaits.NOW,
            )
        }
        Text(
            text = text ?: waits.label,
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
 * The other two ways, as long as there is still something to choose. They belong together, so both go into the next row
 * when one of them has no room.
 *
 * In the place of the one that somebody has chosen stands another one after that. So the second tap of a quick one does
 * not count, because it would take the choice back. And the focus of a keyboard stays in its place, because each button
 * belongs to one.
 */
@Composable
internal fun OtherWays(
    waits: NockerlWaits,
    onWaitsChange: (NockerlWaits) -> Unit,
    side: Alignment.Horizontal,
    focus: MessageFocus,
) {
    var counts by remember { mutableStateOf(false) }
    var taps by remember { mutableIntStateOf(0) }
    LaunchedEffect(waits, taps) {
        counts = false
        delay(NOT_TWICE)
        counts = true
    }
    if (waits == NockerlWaits.NOW) return
    FlowRow(
        modifier = focus.atButtons,
        horizontalArrangement = Arrangement.spacedBy(Space.space4, side),
        verticalArrangement = Arrangement.spacedBy(Space.space2),
    ) {
        for (other in NockerlWaits.entries.filter { it != waits }) {
            val choose = {
                if (counts) {
                    counts = false
                    taps++
                    onWaitsChange(other)
                }
            }
            ActionWord(
                action = NockerlMessageAction(other.label, other.sign, onClick = choose),
                said = "${other.label}: ${other.does}",
            )
        }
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
