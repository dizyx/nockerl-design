package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerIcon
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerHoverIcon
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.round
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.Radius
import kotlin.math.roundToInt

internal fun String.nameOfFile(): String = substring(lastIndexOfAny(charArrayOf('/', '\\')) + 1)

/**
 * The file above a change. Its folder is gray, and its name is what somebody can touch: a tap opens the file, and holding
 * it copies the whole path. With a mouse the right button copies it, and with a keyboard the menu key.
 *
 * A finger hits more than the name, and nothing gets higher for that. The check behind a name that was copied takes no
 * room either. When the name fills its line, the check lies on its end.
 *
 * @param onOpen without it, the name is no link and has the color of the words. Holding it still copies the path.
 */
@Composable
internal fun DiffPath(
    path: String,
    head: CodeHead,
    modifier: Modifier,
    style: TextStyle,
    onOpen: ((from: NockerlPlace) -> Unit)?,
) {
    val colors = LocalNockerlColors.current
    val name = path.nameOfFile().ifEmpty { path }
    val words =
        remember(path, colors) {
            buildAnnotatedString {
                // On the bar, the plain gray would be hard to read in the dark theme.
                val gray = colors.onCard.copy(alpha = 0.25f).compositeOver(colors.onCardMuted)
                withStyle(SpanStyle(color = gray)) { append(path.removeSuffix(name)) }
                append(name)
            }.withLabels()
        }
    val copying = rememberCopying()
    val touches = remember { MutableInteractionSource() }
    val isUnderMouse by touches.collectIsHoveredAsState()
    val isUnderFinger by touches.collectIsPressedAsState()
    val isTouched = isUnderMouse || isUnderFinger
    val ink =
        when {
            onOpen == null -> colors.onCard
            isTouched -> colors.linkOn(colors.onCard, tone = TOUCHED)
            else -> colors.linkOn(colors.onCard)
        }
    val wash =
        if (isTouched) {
            Modifier.background(
                ink.copy(alpha = WASH),
                RoundedCornerShape(Radius.track),
            )
        } else {
            Modifier
        }
    var lines by remember { mutableStateOf<TextLayoutResult?>(null) }
    val laid = { lines?.takeIf { it.layoutInput.text.text == words.text } }

    // What is above the box belongs to somebody else, like the row that has opened it.
    fun Density.hitAround(name: Rect) = name.atLeast(FINGER.toPx(), top = -head.topOfName.toPx())

    val from = rememberNockerlPlace()
    val open = if (onOpen == null) null else ({ onOpen(from) })
    Layout(
        modifier = modifier,
        content = {
            Spacer(wash.ringForKeys(touches, corner = Radius.track))
            Text(
                text = words,
                modifier = Modifier.clearAndSetSemantics {},
                style = style,
                color = ink,
                inlineContent = labelsIn(words),
                onTextLayout = { lines = it },
            )
            Box { Copied(copying.isDone == true, head, Modifier.height(style.lineInDp())) }
            Spacer(
                Modifier
                    .semantics {
                        text = AnnotatedString(words.said())
                        // It reaches lower than the rest of the head, and is still the first in it.
                        traversalIndex = -1f
                        copying.news?.let { stateDescription = it }
                    }.opensAndCopies(touches, open) { copying.take(path) }
                    // A window grows out of the name, and not out of what a finger can hit.
                    .layout { measurable, zone ->
                        // The least is all of it. When somebody only asks how large it would be, there is no most.
                        val all = Rect(0f, 0f, zone.minWidth.toFloat(), zone.minHeight.toFloat())
                        val at = laid()?.placeOf(name)
                        val here = if (at == null) all else at.translate(-hitAround(at).topLeft)
                        layout(zone.minWidth, zone.minHeight) { measurable.fill(here).place(here.topLeft.round()) }
                    }.nockerlPlace(from),
            )
        },
    ) { (ground, path, check, finger), constraints ->
        val shown = path.measure(constraints)
        val sign = check.measure(Constraints())
        val text = laid()
        val place = text?.placeOf(name) ?: Rect(0f, 0f, shown.width.toFloat(), shown.height.toFloat())
        val beside = BESIDE.toPx()
        val below = Rect(place.left - beside, place.top, place.right + beside, place.bottom)
        val under = ground.fill(below)
        val hit = hitAround(place)
        val zone = finger.fill(hit)
        layout(shown.width, shown.height) {
            under.place(below.topLeft.round())
            shown.place(0, 0)
            val last = text?.run { lineCount - 1 } ?: 0
            val behind = ((text?.getLineRight(last) ?: place.right) + beside).roundToInt()
            val end = if (constraints.hasBoundedWidth) constraints.maxWidth - sign.width else behind
            sign.place(minOf(behind, end), text?.getLineTop(last)?.roundToInt() ?: 0)
            zone.place(hit.topLeft.round())
        }
    }
}

