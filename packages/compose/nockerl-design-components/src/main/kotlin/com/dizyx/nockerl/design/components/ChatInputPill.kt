package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.inkOn
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import kotlinx.coroutines.flow.drop

/** The text of a message that is not sent yet, as the app keeps it. */
@Stable
internal sealed interface Draft {
    val text: String

    /** A value that goes to the app with each letter, and comes back from there. */
    data class Value(
        override val text: String,
        val onChange: (String) -> Unit,
    ) : Draft

    /** A state that the field and the app both change, each of them at any time. */
    data class State(
        val state: TextFieldState,
    ) : Draft {
        override val text: String get() = state.text.toString()
    }
}

/** What somebody has chosen with a long press on the round button, for as long as the text is [words]. */
private data class ByHand(
    val sends: Boolean,
    val words: String,
)

/**
 * The row in which somebody writes: a button for files, the field, and the round button.
 *
 * @param keyboardSends whether the key of the keyboard says "Send" and does that.
 * @param focus each of them puts the cursor into the field.
 * @param isBare whether somebody else draws the ground, the edge and the shadow.
 */
@Composable
internal fun ChatInputPill(
    draft: Draft,
    hasPictures: Boolean,
    onSend: () -> Unit,
    onMic: () -> Unit,
    placeholder: String,
    aside: NockerlChatAside?,
    enabled: Boolean,
    onAttach: (() -> Unit)?,
    attachIcon: ImageVector,
    leadingAccessory: (@Composable () -> Unit)?,
    maxLines: Int,
    onHaptic: (NockerlChatInputHapticEvent) -> Unit,
    attachContentDescription: String,
    sendContentDescription: String,
    micContentDescription: String,
    action: NockerlChatAction?,
    keyboardSends: Boolean,
    focus: List<FocusRequester>,
    isBare: Boolean,
) {
    val colors = LocalNockerlColors.current
    val accent = colors.accentPrimary
    val clock = LocalGroundClock.current
    val waves = LocalNockerlWaves.current
    val density = LocalDensity.current.density
    val boxId = remember { Any() }

    DisposableEffect(waves, boxId) {
        onDispose { waves.unregisterBox(boxId) }
    }

    if (draft is Draft.State) {
        LaunchedEffect(draft, clock, waves, boxId) {
            snapshotFlow { draft.state.text.toString() }
                .drop(1)
                .collect {
                    clock.wake()
                    waves.markUsed(boxId)
                }
        }
    }

    // It sends as soon as there is something to send, a text or a picture, and records before that. A long press turns
    // that around, for the words that are there. So whoever has turned to the microphone, to say something about a
    // picture, can send as soon as his words have come.
    var byHand by remember { mutableStateOf<ByHand?>(null) }
    val sendMode by remember(draft, hasPictures) {
        derivedStateOf {
            val override = byHand
            if (override != null) {
                val words = draft.text
                if (override.words == words) override.sends else words.isNotBlank() || hasPictures
            } else {
                draft.text.isNotBlank() || hasPictures
            }
        }
    }
    val isEmpty by remember(draft) { derivedStateOf { draft.text.isEmpty() } }
    val send = {
        waves.sentFrom(boxId)
        onHaptic(NockerlChatInputHapticEvent.SEND)
        byHand = null
        onSend()
    }
    // The key of the keyboard says "Send", so it never records. While the round button does something else, like ending a
    // recording, the words for a photo may still be on their way, so that one waits.
    val sendWithKey = {
        val isMessage = draft.text.isNotBlank() || hasPictures && action == null
        if (enabled && isMessage) send()
    }

    val lifted = Modifier.nockerlHardShadow(elevation = NockerlElevation.Level3, shape = NockerlPillShape)
    OnSolid {
        Surface(
            color = if (isBare) Color.Transparent else colors.chromeSurface,
            shape = NockerlPillShape,
            // The thick cyan edge says that this lies above what scrolls below it.
            border = if (isBare) null else BorderStroke(NockerlFloatingBorderWidth, accent),
            modifier =
                Modifier
                    .fillMaxWidth()
                    .then(if (isBare) Modifier else lifted)
                    .onGloballyPositioned { coords ->
                        waves.registerBox(boxId, coords.boundsInWindow(), density)
                    },
        ) {
            Row(
                // The pill's rounded ends eat horizontal space, so the trailing circle
                // gets a touch more inset (15) than the leading glyph (12).
                modifier = Modifier.fillMaxWidth().padding(start = 12.dp, end = 15.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // Precedence: leadingAccessory REPLACES the built-in attach.
                if (leadingAccessory != null) {
                    leadingAccessory()
                } else if (onAttach != null) {
                    NockerlIconButton(
                        icon = attachIcon,
                        contentDescription = attachContentDescription,
                        onClick = onAttach,
                        // What a finger can hit is larger than this and lies over the empty edge
                        // of the field. The field comes later, so without the index it would win.
                        modifier = Modifier.zIndex(1f).size(36.dp),
                        enabled = enabled,
                        tint = colors.onChromeMuted,
                        size = 36.dp,
                    )
                }

                Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
                    DraftField(
                        draft = draft,
                        placeholder = placeholder,
                        aside = aside,
                        enabled = enabled,
                        maxLines = maxLines,
                        onKey = sendWithKey.takeIf { keyboardSends },
                        onTextEdited = {
                            clock.wake()
                            waves.markUsed(boxId)
                        },
                        modifier =
                            focus
                                .fold(Modifier.fillMaxWidth()) { field, one -> field.focusRequester(one) }
                                .onFocusChanged { if (it.hasFocus) waves.markUsed(boxId) },
                    )
                    if (aside != null) AsideOverField(aside, isSeen = isEmpty, enabled)
                }

                Spacer(modifier = Modifier.width(4.dp))

                // All three are always there, and one of them is taken. With a choice in between, Compose would make a new
                // button when that changes, and somebody with a keyboard would lose his place.
                val record = {
                    onHaptic(NockerlChatInputHapticEvent.MIC)
                    onMic()
                }
                val changeOver = {
                    onHaptic(NockerlChatInputHapticEvent.MODE_TOGGLE)
                    byHand = ByHand(!sendMode, draft.text)
                }
                val own =
                    NockerlChatAction(
                        icon = if (sendMode) Icons.AutoMirrored.Filled.Send else NockerlMicIcon,
                        contentDescription = if (sendMode) sendContentDescription else micContentDescription,
                        onClick = if (sendMode) send else record,
                    )
                RoundButton(
                    action = action ?: own,
                    size = if (action == null) 24.dp else 20.dp,
                    enabled = enabled,
                    onHold = changeOver.takeIf { action == null },
                )
            }
        }
    }
}

