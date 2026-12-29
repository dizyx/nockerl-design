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
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.inkOn
import com.dizyx.nockerl.design.tokens.nockerlHardShadow

/**
 * Where somebody writes a message: a pill that floats over the conversation, with a button for files, a field that
 * grows with the text, and one round button. That one sends when there is a text, and records when there is none. A long
 * press changes over by hand.
 *
 * **Above the pill** stand the [attachments] that wait to be sent, and then the [contextAccessory], like a chip or a
 * recording. **In its edge** stand what still runs and "Stop". A tap on what runs opens a list: the edge rises and
 * becomes the edge of that. It lies over the conversation and pushes nothing away, and whatever stands above the pill
 * goes up with it. All of this counts for nothing in the height of the pill, so nothing around it may cut it off.
 *
 * It only knows how it looks. The microphone, the upload and the sending belong to the app.
 *
 * @param value the text in the field.
 * @param onValueChange called when the text changes.
 * @param onSend called when the round button is tapped while it shows the arrow.
 * @param onMic called when the round button is tapped while it shows the microphone.
 * @param modifier outer modifier, for placing the pill.
 * @param placeholder shown while the field is empty.
 * @param enabled `false` dims the pill and stops it from responding. What stands in its edge still works.
 * @param onAttach shows the attach button, and is called when it is tapped.
 * @param attachIcon the sign of that button.
 * @param leadingAccessory your own control in place of the attach button.
 * @param attachments pictures that wait to be sent. They stand above the pill, as a [NockerlAttachmentPopover].
 * @param onRemoveAttachment called with the place of a picture in the list, when somebody takes it away.
 * @param contextAccessory something between the pictures and the pill, like a chip or a [NockerlRecordingHud].
 * @param maxLines so many lines the field grows to before it scrolls.
 * @param onHaptic called when somebody sends, records or changes over with a long press, so that the app can add a
 *   vibration. A long press already has one.
 * @param attachContentDescription what a screen reader calls the attach button.
 * @param sendContentDescription what it calls the round button while that sends.
 * @param micContentDescription what it calls the round button while that records.
 * @param running what still runs, also after the reply. Without a job in it, the pill looks as always.
 * @param onStop stops the reply that is written right now. Without it, there is no "Stop".
 * @param stopping somebody has tapped on "Stop", and the answer is not there yet.
 */
@Composable
fun NockerlChatInput(
    value: String,
    onValueChange: (String) -> Unit,
    onSend: () -> Unit,
    onMic: () -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "Message Nockerl…",
    enabled: Boolean = true,
    onAttach: (() -> Unit)? = null,
    attachIcon: ImageVector = Icons.Filled.Add,
    leadingAccessory: (@Composable () -> Unit)? = null,
    attachments: List<Painter> = emptyList(),
    onRemoveAttachment: ((Int) -> Unit)? = null,
    contextAccessory: (@Composable () -> Unit)? = null,
    maxLines: Int = 5,
    onHaptic: (NockerlChatInputHapticEvent) -> Unit = {},
    attachContentDescription: String = "Attach",
    sendContentDescription: String = "Send",
    micContentDescription: String = "Voice input",
    running: NockerlRunning? = null,
    onStop: (() -> Unit)? = null,
    stopping: Boolean = false,
) {
    val stop = onStop?.let { StopReply(stopping, it) }
    val (box, onOpenChange) = rememberMessageBox(running, stop)
    // The message row always stands at the same place in here. So the field keeps its text, the focus and the keyboard
    // when something comes above it.
    Box(modifier = modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
        Column(modifier = Modifier.widthIn(max = NockerlSize.chatBubbleMax).fillMaxWidth()) {
            if (attachments.isNotEmpty()) {
                NockerlAttachmentPopover(
                    attachments = attachments,
                    onRemove = { onRemoveAttachment?.invoke(it) },
                    modifier = Modifier.ridesOn(box),
                    enabled = enabled,
                )
                Spacer(modifier = Modifier.height(GAP))
            }
            if (contextAccessory != null) {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Box(modifier = Modifier.ridesOn(box)) { contextAccessory() }
                }
                Spacer(modifier = Modifier.height(GAP))
            }
            if (attachments.isNotEmpty() || contextAccessory != null) RoomForTags(box)
            MessageBox(running, stop, box, onOpenChange) { isBare ->
                ChatInputPill(
                    value = value,
                    onValueChange = onValueChange,
                    onSend = onSend,
                    onMic = onMic,
                    placeholder = placeholder,
                    enabled = enabled,
                    onAttach = onAttach,
                    attachIcon = attachIcon,
                    leadingAccessory = leadingAccessory,
                    maxLines = maxLines,
                    onHaptic = onHaptic,
                    attachContentDescription = attachContentDescription,
                    sendContentDescription = sendContentDescription,
                    micContentDescription = micContentDescription,
                    isBare = isBare,
                )
            }
        }
    }
}

/** Between two things in the column above the message row. */
private val GAP = 8.dp

/** What somebody has done with the round button. */
enum class NockerlChatInputHapticEvent {
    /** Sent a message. */
    SEND,

    /** Begun to record. */
    MIC,

    /** Changed over between the two, with a long press. */
    MODE_TOGGLE,
}

