package com.dizyx.nockerl.design.components

import android.content.ClipData
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.Clipboard
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * The **copy button**: the ONE copy affordance for every "copy code / copy
 * message" surface, brought up as native design-system truth so all
 * copy buttons compose this single component (exactly what the hand-roll gate
 * protects) rather than hand-rolling the confirm.
 *
 * It composes [NockerlIconButton] in the `PLAIN` (no-fill) style, swapping only the
 * glyph + tint on confirm. **The confirm is a BARE CYAN CHECKMARK with no fill
 * background** (matching the web, `fa56340`): tapping fires [onCopy] and flips the
 * muted copy glyph to `accentPrimary` [Icons.Filled.Check] for a beat, then reverts.
 * The subtle glyph-only confirm reads as "copied", never as a filled checkbox.
 * A screen reader says "Copied".
 *
 * @param onCopy the copy action (the caller writes to the clipboard).
 * @param modifier outer modifier.
 * @param size how large the button looks (defaults to the 40dp of an icon button).
 * @param iconSize how large the sign in it is.
 */
@Composable
fun NockerlCopyButton(
    onCopy: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 40.dp,
    copyContentDescription: String = "Copy",
    copiedContentDescription: String = "Copied",
    iconSize: Dp = 20.dp,
) = ConfirmingButton(
    onCopy = onCopy,
    name = copyContentDescription,
    then = copiedContentDescription,
    color = LocalNockerlColors.current.onChromeMuted,
    size = size,
    iconSize = iconSize,
    modifier = modifier,
)

/** Shows a check for a moment after a tap. A screen reader says [then] what has happened. */
@Composable
private fun ConfirmingButton(
    onCopy: () -> Unit,
    name: String,
    then: String,
    color: Color,
    size: Dp,
    iconSize: Dp,
    modifier: Modifier = Modifier,
) {
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) {
        if (copied) {
            delay(COPY_CONFIRM_MS)
            copied = false
        }
    }
    CopyButton(
        copied = copied,
        name = if (copied) then else name,
        isNews = copied,
        onClick = {
            onCopy()
            copied = true
        },
        color = color,
        size = size,
        iconSize = iconSize,
        modifier = modifier,
    )
}

/**
 * The **controlled** copy button: the caller owns [copied] (and the revert timing).
 * Most hosts want the stateful [NockerlCopyButton] overload above; this variant is
 * for callers that already track the copied state (and for deterministic goldens).
 *
 * @param copied `true` renders the bare cyan confirm check; `false` the copy glyph.
 * @param onClick tapped (the caller both copies AND flips [copied]).
 * @param modifier outer modifier.
 * @param size how large the button looks.
 * @param iconSize how large the sign in it is.
 */
@Composable
fun NockerlCopyButton(
    copied: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 40.dp,
    copyContentDescription: String = "Copy",
    copiedContentDescription: String = "Copied",
    iconSize: Dp = 20.dp,
) = CopyButton(
    copied = copied,
    name = if (copied) copiedContentDescription else copyContentDescription,
    isNews = copied,
    onClick = onClick,
    color = LocalNockerlColors.current.onChromeMuted,
    modifier = modifier,
    size = size,
    iconSize = iconSize,
)

/**
 * A copy button that puts the [text] on the clipboard by itself. Android refuses a very long one. Then
 * there is no check, and a screen reader says "Not copied".
 */
@Composable
internal fun CopyTextButton(
    text: () -> String,
    name: String,
    color: Color,
    size: Dp,
    iconSize: Dp,
    keepsTouches: Boolean = true,
) {
    val copying = rememberCopying()
    CopyButton(
        copied = copying.isDone == true,
        name = copying.news ?: name,
        isNews = copying.isDone != null,
        onClick = { copying.take(text()) },
        color = color,
        size = size,
        iconSize = iconSize,
        keepsTouches = keepsTouches,
    )
}

