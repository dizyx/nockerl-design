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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.semantics.verticalScrollAxisRange
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

private class LastRecording {
    var recording: NockerlFieldRecording? = null
    var isFree: Boolean = false
}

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
    restLimit: Int?,
    isAtRest: Boolean,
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

    // Keep the last recording in a plain holder so meter ticks never compose twice; only fade completion triggers state.
    val last = remember { LastRecording() }
    var fadeTick by remember { mutableIntStateOf(0) }
    if (recording != null) {
        last.recording = recording
        last.isFree = textNow.isEmpty()
    }
    val shownRecording = if (fadeTick >= 0) last.recording else null
    val shownIsFree = last.isFree
    val isOver = shownRecording != null && recording == null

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
        } else if (last.recording != null) {
            if (isStill) {
                saysAlpha.snapTo(0f)
            } else {
                saysAlpha.animateTo(0f, tween(durationMillis = AREA_GOES_MS))
            }
            last.recording = null
            fadeTick++
        }
    }

    val fadeSpec = tween<Float>(durationMillis = if (isStill) 0 else AREA_GOES_MS)
    val contentAlpha by animateFloatAsState(if (isRecording) 0f else 1f, fadeSpec, label = "areaChromeAlpha")
    val fieldAlpha by animateFloatAsState(
        if (isRecording && shownIsFree) 0f else 1f,
        fadeSpec,
        label = "areaFieldAlpha",
    )
    val livePart by animateFloatAsState(
        targetValue = if (isLive) 1f else 0f,
        animationSpec = tween(durationMillis = if (isStill) 0 else COMES_MS, easing = NockerlMotionEasing.standard),
        label = "areaLivePart",
    )

    val anchor = remember { RecordingAnchor() }
    val restDisplay = remember { RestDisplay() }
    val showEnd = (recording == null && onMic != null) || isLive
    val textStyle =
        (if (isPrompt) lightStyle(16.sp, 22.sp) else MaterialTheme.typography.bodyMedium)
            .withFullLines()
            .copy(color = if (enabled) colors.onCard else colors.onCardMuted.copy(alpha = DISABLED_ALPHA))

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
        val hintColor =
            colors.onCardMuted.copy(
                alpha = if (enabled) PLACEHOLDER_ALPHA else PLACEHOLDER_ALPHA * DISABLED_ALPHA,
            )

        val latestWantsKeyboard by rememberUpdatedState(wantsKeyboard)
        val latestRequestKeyboard by rememberUpdatedState(onRequestKeyboard)
        Box(
            modifier =
                Modifier
                    .graphicsLayer { alpha = if (restDisplay.showRest) 0f else fieldAlpha }
                    .pointerInput(isRecording, enabled, readOnly) {
                        if (isRecording) {
                            awaitEachGesture {
                                awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial).consume()
                                do {
                                    val event = awaitPointerEvent(PointerEventPass.Initial)
                                    event.changes.forEach { it.consume() }
                                } while (event.changes.any { it.pressed })
                            }
                            return@pointerInput
                        }
                        if (!enabled || readOnly) return@pointerInput
                        val slop = viewConfiguration.touchSlop
                        awaitEachGesture {
                            val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                            var moved = false
                            var lifted = false
                            while (true) {
                                val event = awaitPointerEvent(PointerEventPass.Initial)
                                val change = event.changes.firstOrNull { it.id == down.id } ?: break
                                if (event.changes.size > 1 || (change.position - down.position).getDistance() > slop) {
                                    moved = true
                                }
                                if (!change.pressed) {
                                    lifted = true
                                    break
                                }
                            }
                            if (lifted && !moved && !latestWantsKeyboard) latestRequestKeyboard()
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
                        // Label lives on a 1dp child inside the field so TalkBack and uiautomator keep it
                        // in the accessibility tree (a 0dp node is pruned) without replacing editable text.
                        // zIndex(1f) keeps a non-duplicate placeholder from covering the 1dp corner.
                        if (label.isNotEmpty()) {
                            Box(Modifier.size(1.dp).zIndex(1f).semantics { text = AnnotatedString(label) })
                        }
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

    val restSlot: @Composable () -> Unit = {
        if (restLimit != null && textNow.isNotEmpty()) {
            BasicText(
                text = textNow,
                style = textStyle,
                maxLines = restLimit,
                overflow = TextOverflow.Ellipsis,
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .clearAndSetSemantics {},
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
                    onClick = { if (active) shownRecording.onCancel() },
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
            val description = pillDescription(shownRecording)
            Box(
                modifier =
                    Modifier
                        .graphicsLayer { alpha = saysAlpha.value }
                        .clearAndSetSemantics {
                            if (!isOver) contentDescription = description
                        },
            ) {
                NockerlRecordingHud(
                    phase = shownRecording.phase.toHud(),
                    elapsedLabel = shownRecording.elapsedLabel,
                    amplitudes = shownRecording.amplitudes,
                    errorMessage = shownRecording.errorMessage,
                    transcribingLabel = shownRecording.transcribingLabel,
                    pausedLabel = shownRecording.pausedLabel,
                    animate = !isStill,
                )
            }
        }
    }

    val againSlot: @Composable () -> Unit = {
        val retry = shownRecording?.takeIf { it.phase == NockerlFieldRecordingPhase.ERROR }?.onRetry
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
            isAtRest,
            isRecording,
            isOver,
            shownIsFree,
            shownRecording?.phase,
            livePart,
            isStill,
        ) {
            TextAreaLayout(
                isPrompt = isPrompt,
                hasCorner = corner != null,
                isAtRest = isAtRest,
                isRecording = isRecording,
                isOver = isOver,
                saysIsFree = shownIsFree,
                saysIsLive = shownRecording?.phase?.isLive() == true,
                saysIsError = shownRecording?.phase == NockerlFieldRecordingPhase.ERROR,
                livePart = livePart,
                isStill = isStill,
                sync = sync,
                areaHeight = areaHeight,
                anchor = anchor,
                restDisplay = restDisplay,
            )
        }

    OnSolid {
        val wellBg = fieldGround(faint = !enabled || readOnly)
        val showFocus = fieldHasFocus && enabled && !readOnly && !isRecording
        val wellBorder =
            when {
                isRecording -> colors.outlineSubtle
                !enabled -> colors.outlineSubtle.copy(alpha = DISABLED_ALPHA)
                errorText != null -> colors.statusError
                showFocus -> colors.accentPrimary
                else -> colors.outlineSubtle
            }
        val wellStyle =
            WellVisualStyle(
                bg = wellBg,
                borderColor = wellBorder,
                borderWidth = AREA_BORDER,
                cornerRadius = NockerlButtonRadius,
                hasFocusRing = showFocus,
            )
        Layout(
            contents =
                listOf(
                    chromeSlot,
                    {
                        Layout(
                            contents =
                                listOf(
                                    {},
                                    fieldSlot,
                                    restSlot,
                                    cornerSlot,
                                    accessorySlot,
                                    cancelSlot,
                                    pillSlot,
                                    againSlot,
                                    endSlot,
                                ),
                            modifier = Modifier.panelRowWell(wellStyle),
                            measurePolicy = policy,
                        )
                    },
                ),
            modifier = modifier,
            measurePolicy = WellBackdropLayout,
        )
    }
}

/** Places the well chrome behind the field content so fork flight can snapshot content without doubling chrome. */
private object WellBackdropLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val backdrop = parts[0].single()
        val content = parts[1].single()
        content.across(width)
        val size = IntSize(content.width, content.height)
        backdrop.fill(size).at(0, 0)
        content.at(0, 0)
        return size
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
