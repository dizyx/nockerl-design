package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.NockerlSize

/**
 * Where somebody writes a message: a pill that floats over the conversation, with a button for files, a field that
 * grows with the text, and one round button. That one sends as soon as there is a text or a picture, and records before
 * that. A long press changes over by hand.
 *
 * **Above the pill** stand the [attachments] that wait to be sent, and then the [contextAccessory], like a chip or a
 * recording. **In its edge** stand what still runs and "Stop". A tap on what runs opens a list: the edge rises and
 * becomes the edge of that. It lies over the conversation and pushes nothing away, and whatever stands above the pill
 * goes up with it. All of this counts for nothing in the height of the pill, so nothing around it may cut it off.
 *
 * **The conversation has to end 32 above the pill.** A finger hits what stands in the edge up to 27 above it, and whoever
 * means the last message must not stop the reply. [onOpenHeight] says how much more it is while the box is open.
 *
 * It only knows how it looks. The microphone, the upload and the sending belong to the app.
 *
 * @param value the text in the field.
 * @param onValueChange called when the text changes.
 * @param onSend called when the round button is tapped while it shows the arrow, and with [keyboardSends] also when somebody
 *   presses the key of the keyboard.
 * @param onMic called when the round button is tapped while it shows the microphone.
 * @param modifier outer modifier, for placing the pill.
 * @param placeholder shown while the field is empty.
 * @param enabled `false` dims the pill and stops it from responding. What stands in its edge still works.
 * @param onAttach shows the attach button, and is called when it is tapped.
 * @param attachIcon the sign of that button.
 * @param leadingAccessory your own control in place of the attach button.
 * @param attachments pictures that wait to be sent. They stand above the pill, as a [NockerlAttachmentPopover]. One of
 *   them is a message, also without a text.
 * @param onRemoveAttachment called with the place of a picture in the list, when somebody takes it away.
 * @param contextAccessory something between the pictures and the pill, like a chip or a [NockerlRecordingHud].
 * @param maxLines so many lines the field grows to before it scrolls.
 * @param onHaptic called when somebody sends, records or changes over with a long press, so that the app can add a
 *   vibration. A long press already has one.
 * @param attachContentDescription what a screen reader calls the attach button.
 * @param sendContentDescription what it calls the round button while that sends.
 * @param micContentDescription what it calls the round button while that records.
 * @param running what still runs, also after the reply. Without a job in it, the pill looks as always.
 * @param plan what the session has planned for itself, and how far it is. Without a step in it, the pill looks as always.
 * @param onStop stops the reply that is written right now. Without it, there is no "Stop".
 * @param stopping somebody has tapped on "Stop", and the answer is not there yet.
 * @param question something that somebody has to answer. The box opens by itself for it.
 * @param notice something short to know, like that there is no connection. It takes the place of [running] on the line.
 *   With a [NockerlNotice.fullText], a tap on it opens the box.
 * @param action what the round button does, when that is neither the microphone nor "Send".
 * @param keyboardSends whether the key of the keyboard says "Send" and does that. As long as there is nothing to send, it
 *   does nothing. Without it, that key begins a new line.
 * @param onOpenHeight called with how much higher the box gets, once at the beginning of each movement, and with 0 as soon
 *   as it closes. So a chat can get as much more room at its end, and nobody loses sight of the last words.
 * @param aside a few quiet words at the end of the empty field, like "No ZDR".
 * @param focusRequester puts the cursor into the field, and the keyboard comes with it: when a message comes back because
 *   somebody wants to change it, for example. At the [modifier] it would reach whatever takes the focus first.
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
    plan: NockerlPlan? = null,
    onStop: (() -> Unit)? = null,
    stopping: Boolean = false,
    question: NockerlQuestion? = null,
    notice: NockerlNotice? = null,
    action: NockerlChatAction? = null,
    keyboardSends: Boolean = false,
    onOpenHeight: ((Dp) -> Unit)? = null,
    aside: NockerlChatAside? = null,
    focusRequester: FocusRequester? = null,
) = ChatInput(
    draft = Draft.Value(value, onValueChange),
    onSend = onSend,
    onMic = onMic,
    modifier = modifier,
    placeholder = placeholder,
    enabled = enabled,
    onAttach = onAttach,
    attachIcon = attachIcon,
    leadingAccessory = leadingAccessory,
    attachments = attachments,
    onRemoveAttachment = onRemoveAttachment,
    contextAccessory = contextAccessory,
    maxLines = maxLines,
    onHaptic = onHaptic,
    attachContentDescription = attachContentDescription,
    sendContentDescription = sendContentDescription,
    micContentDescription = micContentDescription,
    running = running,
    plan = plan,
    onStop = onStop,
    stopping = stopping,
    question = question,
    notice = notice,
    action = action,
    keyboardSends = keyboardSends,
    onOpenHeight = onOpenHeight,
    aside = aside,
    focusRequester = focusRequester,
)

/**
 * The same box for an app that keeps the text in a [TextFieldState]. The field and the app can both change that at any
 * time, and nothing gets lost: the words of a recording come while somebody is typing, for example, or a message comes back
 * because he wants to change it.
 *
 * Everything else is as in the one with a `value`.
 *
 * @param state the text in the field. When somebody sends, the app takes it out of there.
 */
