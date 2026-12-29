package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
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
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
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
    NOW("Now", said = "Reads it now", does = "stops the reply and reads it"),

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

/** A gray dot, and when it will be read. The dot pulses only for the moment until that has happened. */
@Composable
internal fun WaitsWord(waits: NockerlWaits) {
    val gray = LocalNockerlColors.current.onCanvasMuted
    val isNews = isNews(waits, isWorthHearing = true)
    Row(
        modifier = Modifier.padding(vertical = LINE_ROOM),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(modifier = Modifier.height(LINE.grown()), contentAlignment = Alignment.Center) {
            NockerlStatusDot(
                gray,
                contentDescription = null,
                size = STATUS_DOT.grown(),
                pulse =
                    waits == NockerlWaits.NOW,
            )
        }
        Text(
            text = waits.label,
            modifier =
                Modifier.clearAndSetSemantics {
                    contentDescription = waits.said
                    if (isNews) liveRegion = LiveRegionMode.Polite
                },
            style = LineStyle,
            fontWeight = NockerlLabelWeight,
            color = gray,
        )
    }
}

/**
 * The other two ways, as long as there is still something to choose.
 *
 * In the place of the one that somebody has chosen stands another one after that. So the second tap of a quick one does
 * not count, because it would take the choice back. And whoever has chosen with the keyboard is at the first of them
 * then, or at the [message], when none is left.
 */
@Composable
internal fun OtherWays(
    waits: NockerlWaits,
    onWaitsChange: (NockerlWaits) -> Unit,
    message: MessageFocus,
) {
    val first = remember { FocusRequester() }
    val input = LocalInputModeManager.current
    var taps by remember { mutableIntStateOf(0) }
    var counts by remember { mutableStateOf(true) }
    var moves by remember { mutableStateOf(false) }
    LaunchedEffect(taps) {
        delay(TOO_SOON)
        counts = true
    }
    LaunchedEffect(waits) {
        if (moves && waits == NockerlWaits.NOW) message.give()
        if (moves && waits != NockerlWaits.NOW) first.requestFocus()
        moves = false
    }
    if (waits == NockerlWaits.NOW) return
    NockerlWaits.entries.filter { it != waits }.forEachIndexed { i, other ->
        key(other) {
            val choose = {
                if (counts) {
                    counts = false
                    taps++
                    moves = input.inputMode == InputMode.Keyboard
                    onWaitsChange(other)
                }
            }
            ActionWord(
                action = NockerlMessageAction(other.label, other.sign, onClick = choose),
                said = "${other.label}: ${other.does}",
                modifier = if (i == 0) Modifier.focusRequester(first) else Modifier,
            )
        }
    }
}

/** A message gets the focus of a button below it that is gone. The keyboard does not stop at a message by itself. */
@Stable
internal class MessageFocus {
    private val here = FocusRequester()
    private var isGiven = false

    fun give() {
        isGiven = true
        here.requestFocus()
    }

    val target: Modifier =
        Modifier
            .focusRequester(here)
            .onFocusChanged { if (!it.isFocused) isGiven = false }
            .focusProperties { canFocus = isGiven }
            .focusTarget()
}

/** So many milliseconds after a choice, a tap still belongs to that. */
private const val TOO_SOON = 400L
