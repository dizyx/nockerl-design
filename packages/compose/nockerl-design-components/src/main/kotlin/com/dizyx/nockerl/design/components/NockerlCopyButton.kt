package com.dizyx.nockerl.design.components

import android.content.ClipData
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.Clipboard
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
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
) {
    var copied by remember { mutableStateOf(false) }
    LaunchedEffect(copied) {
        if (copied) {
            delay(COPY_CONFIRM_MS)
            copied = false
        }
    }
    NockerlCopyButton(
        copied = copied,
        onClick = {
            onCopy()
            copied = true
        },
        modifier = modifier,
        size = size,
        copyContentDescription = copyContentDescription,
        copiedContentDescription = copiedContentDescription,
        iconSize = iconSize,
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
private fun CopyTextButton(
    text: () -> String,
    name: String,
    color: Color,
    size: Dp,
    iconSize: Dp,
) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    var isDone by remember { mutableStateOf<Boolean?>(null) }
    LaunchedEffect(isDone) {
        if (isDone != null) {
            delay(COPY_CONFIRM_MS)
            isDone = null
        }
    }
    val now =
        when (isDone) {
            null -> name
            true -> "Copied"
            false -> "Not copied"
        }
    CopyButton(
        copied = isDone == true,
        name = now,
        isNews = isDone != null,
        onClick = { scope.launch { isDone = clipboard.take(text()) } },
        color = color,
        size = size,
        iconSize = iconSize,
    )
}

/** The same for a sign at the end of a line. It only takes the room of its [sign], and a finger hits more than that. */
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
        CopyTextButton(text = text, name = name, color = color, size = size, iconSize = sign)
    }
}

/** Takes so much room and no more. What is in it keeps its size, and lies around the middle. */
private fun Modifier.roomFor(sign: Dp): Modifier =
    layout { measurable, _ ->
        val larger = measurable.measure(Constraints())
        val room = sign.roundToPx()
        layout(room, room) { larger.place((room - larger.width) / 2, (room - larger.height) / 2) }
    }

/** Whether the clipboard has it now. */
private suspend fun Clipboard.take(text: String): Boolean =
    try {
        setClipEntry(ClipEntry(ClipData.newPlainText("Code", text)))
        true
    } catch (_: RuntimeException) {
        false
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
) {
    NockerlIconButton(
        icon = if (copied) Icons.Filled.Check else LocalCopySign.current,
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
    )
}

/** The sign on a copy button. A box for code and a message were drawn with another one, [CopyTextSign]. */
internal val LocalCopySign = staticCompositionLocalOf { NockerlCopyIcon }

/** How long the bare cyan check lingers after a copy before reverting. */
private const val COPY_CONFIRM_MS = 2000L

/**
 * The **copy glyph** as a self-contained [ImageVector] (the standard Material
 * `content_copy` path). `Icons.Filled.ContentCopy` lives in the BANNED
 * icons-extended artifact, so it's built here to keep the module on icons-core.
 * Material Icons: content_copy.
 */
private val NockerlCopyIcon: ImageVector =
    ImageVector
        .Builder(
            name = "NockerlCopy",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData =
                PathParser()
                    .parsePathString(
                        "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1z" +
                            "m3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2z" +
                            "m0 16H8V7h11v14z",
                    ).toNodes(),
            fill = SolidColor(Color.Black),
        ).build()