@Composable
fun NockerlChatInput(
    state: TextFieldState,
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
    plan: NockerlPlan? = null,
    onStop: (() -> Unit)? = null,
    stopping: Boolean = false,
    question: NockerlQuestion? = null,
    notice: NockerlNotice? = null,
    action: NockerlChatAction? = null,
    keyboardSends: Boolean = false,
    onOpenHeight: ((Dp) -> Unit)? = null,
    aside: NockerlChatAside? = null,
    focusRequester: FocusRequester? = null,
) = ChatInput(
    draft = remember(state) { Draft.State(state) },
    onSend = onSend,
    onMic = onMic,
    modifier = modifier,
    placeholder = placeholder,
    enabled = enabled,
    onAttach = onAttach,
    attachIcon = attachIcon,
    leadingAccessory = leadingAccessory,
    attachments = attachments,
    onRemoveAttachment = onRemoveAttachment,
    contextAccessory = contextAccessory,
    maxLines = maxLines,
    onHaptic = onHaptic,
    attachContentDescription = attachContentDescription,
    sendContentDescription = sendContentDescription,
    micContentDescription = micContentDescription,
    running = running,
    plan = plan,
    onStop = onStop,
    stopping = stopping,
    question = question,
    notice = notice,
    action = action,
    keyboardSends = keyboardSends,
    onOpenHeight = onOpenHeight,
    aside = aside,
    focusRequester = focusRequester,
)

@Composable
private fun ChatInput(
    draft: Draft,
    onSend: () -> Unit,
    onMic: () -> Unit,
    modifier: Modifier,
    placeholder: String,
    enabled: Boolean,
    onAttach: (() -> Unit)?,
    attachIcon: ImageVector,
    leadingAccessory: (@Composable () -> Unit)?,
    attachments: List<Painter>,
    onRemoveAttachment: ((Int) -> Unit)?,
    contextAccessory: (@Composable () -> Unit)?,
    maxLines: Int,
    onHaptic: (NockerlChatInputHapticEvent) -> Unit,
    attachContentDescription: String,
    sendContentDescription: String,
    micContentDescription: String,
    running: NockerlRunning?,
    plan: NockerlPlan?,
    onStop: (() -> Unit)?,
    stopping: Boolean,
    question: NockerlQuestion?,
    notice: NockerlNotice?,
    action: NockerlChatAction?,
    keyboardSends: Boolean,
    onOpenHeight: ((Dp) -> Unit)?,
    aside: NockerlChatAside?,
    focusRequester: FocusRequester?,
) {
    val onLine = OnLine(question, plan, running, notice, onStop?.let { StopReply(stopping, it) })
    val (box, onOpenChange) = rememberMessageBox(onLine)
    SaysHeight(box, onOpenHeight)
    val focus = remember(box, focusRequester) { listOfNotNull(box.field, focusRequester) }
    // The message row always stands at the same place in here. So the field keeps its text, the focus and the keyboard
    // when something comes above it.
    Box(modifier = modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
        Column(modifier = Modifier.atMostWide(NockerlSize.chatColumnMax).fillMaxWidth()) {
            // A finger can hit a tag above its edge, too. But it takes none from what stands there.
            val first = Modifier.zIndex(1f)
            if (attachments.isNotEmpty()) {
                NockerlAttachmentPopover(
                    attachments = attachments,
                    onRemove = { onRemoveAttachment?.invoke(it) },
                    modifier = first.ridesOn(box),
                    enabled = enabled,
                )
                Spacer(modifier = Modifier.height(GAP))
            }
            if (contextAccessory != null) {
                Box(modifier = first.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Box(modifier = Modifier.ridesOn(box)) { contextAccessory() }
                }
                Spacer(modifier = Modifier.height(GAP))
            }
            if (attachments.isNotEmpty() || contextAccessory != null) RoomForTags(box)
            MessageBox(box, onOpenChange) { isBare ->
                ChatInputPill(
                    draft = draft,
                    hasPictures = attachments.isNotEmpty(),
                    onSend = onSend,
                    onMic = onMic,
                    placeholder = placeholder,
                    aside = aside,
                    enabled = enabled,
                    onAttach = onAttach,
                    attachIcon = attachIcon,
                    leadingAccessory = leadingAccessory,
                    maxLines = maxLines,
                    onHaptic = onHaptic,
                    attachContentDescription = attachContentDescription,
                    sendContentDescription = sendContentDescription,
                    micContentDescription = micContentDescription,
                    action = action,
                    keyboardSends = keyboardSends,
                    focus = focus,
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
