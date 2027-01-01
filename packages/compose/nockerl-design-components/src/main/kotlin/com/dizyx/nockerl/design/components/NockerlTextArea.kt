package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest

/** How a recording inside a [NockerlTextArea] is doing. */
enum class NockerlFieldRecordingPhase {
    /** Live capture: pulsing red dot, elapsed time, and live cyan meter. */
    RECORDING,

    /** Held: dimmed dot, muted timer, frozen meter, and the paused label. */
    PAUSED,

    /** Turning speech into words: spinner and the transcribing label. */
    TRANSCRIBING,

    /** Something went wrong: warning triangle, error message, and optional retry. */
    ERROR,
}

/**
 * A recording that somebody has begun in a [NockerlTextArea]. What the pill shows is the same as in
 * [NockerlRecordingHud].
 *
 * @property phase how the recording is doing. When the words are there, they are the result, and the recording is over.
 * @property onCancel called when somebody taps "Cancel". The field is then as it was before.
 * @property onDone called when somebody taps the check, because everything has been said.
 * @property elapsedLabel the formatted elapsed time while recording or paused.
 * @property amplitudes per-bar levels from 0 to 1 for the meter while recording or paused.
 * @property errorMessage what went wrong in [NockerlFieldRecordingPhase.ERROR].
 * @property transcribingLabel the words shown while turning speech into text.
 * @property pausedLabel the word shown while paused.
 * @property onRetry shows "Try again" on an error, and is called when somebody taps it.
 */
@Immutable
data class NockerlFieldRecording(
    val phase: NockerlFieldRecordingPhase,
    val onCancel: () -> Unit,
    val onDone: () -> Unit,
    val elapsedLabel: String = "",
    val amplitudes: List<Float> = emptyList(),
    val errorMessage: String = "",
    val transcribingLabel: String = "Transcribing…",
    val pausedLabel: String = "Paused",
    val onRetry: (() -> Unit)? = null,
)

/**
 * **A field for a text of several lines.** It sinks into the page like every field, its label stands above it, and it
 * grows while somebody types up to [maxLines], then scrolls.
 *
 * With [onMic] it is the field for a prompt, because a long prompt is easier to say than to type. Its letters are larger
 * (`16sp / 22sp` at weight 300), and a lower line holds [accessory] at the start and the microphone at the end. While
 * somebody speaks, the pill of [NockerlRecordingHud] stands in the field, with "Cancel" before it and a cyan check in
 * place of the microphone. The field keeps its height while somebody speaks and grows with the words when they arrive.
 *
 * @param value the text in the field. The app owns it: any change or refusal from the app wins.
 * @param onValueChange called with the new text when somebody types.
 * @param label what goes into the field. Stands above it unless [showLabel] is `false`, and always belongs to the field
 *   for a screen reader.
 * @param modifier outer modifier.
 * @param showLabel `false` hides the visible label and leaves it to a screen reader.
 * @param placeholder hint shown while the field is empty.
 * @param helperText supporting line below the field. [errorText] takes its place when present.
 * @param errorText what is wrong. Turns the edge red and shows a cross with these words below the field.
 * @param enabled when `false`, the field is dimmed and cannot be edited or recorded into.
 * @param readOnly when `true`, the text can be read but not changed, and the microphone is off.
 * @param minLines how many lines the field starts with.
 * @param maxLines how many lines it grows to before it scrolls.
 * @param restLines how many lines it shows while nobody writes in it, such as 2 in a list of prompts. The last one ends
 *   with "…", and a tap opens all of the lines again. Only in a field with a microphone.
 * @param onMic shows the microphone at the lower end and is called when tapped.
 * @param micEnabled `false` turns the microphone off, for example while another field records.
 * @param recording active recording state shown inside the field. While non-null, nobody can type.
 * @param accessory optional content at the start of the lower line, such as an account button.
 * @param corner optional content at the end of the first line, such as a cross that removes the field. Its box is 40 by
 *   44 dp (a finger hits 48 dp), the words end where it begins, and its room stays while the field records.
 */