/** @param isBare whether somebody else draws the ground, the edge and the shadow. */
@Composable
private fun ChatInputPill(
    value: String,
    onValueChange: (String) -> Unit,
    onSend: () -> Unit,
    onMic: () -> Unit,
    placeholder: String,
    enabled: Boolean,
    onAttach: (() -> Unit)?,
    attachIcon: ImageVector,
    leadingAccessory: (@Composable () -> Unit)?,
    maxLines: Int,
    onHaptic: (NockerlChatInputHapticEvent) -> Unit,
    attachContentDescription: String,
    sendContentDescription: String,
    micContentDescription: String,
    isBare: Boolean,
) {
    val colors = LocalNockerlColors.current
    val accent = colors.accentPrimary

    // Auto mode: SEND when there's content, MIC when empty. A long-press sets a
    // manual override (true = send, false = mic); it clears the moment a send fires.
    var override by remember { mutableStateOf<Boolean?>(null) }
    val sendMode = override ?: value.isNotBlank()

    val lifted = Modifier.nockerlHardShadow(elevation = NockerlElevation.Level3, shape = NockerlPillShape)
    Surface(
        color = if (isBare) Color.Transparent else colors.chromeSurface,
        shape = NockerlPillShape,
        // The thick cyan edge says that this lies above what scrolls below it.
        border = if (isBare) null else BorderStroke(NockerlFloatingBorderWidth, accent),
        modifier = Modifier.fillMaxWidth().then(if (isBare) Modifier else lifted),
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

            OutlinedTextField(
                value = value,
                onValueChange = onValueChange,
                modifier = Modifier.weight(1f),
                enabled = enabled,
                placeholder = { Text(text = placeholder, color = colors.onChromeMuted) },
                maxLines = maxLines,
                shape = NockerlPillShape,
                // Transparent borders so the field reads as part of the pill (not a
                // box-in-a-box); ink rides the chrome on-tokens, cursor is the accent.
                colors =
                    OutlinedTextFieldDefaults.colors(
                        focusedTextColor = colors.onChrome,
                        unfocusedTextColor = colors.onChrome,
                        cursorColor = accent,
                        focusedBorderColor = Color.Transparent,
                        unfocusedBorderColor = Color.Transparent,
                        disabledBorderColor = Color.Transparent,
                    ),
            )

            Spacer(modifier = Modifier.width(4.dp))

            ChatActionButton(
                sendMode = sendMode,
                enabled = enabled,
                sendContentDescription = sendContentDescription,
                micContentDescription = micContentDescription,
                onSend = {
                    onHaptic(NockerlChatInputHapticEvent.SEND)
                    override = null
                    onSend()
                },
                onMic = {
                    onHaptic(NockerlChatInputHapticEvent.MIC)
                    onMic()
                },
                onToggle = {
                    onHaptic(NockerlChatInputHapticEvent.MODE_TOGGLE)
                    override = !sendMode
                },
            )
        }
    }
}

/**
 * The trailing 48dp send/mic circle, the one refinement. Tap fires the current
 * mode; long-press flips it (routed through [longPressPop] for the pop feedback).
 * The glyph CROSS-FADES + scales between mic and send so the switch is one clean,
 * legible morph, not a same-color hard-swap.
 */
@Composable
private fun ChatActionButton(
    sendMode: Boolean,
    enabled: Boolean,
    sendContentDescription: String,
    micContentDescription: String,
    onSend: () -> Unit,
    onMic: () -> Unit,
    onToggle: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val fill =
        if (enabled) colors.accentPrimary else colors.accentPrimary.copy(alpha = DISABLED_ALPHA)
    val glyph = colors.inkOn(fill)

    Box(
        contentAlignment = Alignment.Center,
        modifier =
            Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(fill)
                .longPressPop(
                    enabled = enabled,
                    onTap = { if (sendMode) onSend() else onMic() },
                    onLongPress = onToggle,
                    rippleColor = glyph,
                    haptic = true,
                ).semantics { contentDescription = if (sendMode) sendContentDescription else micContentDescription },
    ) {
        AnimatedContent(
            targetState = sendMode,
            transitionSpec = {
                // One clean morph: the incoming glyph fades + scales UP as the
                // outgoing fades + scales DOWN, on the fast/standard motion tokens.
                (
                    fadeIn(tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard)) +
                        scaleIn(
                            tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
                            initialScale = 0.6f,
                        )
                ).togetherWith(
                    fadeOut(tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard)) +
                        scaleOut(
                            tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
                            targetScale = 0.6f,
                        ),
                )
            },
            label = "nockerlChatSendMic",
        ) { isSend ->
            Icon(
                imageVector = if (isSend) Icons.AutoMirrored.Filled.Send else NockerlMicIcon,
                contentDescription = null,
                tint = glyph,
            )
        }
    }
}

/**
 * The **mic glyph** as a self-contained [ImageVector] (the standard Material mic
 * path): the send/mic circle needs a microphone, but `Icons.Filled.Mic` lives in
 * the BANNED icons-extended artifact. Built here from the path data so the
 * published module stays on icons-core; `Icon` tints the black fill. Material Icons: mic.
 */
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
