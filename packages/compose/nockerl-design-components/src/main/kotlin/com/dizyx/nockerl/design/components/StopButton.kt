package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.delay

/**
 * Stops something, and asks back first. It is small, because it stands in the first row of a card.
 *
 * Whoever taps twice by accident has not stopped anything: a "Yes" in the first moment after the question does not
 * count, and the keyboard is on "No" then.
 *
 * @param about what it stops, for a screen reader.
 * @param isStopping whether it is stopping already. Then there is nothing to tap.
 */
@Composable
internal fun StopButton(
    about: String,
    isStopping: Boolean,
    onStop: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    var asks by remember { mutableStateOf(false) }
    // Only after a tap the keyboard moves along, from the button that is gone to the one that took its place.
    var moves by remember { mutableStateOf(false) }
    val here = remember { FocusRequester() }
    LaunchedEffect(asks) {
        if (moves) here.requestFocus()
        moves = false
    }
    val change = { next: Boolean ->
        moves = true
        asks = next
    }
    when {
        isStopping ->
            Text(
                text = "Stopping",
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                style = SmallStyle,
                color = colors.onCardMuted,
            )

        asks ->
            Question(about, here, onNo = { change(false) }) {
                change(false)
                onStop()
            }

        else -> SmallButton("Stop", said = "Stop $about", Modifier.focusRequester(here), SquareSign) { change(true) }
    }
}

@Composable
private fun Question(
    about: String,
    no: FocusRequester,
    onNo: () -> Unit,
    onYes: () -> Unit,
) {
    var counts by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(TOO_SOON)
        counts = true
    }
    Row(
        modifier =
            Modifier
                .semantics { isTraversalGroup = true }
                .onKeyEvent { pressed ->
                    val isNo = pressed.key == Key.Escape
                    if (isNo && pressed.type == KeyEventType.KeyDown) onNo()
                    isNo
                },
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "Stop?",
            modifier =
                Modifier.clearAndSetSemantics {
                    contentDescription = "Stop $about?"
                    liveRegion = LiveRegionMode.Polite
                },
            style = SmallStyle,
            color = LocalNockerlColors.current.onCard,
        )
        SmallButton("Yes", said = "Yes") { if (counts) onYes() }
        SmallButton("No", said = "No", Modifier.focusRequester(no), onClick = onNo)
    }
}

/**
 * It looks smaller than what a finger hits. Compose makes that 48dp by itself.
 *
 * @param said what a screen reader says instead of the [word].
 */
@Composable
private fun SmallButton(
    word: String,
    said: String,
    modifier: Modifier = Modifier,
    sign: ImageVector? = null,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val shape = RoundedCornerShape(Space.space2)
    Row(
        modifier =
            modifier
                .clip(shape)
                .border(EDGE, colors.cardHairline, shape)
                .semantics { contentDescription = said }
                .clickable(role = Role.Button, onClick = onClick)
                .heightIn(min = 32.dp)
                .padding(horizontal = Space.space2, vertical = Space.space1),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (sign != null) {
            Icon(sign, contentDescription = null, Modifier.size(11.dp.grownWith(12.sp)), tint = colors.onCard)
        }
        Text(
            text = word,
            modifier = Modifier.clearAndSetSemantics {},
            style = SmallStyle,
            fontWeight = FontWeight.Normal,
            color = colors.onCard,
        )
    }
}

private val SmallStyle
    @Composable get() = MaterialTheme.typography.bodySmall.withFullLines()

/** So many milliseconds after the question, a tap still belongs to the one before. */
private const val TOO_SOON = 400L