@Composable
fun NockerlTextArea(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    showLabel: Boolean = true,
    placeholder: String? = null,
    helperText: String? = null,
    errorText: String? = null,
    enabled: Boolean = true,
    readOnly: Boolean = false,
    minLines: Int = 3,
    maxLines: Int = 8,
    restLines: Int? = null,
    onMic: (() -> Unit)? = null,
    micEnabled: Boolean = true,
    recording: NockerlFieldRecording? = null,
    accessory: (@Composable () -> Unit)? = null,
    corner: (@Composable () -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val min = minLines.coerceAtLeast(1)
    val max = maxLines.coerceAtLeast(min)
    val isPrompt = onMic != null || recording != null || accessory != null || corner != null
    val restLimit = if (isPrompt && restLines != null) restLines.coerceIn(1, max) else null
    val sync = remember { TextSync(value) }
    sync.fromApp(value)

    val currentOnChange by rememberUpdatedState(onValueChange)
    val currentValue by rememberUpdatedState(value)
    LaunchedEffect(sync) {
        snapshotFlow { sync.state.text.toString() }.collectLatest { typed ->
            sync.fromUser(typed, currentOnChange)
            if (sync.hasPending) {
                delay(REFUSE_DELAY_MS)
                sync.revertRefused(currentValue)
            }
        }
    }

    val scrollState = rememberScrollState()
    LaunchedEffect(sync.scrollToEndTick) {
        if (sync.scrollToEndTick == 0) return@LaunchedEffect
        scrollState.scrollTo(scrollState.maxValue)
        withFrameNanos {}
        scrollState.scrollTo(scrollState.maxValue)
    }

    val fieldFocus = remember { FocusRequester() }
    val endFocus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val inputMode = LocalInputModeManager.current
    var fieldHasFocus by remember { mutableStateOf(false) }
    var endHasFocus by remember { mutableStateOf(false) }
    var containerHasFocus by remember { mutableStateOf(false) }
    var wantsKeyboard by remember { mutableStateOf(true) }
    val isAtRest = restLimit != null && !containerHasFocus && recording == null

    LaunchedEffect(isAtRest) {
        if (isAtRest) scrollState.scrollTo(0)
    }

    var beforeRecording by remember { mutableStateOf(value) }
    var announcedWords by remember { mutableStateOf("") }
    var announceCount by remember { mutableIntStateOf(0) }

    val phase = recording?.phase
    val memory = remember { PhaseMemory(phase) }
    if (phase != memory.phase) {
        memory.wasPhase = memory.phase
        memory.hadFocus = containerHasFocus
        memory.phase = phase
        if (memory.wasPhase == null && phase != null) {
            beforeRecording = value
            announcedWords = ""
            wantsKeyboard = false
        } else if (memory.wasPhase != null && phase == null) {
            if (value != beforeRecording && value.isNotEmpty()) {
                val added =
                    if (beforeRecording.isNotEmpty() && value.startsWith(beforeRecording)) {
                        value.removePrefix(beforeRecording).trim()
                    } else {
                        value
                    }
                if (added.isNotEmpty()) {
                    announcedWords = added
                    announceCount++
                }
            }
        }
    }
    LaunchedEffect(phase) {
        val was = memory.wasPhase
        if (was == phase) return@LaunchedEffect
        memory.wasPhase = phase
        if (was == null && phase != null) {
            keyboard?.hide()
            if (inputMode.inputMode == InputMode.Keyboard) {
                if (phase.isLive() && (fieldHasFocus || endHasFocus || memory.hadFocus)) {
                    endFocus.requestFocus()
                }
            } else {
                fieldFocus.requestFocus()
            }
        } else if (phase?.isLive() == true) {
            if (inputMode.inputMode == InputMode.Keyboard && memory.hadFocus) {
                endFocus.requestFocus()
            }
        } else if (phase == NockerlFieldRecordingPhase.TRANSCRIBING || phase == NockerlFieldRecordingPhase.ERROR) {
            if (memory.hadFocus) fieldFocus.requestFocus()
        } else if (was != null && phase == null) {
            if (memory.hadFocus) fieldFocus.requestFocus()
        }
    }

    val areaHeight = remember { AreaHeight() }
    LaunchedEffect(areaHeight) { areaHeight.live() }

    Box(modifier = modifier.onFocusChanged { containerHasFocus = it.hasFocus }) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Space.space1),
        ) {
            if (showLabel) {
                Text(
                    text = label,
                    modifier = Modifier.clearAndSetSemantics {},
                    style =
                        MaterialTheme.typography.bodySmall
                            .copy(lineHeight = 20.sp, fontWeight = NockerlLabelWeight)
                            .withFullLines(),
                    color = if (enabled) colors.onCard else colors.onCardMuted.copy(alpha = DISABLED_ALPHA),
                )
            }

            TextAreaWell(
                sync = sync,
                label = label,
                placeholder = placeholder,
                errorText = errorText,
                enabled = enabled,
                readOnly = readOnly,
                minLines = min,
                maxLines = max,
                restLimit = restLimit,
                isAtRest = isAtRest,
                isPrompt = isPrompt,
                onMic = onMic,
                micEnabled = micEnabled,
                recording = recording,
                accessory = accessory,
                corner = corner,
                scrollState = scrollState,
                areaHeight = areaHeight,
                fieldFocus = fieldFocus,
                endFocus = endFocus,
                fieldHasFocus = fieldHasFocus,
                wantsKeyboard = wantsKeyboard,
                onFieldFocusChange = { focused ->
                    fieldHasFocus = focused
                    if (!focused && recording == null) wantsKeyboard = true
                },
                onEndFocusChange = { endHasFocus = it },
                onRequestKeyboard = {
                    wantsKeyboard = true
                    keyboard?.show()
                },
                modifier = Modifier.fillMaxWidth(),
            )

            SupportingLine(errorText = errorText, helperText = helperText, enabled = enabled)
        }
        LiveAnnouncements(recording = recording, announcedWords = announcedWords, announceCount = announceCount)
    }
}