/**
 * The field alone. Compose has one for each way in which an app can keep a text, and both look the same.
 *
 * @param onKey what the key of the keyboard does when it says "Send". Without it, that key begins a new line.
 */
@Composable
private fun DraftField(
    draft: Draft,
    placeholder: String,
    aside: NockerlChatAside?,
    enabled: Boolean,
    maxLines: Int,
    onKey: (() -> Unit)?,
    onTextEdited: () -> Unit,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val says = @Composable {
        if (aside == null) {
            Text(text = placeholder, color = colors.onChromeMuted)
        } else {
            PlaceholderBeside(aside, placeholder)
        }
    }
    val keyboard = if (onKey == null) KeyboardOptions.Default else KeyboardOptions(imeAction = ImeAction.Send)
    // Transparent borders so the field reads as part of the pill (not a
    // box-in-a-box); ink rides the chrome on-tokens, cursor is the accent.
    val look =
        OutlinedTextFieldDefaults.colors(
            focusedTextColor = colors.onChrome,
            unfocusedTextColor = colors.onChrome,
            cursorColor = colors.accentPrimary,
            focusedBorderColor = Color.Transparent,
            unfocusedBorderColor = Color.Transparent,
            disabledBorderColor = Color.Transparent,
        )
    when (draft) {
        is Draft.Value ->
            OutlinedTextField(
                value = draft.text,
                onValueChange = {
                    onTextEdited()
                    draft.onChange(it)
                },
                modifier = modifier,
                enabled = enabled,
                placeholder = says,
                keyboardOptions = keyboard,
                keyboardActions = KeyboardActions(onSend = { onKey?.invoke() }),
                maxLines = maxLines,
                shape = NockerlPillShape,
                colors = look,
            )
        is Draft.State ->
            OutlinedTextField(
                state = draft.state,
                modifier = modifier,
                enabled = enabled,
                placeholder = says,
                keyboardOptions = keyboard,
                onKeyboardAction = { onKey?.invoke() },
                lineLimits = TextFieldLineLimits.MultiLine(maxHeightInLines = maxLines),
                shape = NockerlPillShape,
                colors = look,
            )
    }
}

/**
 * @param size how large its sign is.
 * @param onHold what a long press does. Without it, that is the same as a tap.
 */
@Composable
private fun RoundButton(
    action: NockerlChatAction,
    size: Dp,
    enabled: Boolean,
    onHold: (() -> Unit)?,
) {
    val colors = LocalNockerlColors.current
    val fill =
        if (enabled) colors.accentPrimary else colors.accentPrimary.copy(alpha = DISABLED_ALPHA)
    val glyph = colors.inkOn(fill)
    val touches = remember { MutableInteractionSource() }
    // A finger that is already on it does what the button says when it is lifted.
    val now by rememberUpdatedState(action)
    val hold by rememberUpdatedState(onHold)

    Box(
        contentAlignment = Alignment.Center,
        modifier =
            Modifier
                .size(48.dp)
                .ringForKeys(touches, corner = 24.dp)
                .clip(CircleShape)
                .background(fill)
                .semantics {
                    contentDescription = action.contentDescription
                    // For the keyboard it is still there, so nobody loses his place in the box.
                    if (action.busy) disabled()
                }.clickable(touches, indication = null, enabled = enabled, role = Role.Button) {
                    if (!now.busy) now.onClick()
                }.longPressPop(
                    enabled = enabled && !action.busy,
                    onTap = { now.onClick() },
                    onLongPress = { hold?.invoke() ?: now.onClick() },
                    rippleColor = glyph,
                    haptic = onHold != null,
                ),
    ) {
        AnimatedContent(
            targetState = action.icon.takeUnless { action.busy } to size,
            transitionSpec = {
                // The new sign grows while the old one shrinks, so that it is one change.
                val quick = tween<Float>(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard)
                (fadeIn(quick) + scaleIn(quick, initialScale = 0.6f))
                    .togetherWith(fadeOut(quick) + scaleOut(quick, targetScale = 0.6f))
            },
            label = "round button",
        ) { (icon, size) ->
            when (icon) {
                null -> TurningRing(glyph, size)
                else -> Icon(icon, contentDescription = null, Modifier.size(size), tint = glyph)
            }
        }
    }
}

/** Material Icons: mic. The set with it is too large for a package, so its path stands here. */
private val NockerlMicIcon: ImageVector =
    ImageVector
        .Builder(
            name = "NockerlMic",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData =
                PathParser()
                    .parsePathString(
                        "M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" +
                            "m5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z",
                    ).toNodes(),
            fill = SolidColor(Color.Black),
        ).build()