/**
 * The same for a sign at the end of a line. It only takes the room of its [sign], and a finger hits more than that. When
 * there are [others near it][LocalOthersAreNear], the one that is nearest to the finger gets it.
 */
@Composable
internal fun CopySign(
    text: () -> String,
    name: String,
    color: Color,
    sign: Dp,
    size: Dp,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.roomFor(sign)) {
        CopyTextButton(text, name, color, size, iconSize = sign, keepsTouches = !LocalOthersAreNear.current)
    }
}

/** Whether the lines above and below have a copy sign, too, and are less than 48 dp away. */
internal val LocalOthersAreNear = staticCompositionLocalOf { false }

/** The same for the corner of a text, where the app copies. So it has the color of the words. */
@Composable
internal fun CopySign(
    onCopy: () -> Unit,
    name: String,
    sign: Dp,
    size: Dp,
) {
    Box(modifier = Modifier.roomFor(sign).clip(UnderTheTop)) {
        ConfirmingButton(onCopy, name, then = "Copied", LocalContentColor.current, size, iconSize = sign)
    }
}

/** Above the text is the row that has opened it. So close to that, a finger wants to close it, and not to copy. */
private val UnderTheTop: Shape =
    object : Shape {
        override fun createOutline(
            size: Size,
            layoutDirection: LayoutDirection,
            density: Density,
        ) = Outline.Rectangle(Rect(0f, with(density) { Space.space1.toPx() }, size.width, size.height))
    }

/** Takes so much room and no more. What is in it keeps its size, and lies around the middle. */
private fun Modifier.roomFor(sign: Dp): Modifier =
    layout { measurable, _ ->
        val larger = measurable.measure(Constraints())
        val room = sign.roundToPx()
        layout(room, room) { larger.place((room - larger.width) / 2, (room - larger.height) / 2) }
    }

/** Puts a text on the clipboard. For a moment it knows how that went. */
@Stable
internal class Copying(
    private val clipboard: Clipboard,
    private val scope: CoroutineScope,
) {
    /** Whether the clipboard has it now. Before that, and a moment later, it is null. */
    var isDone: Boolean? by mutableStateOf(null)
        private set

    /** What a screen reader says about it. */
    val news: String?
        get() =
            when (isDone) {
                null -> null
                true -> "Copied"
                false -> "Not copied"
            }

    fun take(text: String) {
        scope.launch {
            isDone =
                try {
                    clipboard.setClipEntry(ClipEntry(ClipData.newPlainText("Code", text)))
                    true
                } catch (_: RuntimeException) {
                    false
                }
        }
    }

    /** Waits for as long as the check is there. */
    suspend fun forgets() {
        if (isDone == null) return
        delay(COPY_CONFIRM_MS)
        isDone = null
    }
}

@Composable
internal fun rememberCopying(): Copying {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    val copying = remember(clipboard, scope) { Copying(clipboard, scope) }
    LaunchedEffect(copying, copying.isDone) { copying.forgets() }
    return copying
}

@Composable
private fun CopyButton(
    copied: Boolean,
    name: String,
    isNews: Boolean,
    onClick: () -> Unit,
    color: Color,
    size: Dp,
    iconSize: Dp,
    modifier: Modifier = Modifier,
    keepsTouches: Boolean = true,
) {
    NockerlIconButton(
        icon = if (copied) Icons.Filled.Check else CopyTextSign,
        contentDescription = name,
        onClick = onClick,
        modifier = modifier,
        style = NockerlIconButtonStyle.PLAIN,
        // Confirm = a BARE cyan check (no fill, PLAIN style).
        tint = if (copied) LocalNockerlColors.current.accentPrimary else color,
        size = size,
        iconSize = iconSize,
        // The name changes to "Copied", and a screen reader says so.
        iconModifier = Modifier.semantics { if (isNews) liveRegion = LiveRegionMode.Polite },
        keepsTouches = keepsTouches,
    )
}

/** How long the bare cyan check lingers after a copy before reverting. */
private const val COPY_CONFIRM_MS = 2000L