private class PhaseMemory(
    var phase: NockerlFieldRecordingPhase?,
) {
    var wasPhase: NockerlFieldRecordingPhase? = phase
    var hadFocus: Boolean = false
}

@Composable
private fun SupportingLine(
    errorText: String?,
    helperText: String?,
    enabled: Boolean,
) {
    val colors = LocalNockerlColors.current
    val style = MaterialTheme.typography.bodySmall.withFullLines()
    if (errorText != null) {
        Row(
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive },
            horizontalArrangement = Arrangement.spacedBy(Space.space1),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = CrossSign,
                contentDescription = null,
                modifier = Modifier.size(12.dp.grownWith(12.sp)),
                tint = colors.onCardError,
            )
            Text(text = errorText, style = style, color = colors.onCardError)
        }
    } else if (helperText != null) {
        Text(
            text = helperText,
            style = style,
            color = if (enabled) colors.onCardMuted else colors.onCardMuted.copy(alpha = DISABLED_ALPHA),
        )
    }
}

@Composable
private fun LiveAnnouncements(
    recording: NockerlFieldRecording?,
    announcedWords: String,
    announceCount: Int,
) {
    // TalkBack only reads changes in a live region that was already there with non-zero size.
    val isError = recording?.phase == NockerlFieldRecordingPhase.ERROR
    val announcement =
        when (recording?.phase) {
            NockerlFieldRecordingPhase.RECORDING -> "Recording started"
            NockerlFieldRecordingPhase.PAUSED -> "Recording paused"
            NockerlFieldRecordingPhase.TRANSCRIBING -> recording.transcribingLabel
            NockerlFieldRecordingPhase.ERROR -> recording.errorMessage.ifBlank { "Recording failed" }
            null -> if (announceCount > 0) announcedWords else ""
        }
    Spacer(
        Modifier.size(1.dp).semantics {
            liveRegion = if (isError) LiveRegionMode.Assertive else LiveRegionMode.Polite
            if (announcement.isNotEmpty()) contentDescription = announcement
        },
    )
}

internal fun NockerlFieldRecordingPhase.toHud(): NockerlRecordingHudPhase =
    when (this) {
        NockerlFieldRecordingPhase.RECORDING -> NockerlRecordingHudPhase.RECORDING
        NockerlFieldRecordingPhase.PAUSED -> NockerlRecordingHudPhase.PAUSED
        NockerlFieldRecordingPhase.TRANSCRIBING -> NockerlRecordingHudPhase.TRANSCRIBING
        NockerlFieldRecordingPhase.ERROR -> NockerlRecordingHudPhase.ERROR
    }

internal fun NockerlFieldRecordingPhase.isLive(): Boolean =
    this == NockerlFieldRecordingPhase.RECORDING || this == NockerlFieldRecordingPhase.PAUSED

private const val REFUSE_DELAY_MS = 300L
