package com.dizyx.nockerl.design.components

import android.view.accessibility.AccessibilityManager
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.collectLatest

/** Whether nobody has touched the screen for a while. */
@Stable
internal class Quiet(
    private val isPossible: Boolean,
) {
    var isQuiet by mutableStateOf(false)
        private set
    private val touches = MutableSharedFlow<Unit>(replay = 1, onBufferOverflow = BufferOverflow.DROP_OLDEST)

    fun wake() {
        isQuiet = false
        touches.tryEmit(Unit)
    }

    suspend fun listen() {
        wake()
        touches.collectLatest {
            delay(QUIET_AFTER)
            isQuiet = isPossible
        }
    }

    private companion object {
        const val QUIET_AFTER = 3000L
    }
}

/** For somebody with a screen reader nothing fades, because he could not find it any more. */
@Composable
internal fun rememberQuiet(): Quiet {
    val context = LocalContext.current
    val quiet =
        remember {
            val reader = context.getSystemService(AccessibilityManager::class.java)
            Quiet(isPossible = reader?.isTouchExplorationEnabled != true)
        }
    LaunchedEffect(quiet) { quiet.listen() }
    return quiet
}

/**
 * Hears each touch, also one that a button or the photo takes. A touch that begins while the buttons are gone is only for
 * the photo. Nobody has seen what he would press there.
 */
internal fun Modifier.wakes(quiet: Quiet): Modifier =
    pointerInput(quiet) {
        awaitPointerEventScope {
            while (true) {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                if (quiet.isQuiet && event.type == PointerEventType.Press) event.changes.forEach { it.consume() }
                quiet.wake()
            }
        }
    }

/**
 * The cross, and which photo it is of how many, with an arrow to both sides. They float above the photo, and fade when
 * nobody has touched anything for a while.
 *
 * @param isLive whether somebody can use them.
 */
@Composable
internal fun PhotoTools(
    at: Int,
    of: Int,
    isQuiet: Boolean,
    isLive: Boolean,
    onGo: (Int) -> Unit,
    onClose: () -> Unit,
    modifier: Modifier,
) {
    var hasFocus by remember { mutableStateOf(false) }
    val isAway = isQuiet && !hasFocus
    val seen by animateFloatAsState(if (isAway) 0f else 1f, tween(300), label = "tools")
    val close = remember { FocusRequester() }
    // Only the keyboard has a focus. With a finger, this does nothing.
    LaunchedEffect(Unit) { close.requestFocus() }
    val isOn = isLive && !isAway
    Box(
        modifier =
            modifier
                .fillMaxSize()
                .graphicsLayer { alpha = seen }
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .onFocusChanged { hasFocus = it.hasFocus },
    ) {
        FloatingSign(
            sign = CrossSign,
            said = "Close",
            isOn = isOn,
            onClick = onClose,
            modifier =
                Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp)
                    .focusRequester(close)
                    .floats(CROSS_HIGH),
            ring = CROSS_HIGH / 2 + 3.dp,
        )
        if (of > 1) {
            Row(
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp).floats(PLACE_HIGH),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                FloatingSign(ChevronSign, "The photo before", isOn && at > 0, { onGo(-1) }, turn = 90f)
                Text(
                    text = "${at + 1} of $of",
                    modifier = Modifier.clearAndSetSemantics {},
                    style =
                        MaterialTheme.typography.bodySmall
                            .copy(fontSize = 13.sp, lineHeight = 18.sp)
                            .withFullLines(),
                    fontWeight = NockerlLabelWeight,
                    color = NockerlDarkColors.onChrome,
                )
                FloatingSign(ChevronSign, "The next photo", isOn && at < of - 1, { onGo(1) }, turn = -90f)
            }
        }
    }
}

/**
 * A sign that somebody can tap on, 48 for a finger.
 *
 * @param ring how far around it the ring goes that somebody with a keyboard sees.
 */
@Composable
private fun FloatingSign(
    sign: ImageVector,
    said: String,
    isOn: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    ring: Dp = 14.dp,
    turn: Float = 0f,
) {
    val touches = remember { MutableInteractionSource() }
    val isReached by touches.collectIsFocusedAsState()
    val ink = NockerlDarkColors.onChrome
    Box(
        modifier =
            modifier
                .size(48.dp)
                .semantics { contentDescription = said }
                .drawBehind { if (isReached) drawCircle(ink, radius = ring.toPx(), style = Stroke(2.dp.toPx())) }
                .lightUnderFinger(touches)
                .clickable(touches, indication = null, enabled = isOn, role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(sign, contentDescription = null, modifier = Modifier.size(18.dp).rotate(turn), tint = ink)
    }
}

/** The ground and the cyan edge of something that floats, so high in the middle of the area for a finger. */
private fun Modifier.floats(high: Dp): Modifier =
    drawBehind {
        val thick = NockerlFloatingBorderWidth.toPx()
        val out = (size.height - high.toPx()) / 2
        val beside = if (size.width == size.height) out else 0f
        val (corner, whole) = Offset(beside, out) to Size(size.width - 2 * beside, high.toPx())
        drawRoundRect(
            NockerlDarkColors.chromeSurface.copy(alpha = 0.92f),
            corner,
            whole,
            CornerRadius(whole.height / 2),
        )
        drawRoundRect(
            color = NockerlDarkColors.accentPrimary,
            topLeft = corner + Offset(thick / 2, thick / 2),
            size = Size(whole.width - thick, whole.height - thick),
            cornerRadius = CornerRadius((whole.height - thick) / 2),
            style = Stroke(thick),
        )
    }

/** How high the cross and the place are, as one sees them. */
private val CROSS_HIGH = 44.dp
private val PLACE_HIGH = 36.dp
