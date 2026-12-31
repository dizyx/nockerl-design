package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalAccessibilityManager
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.abs

/** Which one of many values somebody points at, and the peak that the line has around it. */
@Stable
internal class Pointed {
    /** The one below a mouse or a finger. */
    private var over by mutableStateOf<Int?>(null)

    /** The one that the keyboard is on. */
    var on by mutableStateOf<Int?>(null)
        private set

    val chosen: Int? get() = over ?: on

    /** The finger has gone. What it has pointed at still stands there for a while, so that it can be read. */
    private var isLeft by mutableStateOf(false)
    private var place: Offset? = null
    private var isPressed = false

    private val placeOfPeak = Animatable(0f)
    private val highOfPeak = Animatable(0f)

    /** Which one the peak stands around, and on its way everything between two of them. */
    val at: Float get() = placeOfPeak.value

    /** How high the peak is, in dp. */
    val high: Float get() = highOfPeak.value

    /** @param i which one. Between two that are far from each other there is none. */
    fun pointsAt(i: Int?) {
        over = i
        isLeft = false
        place = null
    }

    fun leaves() {
        over = null
        isLeft = false
    }

    fun leavesLater() {
        isLeft = over != null
    }

    fun hasKeyboard(
        isIt: Boolean,
        last: Int,
    ) {
        on = if (isIt) on ?: last else null
        isPressed = false
    }

    /**
     * What a key does: the arrows go from one to the next, Home and End to the first and the last one, and Enter opens the
     * one where the keyboard is.
     */
    fun hears(
        event: KeyEvent,
        last: Int,
        onOpen: ((Int) -> Unit)?,
    ): Boolean {
        if (event.isAltPressed || event.isCtrlPressed || event.isMetaPressed) return false
        val from = minOf(chosen ?: last, last)
        val to =
            when (event.key) {
                Key.DirectionLeft -> from - 1
                Key.DirectionRight -> from + 1
                Key.MoveHome -> 0
                Key.MoveEnd -> last
                else -> null
            }
        val isDown = event.type == KeyEventType.KeyDown
        if (to != null) {
            if (isDown) {
                leaves()
                on = to.coerceIn(0, last)
            }
            return true
        }
        if (onOpen == null || event.key !in Presses) return false
        // It opens when the key comes up again. Otherwise that would press something in what has just opened.
        if (!isDown && isPressed) onOpen(from)
        isPressed = isDown
        return true
    }

    /** The line rises around the one that somebody points at, goes with him to the next, and sinks where it was. */
    @Composable
    fun Rises(highs: List<Float>) {
        val i = chosen?.coerceAtMost(highs.lastIndex)
        val to = i?.let(highs::get)
        LaunchedEffect(i, to) {
            coroutineScope {
                if (i != null && highOfPeak.value <= 0) placeOfPeak.snapTo(i.toFloat())
                if (i != null) launch { placeOfPeak.animateTo(i.toFloat(), RISES) }
                highOfPeak.animateTo(to ?: 0f, RISES)
            }
        }
        GoesInTime()
    }

    /** What stands there for whoever has pointed at something goes a while after the finger. */
    @Composable
    fun GoesInTime() {
        if (!isLeft) return
        val accessibility = LocalAccessibilityManager.current
        LaunchedEffect(Unit) {
            delay(accessibility?.calculateRecommendedTimeoutMillis(STANDS, containsText = true) ?: STANDS)
            leaves()
        }
    }

    /** It also goes as soon as the page scrolls. */
    fun goesWithPage(): Modifier =
        if (!isLeft) {
            Modifier
        } else {
            Modifier.onGloballyPositioned {
                val now = it.positionInWindow()
                if (place != null && place != now) leaves()
                place = now
            }
        }
}

/** A chart with values that somebody can point at. Every number here is in dp. */
internal interface CanBePointedAt {
    /** The number of the last one. */
    val lastOne: Int

    /** Which one somebody means who points at this place. */
    fun closestTo(
        x: Float,
        wide: Float,
        high: Float,
    ): Int?

    /** Whether there are words for one of them. In a card, there may be no room for any. */
    fun saysSomething(
        wide: Float,
        high: Float,
    ): Boolean
}

/** Somebody can point at each value of a chart: with a finger that slides sideways, with a mouse, or with the arrow keys. */
@Composable
internal fun Modifier.pointedAt(
    pointed: Pointed,
    plan: CanBePointedAt,
    onOpen: ((Int) -> Unit)?,
): Modifier {
    val now by rememberUpdatedState(plan)
    val opens by rememberUpdatedState(onOpen)

    fun PointerInputScope.closestTo(x: Float): Int? {
        val (wide, high) = size.width / density to size.height / density
        return if (opens != null || now.saysSomething(wide, high)) now.closestTo(x / density, wide, high) else null
    }
    return this
        .then(pointed.goesWithPage())
        .pointerInput(pointed) {
            awaitPointerEventScope { mouse(pointed) { closestTo(it) } }
        }.pointerInput(pointed) {
            awaitEachGesture { finger(pointed, { closestTo(it) }, opens) }
        }.onFocusChanged { pointed.hasKeyboard(it.isFocused, plan.lastOne) }
        .onKeyEvent { pointed.hears(it, plan.lastOne, onOpen) }
        .focusable()
}

private suspend fun AwaitPointerEventScope.mouse(
    pointed: Pointed,
    closestTo: (Float) -> Int?,
) {
    while (true) {
        val event = awaitPointerEvent()
        val mouse = event.changes.first().takeIf { it.type == PointerType.Mouse } ?: continue
        if (event.type == PointerEventType.Exit) pointed.leaves() else pointed.pointsAt(closestTo(mouse.position.x))
    }
}

/**
 * Whoever only scrolls past sees nothing of it. So a finger has to stay for a moment, to go sideways or to tap before the
 * line rises. Up and down still scrolls the page, and what stood there goes then.
 */
private suspend fun AwaitPointerEventScope.finger(
    pointed: Pointed,
    closestTo: (Float) -> Int?,
    onOpen: ((Int) -> Unit)?,
) {
    val down = awaitFirstDown(requireUnconsumed = false)
    var last = down
    var stays = false
    var slides = false
    while (true) {
        val left = down.uptimeMillis + STAYS - last.uptimeMillis
        val event = if (stays) awaitPointerEvent() else withTimeoutOrNull(maxOf(1L, left)) { awaitPointerEvent() }
        if (event == null) {
            stays = true
            pointed.pointsAt(closestTo(last.position.x))
            continue
        }
        last = event.changes.firstOrNull { it.id == down.id } ?: break
        val at = closestTo(last.position.x)
        if (!last.pressed) {
            if (!slides && !last.isConsumed) {
                pointed.pointsAt(at)
                if (at != null && onOpen != null) {
                    // All of this may be in a card that opens something else.
                    last.consume()
                    onOpen(at)
                }
            }
            break
        }
        val (sideways, down2) = last.position - down.position
        if (abs(sideways) > viewConfiguration.touchSlop && abs(sideways) > abs(down2)) slides = true
        if (slides) {
            stays = true
            last.consume()
        }
        if (stays) pointed.pointsAt(at)
        if (slides) continue
        awaitPointerEvent(PointerEventPass.Final)
        if (last.isConsumed) return pointed.leaves()
    }
    if (down.type != PointerType.Mouse) pointed.leavesLater()
}

/** A finger that stays for so many milliseconds wants to see something. */
private const val STAYS = 100L

/** So many milliseconds the words stand there after the finger has gone. */
private const val STANDS = 4_000L