/** Where the [name] at the end of a path stands. When it breaks, it is all of its lines. */
private fun TextLayoutResult.placeOf(name: String): Rect {
    val end = layoutInput.text.length
    return getPathForRange(end - name.length, end).getBounds()
}

/** At least so large in both directions, around the same middle, and never above the [top]. */
private fun Rect.atLeast(
    least: Float,
    top: Float,
): Rect {
    val size = Size(maxOf(width, least), maxOf(height, least))
    return Rect(Offset(center.x - size.width / 2, maxOf(center.y - size.height / 2, top)), size)
}

private fun Measurable.fill(place: Rect) =
    measure(Constraints.fixed(place.width.roundToInt(), place.height.roundToInt()))

/** The check of a copy button, on the ground of the head, so that a long name ends in front of it. */
@Composable
private fun Copied(
    isThere: Boolean,
    head: CodeHead,
    modifier: Modifier,
) = AnimatedVisibility(
    visible = isThere,
    enter = EnterTransition.None,
    exit = fadeOut(tween(NockerlMotionDuration.fastMs)),
) {
    Box(modifier.background(head.ground).padding(start = BESIDE), contentAlignment = Alignment.Center) {
        Icon(
            imageVector = Icons.Filled.Check,
            contentDescription = null,
            modifier = Modifier.size((if (head.isSlim) 14.dp else 16.dp).grownWith(12.sp)),
            tint = LocalNockerlColors.current.accentPrimary,
        )
    }
}

/** What a finger, a mouse, a keyboard and a screen reader can do with the name. */
@Composable
private fun Modifier.opensAndCopies(
    touches: MutableInteractionSource,
    onOpen: (() -> Unit)?,
    onCopy: () -> Unit,
): Modifier {
    val copy by rememberUpdatedState(onCopy)
    val copies = onSecondButton { copy() }
    if (onOpen == null) {
        val haptics = LocalHapticFeedback.current
        return copies
            .semantics {
                onLongClick(COPY) {
                    copy()
                    true
                }
            }.onHold {
                haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                copy()
            }
    }
    return copies
        .onKeyEvent {
            val isMenu = it.key == Key.Menu
            if (isMenu && it.type == KeyEventType.KeyDown && it.nativeKeyEvent.repeatCount == 0) copy()
            isMenu
        }.pointerHoverIcon(PointerIcon.Hand)
        .combinedClickable(
            interactionSource = touches,
            indication = null,
            onClickLabel = "Open the file",
            role = Role.Button,
            onLongClickLabel = COPY,
            onLongClick = { copy() },
            onClick = onOpen,
        )
}

/** The right button of a mouse asks for the same as holding. */
private fun Modifier.onSecondButton(act: () -> Unit): Modifier =
    pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) {
                // Before the name itself hears it, for which every button is a tap.
                val event = awaitPointerEvent(PointerEventPass.Initial)
                if (event.type == PointerEventType.Press && event.buttons.isSecondaryPressed) {
                    event.changes.forEach { it.consume() }
                    act()
                }
            }
        }
    }

/** Only hears that somebody holds it. A tap still reaches the card that all of this is in. */
private fun Modifier.onHold(act: () -> Unit): Modifier =
    pointerInput(Unit) {
        awaitEachGesture {
            val finger = awaitFirstDown(requireUnconsumed = false)
            val goesOn =
                withTimeoutOrNull(viewConfiguration.longPressTimeoutMillis) {
                    awaitEnd(finger)
                    true
                }
            if (goesOn != null) return@awaitEachGesture
            act()
            // Whoever has held something and lets go has not tapped it.
            do {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                event.changes.forEach { it.consume() }
            } while (event.changes.any { it.pressed })
        }
    }

/** Until the [finger] lets go, or goes away to scroll. */
private suspend fun AwaitPointerEventScope.awaitEnd(finger: PointerInputChange) {
    do {
        val now = awaitPointerEvent().changes.firstOrNull { it.id == finger.id }
        val isStill = now != null && (now.position - finger.position).getDistance() < viewConfiguration.touchSlop
    } while (now?.pressed == true && isStill)
}

private const val COPY = "Copy the path"

/** How cyan the name is under a mouse or a finger, and how strong its ground. */
private const val TOUCHED = 0.65f
private const val WASH = 0.16f

/** From the name to the end of its ground, and to the check. */
private val BESIDE = 4.dp

/** What a finger hits at least, in both directions. */
private val FINGER = 44.dp
