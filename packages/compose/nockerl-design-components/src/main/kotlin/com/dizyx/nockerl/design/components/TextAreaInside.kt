package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.semantics.verticalScrollAxisRange
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

private data class HeldRecording(
    val recording: NockerlFieldRecording,
    val isFree: Boolean,
)

@Composable
internal fun TextAreaWell(
    sync: TextSync,
    label: String,
    placeholder: String?,
    errorText: String?,
    enabled: Boolean,
    readOnly: Boolean,
    minLines: Int,
    maxLines: Int,
    isPrompt: Boolean,
    onMic: (() -> Unit)?,
    micEnabled: Boolean,
    recording: NockerlFieldRecording?,
    accessory: (@Composable () -> Unit)?,
    corner: (@Composable () -> Unit)?,
    scrollState: ScrollState,
    areaHeight: AreaHeight,
    fieldFocus: FocusRequester,
    endFocus: FocusRequester,
    fieldHasFocus: Boolean,
    wantsKeyboard: Boolean,
    onFieldFocusChange: (Boolean) -> Unit,
    onEndFocusChange: (Boolean) -> Unit,
    onRequestKeyboard: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val isStill = animationsAreOff()
    val isRecording = recording != null
    val isLive = recording?.phase?.isLive() == true
    val textNow = sync.state.text.toString()

    // Keep the last recording while it fades out over 160 ms so the pill vanishes where it stood.
    var held by remember { mutableStateOf<HeldRecording?>(null) }
    var wasRecording by remember { mutableStateOf(isRecording) }
    if (recording != null) {
        val isFree = textNow.isEmpty()
        if (held?.recording != recording || held?.isFree != isFree || !wasRecording) {
            held = HeldRecording(recording, isFree)
        }
    }
    wasRecording = isRecording
    val isOver = held != null && recording == null

    val saysAlpha = remember { Animatable(if (recording != null) 1f else 0f) }
    LaunchedEffect(isRecording, isStill) {
        if (isRecording) {
            if (isStill) {
                saysAlpha.snapTo(1f)
            } else {
                saysAlpha.animateTo(
                    targetValue = 1f,
                    animationSpec = tween(durationMillis = COMES_MS, delayMillis = COMES_DELAY_MS),
                )
            }
        } else if (held != null) {
            if (isStill) {
                saysAlpha.snapTo(0f)
            } else {
                saysAlpha.animateTo(0f, tween(durationMillis = AREA_GOES_MS))
            }
            held = null
        }
    }

    val fadeSpec = tween<Float>(durationMillis = if (isStill) 0 else AREA_GOES_MS)
    val contentAlpha by animateFloatAsState(if (isRecording) 0f else 1f, fadeSpec, label = "areaChromeAlpha")
    val fieldAlpha by animateFloatAsState(
        if (isRecording && held?.isFree == true) 0f else 1f,
        fadeSpec,
        label = "areaFieldAlpha",
    )
    val livePart by animateFloatAsState(
        targetValue = if (isLive) 1f else 0f,
        animationSpec = tween(durationMillis = if (isStill) 0 else COMES_MS, easing = NockerlMotionEasing.standard),
        label = "areaLivePart",
    )

    val anchor = remember { RecordingAnchor() }
    val clipBox = remember { TextClipBox() }
    val shownRecording = held
    val showEnd = (recording == null && onMic != null) || isLive

    val chromeSlot: @Composable () -> Unit = {
        WellChrome(
            isPrompt = isPrompt,
            enabled = enabled,
            readOnly = readOnly,
            isFocused = fieldHasFocus,
            isRecording = isRecording,
            hasError = errorText != null,
            onTapBeside = {
                sync.moveCursorToEnd()
                fieldFocus.requestFocus()
                onRequestKeyboard()
            },
        )
    }

    val fieldSlot: @Composable () -> Unit = {
        val textStyle =
            (if (isPrompt) lightStyle(16.sp, 22.sp) else MaterialTheme.typography.bodyMedium)
                .withFullLines()
                .copy(color = if (enabled) colors.onCard else colors.onCardMuted.copy(alpha = DISABLED_ALPHA))
        val hintColor =
            colors.onCardMuted.copy(
                alpha = if (enabled) PLACEHOLDER_ALPHA else PLACEHOLDER_ALPHA * DISABLED_ALPHA,
            )

        Box(
            modifier =
                Modifier
                    .graphicsLayer { alpha = fieldAlpha }
                    .drawWithContent {
                        if (clipBox.maxHeight < size.height) {
                            clipRect(0f, 0f, size.width, clipBox.maxHeight.toFloat()) {
                                this@drawWithContent.drawContent()
                            }
                        } else {
                            drawContent()
                        }
                    }.pointerInput(isRecording, enabled, readOnly) {
                        awaitEachGesture {
                            val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                            if (isRecording) {
                                down.consume()
                                do {
                                    val event = awaitPointerEvent(PointerEventPass.Initial)
                                    event.changes.forEach { it.consume() }
                                } while (event.changes.any { it.pressed })
                            } else if (enabled && !readOnly) {
                                onRequestKeyboard()
                            }
                        }
                    },
        ) {
            BasicTextField(
                state = sync.state,
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .focusRequester(fieldFocus)
                        .onFocusChanged { onFieldFocusChange(it.isFocused) }
                        .semantics {
                            if (errorText != null) error(errorText)
                            if (scrollState.maxValue > 0) {
                                verticalScrollAxisRange =
                                    ScrollAxisRange(
                                        value = { scrollState.value.toFloat() },
                                        maxValue = { scrollState.maxValue.toFloat() },
                                    )
                            }
                        },
                enabled = enabled,
                readOnly = readOnly || isRecording,
                textStyle = textStyle,
                keyboardOptions = KeyboardOptions(showKeyboardOnFocus = wantsKeyboard),
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = minLines, maxHeightInLines = maxLines),
                cursorBrush = SolidColor(if (errorText != null) colors.statusError else colors.accentPrimary),
                scrollState = scrollState,
                decorator = { innerTextField ->
                    Box {
                        // Label lives on a child inside the field so TalkBack binds it as hint, never replacing text.
                        Box(Modifier.semantics { text = AnnotatedString(label) })
                        if (textNow.isEmpty() && placeholder != null) {
                            val hideDuplicate =
                                if (placeholder == label) Modifier.clearAndSetSemantics {} else Modifier
                            Text(
                                text = placeholder,
                                modifier = hideDuplicate,
                                style = textStyle,
                                color = hintColor,
                            )
                        }
                        innerTextField()
                    }
                },
            )
        }
    }

    val cornerSlot: @Composable () -> Unit = {
        if (corner != null) {
            InertWhileRecording(isRecording = isRecording, alpha = contentAlpha) { corner() }
        }
    }

    val accessorySlot: @Composable () -> Unit = {
        if (accessory != null) {
            InertWhileRecording(isRecording = isRecording, alpha = contentAlpha) { accessory() }
        }
    }

    val cancelSlot: @Composable () -> Unit = {
        if (shownRecording != null) {
            val active = !isOver
            Box(
                modifier =
                    Modifier
                        .graphicsLayer { alpha = saysAlpha.value }
                        .then(if (active) Modifier else Modifier.clearAndSetSemantics {})
                        .focusProperties { canFocus = active },
            ) {
                NockerlButton(
                    text = "Cancel",
                    onClick = { if (active) shownRecording.recording.onCancel() },
                    variant = NockerlButtonVariant.GHOST,
                    enabled = active,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    maxLines = 1,
                )
            }
        }
    }

    val pillSlot: @Composable () -> Unit = {
        if (shownRecording != null) {
            val rec = shownRecording.recording
            val description = pillDescription(rec)
            Box(
                modifier =
                    Modifier
                        .graphicsLayer { alpha = saysAlpha.value }
                        .clearAndSetSemantics {
                            if (!isOver) {
                                contentDescription = description
                                if (rec.phase == NockerlFieldRecordingPhase.TRANSCRIBING) {
                                    liveRegion = LiveRegionMode.Polite
                                } else if (rec.phase == NockerlFieldRecordingPhase.ERROR) {
                                    liveRegion = LiveRegionMode.Assertive
                                }
                            }
                        },
            ) {
                NockerlRecordingHud(
                    phase = rec.phase.toHud(),
                    elapsedLabel = rec.elapsedLabel,
                    amplitudes = rec.amplitudes,
                    errorMessage = rec.errorMessage,
                    transcribingLabel = rec.transcribingLabel,
                    pausedLabel = rec.pausedLabel,
                    animate = !isStill,
                )
            }
        }
    }

    val againSlot: @Composable () -> Unit = {
        val retry = shownRecording?.recording?.takeIf { it.phase == NockerlFieldRecordingPhase.ERROR }?.onRetry
        if (retry != null) {
            val active = !isOver
            Box(
                modifier =
                    Modifier
                        .graphicsLayer { alpha = saysAlpha.value }
                        .then(if (active) Modifier else Modifier.clearAndSetSemantics {})
                        .focusProperties { canFocus = active },
            ) {
                NockerlButton(
                    text = "Try again",
                    onClick = { if (active) retry() },
                    variant = NockerlButtonVariant.GHOST,
                    enabled = active,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    maxLines = 1,
                )
            }
        }
    }

    val endSlot: @Composable () -> Unit = {
        if (showEnd) {
            EndButton(
                label = label,
                isLive = isLive,
                isFocused = fieldHasFocus && !isRecording && enabled && !readOnly,
                enabled = isLive || (enabled && !readOnly && micEnabled),
                isStill = isStill,
                focusRequester = endFocus,
                onFocusChange = onEndFocusChange,
                onClick = {
                    if (isLive) recording.onDone() else onMic?.invoke()
                },
            )
        }
    }

    val policy =
        remember(
            isPrompt,
            corner != null,
            isRecording,
            isOver,
            shownRecording?.isFree,
            shownRecording?.recording?.phase,
            livePart,
            isStill,
        ) {
            TextAreaLayout(
                isPrompt = isPrompt,
                hasCorner = corner != null,
                isRecording = isRecording,
                isOver = isOver,
                saysIsFree = shownRecording?.isFree == true,
                saysIsLive = shownRecording?.recording?.phase?.isLive() == true,
                saysIsError = shownRecording?.recording?.phase == NockerlFieldRecordingPhase.ERROR,
                livePart = livePart,
                isStill = isStill,
                sync = sync,
                areaHeight = areaHeight,
                anchor = anchor,
                clipBox = clipBox,
            )
        }

    OnSolid {
        Layout(
            contents =
                listOf(
                    chromeSlot,
                    fieldSlot,
                    cornerSlot,
                    accessorySlot,
                    cancelSlot,
                    pillSlot,
                    againSlot,
                    endSlot,
                ),
            modifier = modifier,
            measurePolicy = policy,
        )
    }
}

private fun pillDescription(rec: NockerlFieldRecording): String =
    when (rec.phase) {
        NockerlFieldRecordingPhase.RECORDING ->
            if (rec.elapsedLabel.isNotBlank()) "Recording, ${rec.elapsedLabel}" else "Recording"
        NockerlFieldRecordingPhase.PAUSED ->
            if (rec.elapsedLabel.isNotBlank()) "${rec.pausedLabel}, ${rec.elapsedLabel}" else rec.pausedLabel
        NockerlFieldRecordingPhase.TRANSCRIBING -> rec.transcribingLabel
        NockerlFieldRecordingPhase.ERROR -> rec.errorMessage.ifBlank { "Recording failed" }
    }

private const val PLACEHOLDER_ALPHA = 0.70f
private const val COMES_MS = 210
private const val COMES_DELAY_MS = 70
