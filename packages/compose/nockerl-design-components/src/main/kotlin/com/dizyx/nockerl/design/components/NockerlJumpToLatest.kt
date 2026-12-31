package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * The round button that floats above a chat and leads back to the newest message. It has the thick cyan edge of everything
 * that floats, and the number of new messages at its corner.
 *
 * Where it stands and when it shows is up to the app: above the lower end of the chat, as long as somebody has scrolled
 * away from there. It comes up from the chat, and goes back down into it.
 *
 * ```
 * Box {
 *     LazyColumn(state = chat, reverseLayout = true) { items(messages) { Message(it) } }
 *     NockerlJumpToLatest(
 *         onClick = { scope.launch { chat.animateScrollToItem(0) } },
 *         modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 16.dp),
 *         visible = chat.canScrollBackward,
 *         count = 3,
 *     )
 * }
 * ```
 *
 * @param onClick leads there.
 * @param modifier where it stands. It is 48 wide and high.
 * @param visible `false` at the end of the chat. Then nothing is there, and a finger reaches what is behind it.
 * @param count how many new messages there are. Above 99 it shows "99+", and at 0 nothing.
 * @param contentDescription what a screen reader says: "Jump to latest", and with a [count] how many are new.
 */
@Composable
fun NockerlJumpToLatest(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    visible: Boolean = true,
    count: Int = 0,
    contentDescription: String = jumpToLatest(count),
) {
    val lift = with(LocalDensity.current) { Space.space2.roundToPx() }
    val moves = tween<IntOffset>(SMALL_WINDOW.durationMillis, easing = SMALL_WINDOW.easing)
    val high = Space.space4.grownWith(COUNT_LETTERS)
    // What fades has room for its shadow and its number. Nothing around it notices that.
    val around = WINDOW_SHADOW + high - Space.space4
    AnimatedVisibility(
        visible = visible,
        modifier = modifier.beyond(around),
        enter = fadeIn(SMALL_WINDOW) + scaleIn(SMALL_WINDOW, SMALLER) + slideInVertically(moves) { lift },
        exit = fadeOut(SMALL_WINDOW) + scaleOut(SMALL_WINDOW, SMALLER) + slideOutVertically(moves) { lift },
        label = "jump to latest",
    ) {
        Box(modifier = Modifier.padding(around)) {
            LeadsToLatest(contentDescription, isThere = visible, onClick)
            if (count > 0) NewMessages(count, high, Modifier.align(Alignment.TopEnd))
        }
    }
}

/** What a screen reader says for it, when the app has no words of its own. */
internal fun jumpToLatest(count: Int): String =
    when {
        count > 1 -> "Jump to latest, $count new messages"
        count == 1 -> "Jump to latest, 1 new message"
        else -> "Jump to latest"
    }

@Composable
private fun LeadsToLatest(
    name: String,
    isThere: Boolean,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    // While it goes, a finger reaches what is behind it. A button that is only off would still hold it back.
    val leads =
        if (isThere) {
            Modifier
                .semantics { contentDescription = name }
                .clickable(touches, LocalIndication.current, role = Role.Button, onClick = onClick)
        } else {
            Modifier.clearAndSetSemantics {}
        }
    Box(
        modifier =
            Modifier
                .size(LARGE)
                .ringForKeys(touches, corner = LARGE / 2)
                .nockerlHardShadow(NockerlElevation.Level3, CircleShape)
                .clip(CircleShape)
                .background(colors.chromeSurface)
                .then(leads)
                .border(NockerlFloatingBorderWidth, colors.accentPrimary, CircleShape)
                .nockerlLitSurface(CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        Icon(ArrowDownSign, contentDescription = null, Modifier.size(22.dp), tint = colors.accentPrimary)
    }
}

/** It hangs over the corner of the button. With larger letters it grows away from there, so the arrow stays free. */
@Composable
private fun NewMessages(
    count: Int,
    high: Dp,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    Box(
        modifier =
            modifier
                .offset(BEYOND, Space.space4 - high - BEYOND)
                .height(high)
                .widthIn(min = high)
                // Its edge lies below it. Drawn on top of it, a trace of the blue would stay around the edge.
                .background(colors.chromeSurface, NockerlPillShape)
                .padding(1.dp)
                .background(colors.dotUnread, NockerlPillShape)
                .padding(horizontal = Space.space1)
                .clearAndSetSemantics {},
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = nockerlBadgeCountText(count),
            style =
                MaterialTheme.typography.labelSmall
                    .copy(fontSize = COUNT_LETTERS, lineHeight = 14.sp, fontWeight = NockerlLabelWeight)
                    .withFullLines(),
            color = colors.onAccent,
            softWrap = false,
        )
    }
}

private val LARGE = Space.space12

/** The letters of the number. */
private val COUNT_LETTERS = 10.sp

/** So far the number reaches beyond the edge of the button. */
private val BEYOND = 0.5.dp

/** How much smaller it is in the moment when it comes. */
private const val SMALLER = 0.8f
