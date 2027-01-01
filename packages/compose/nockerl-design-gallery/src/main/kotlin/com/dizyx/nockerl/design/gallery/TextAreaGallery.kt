package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlFieldRecording
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

private const val SHORT_PROMPT = "Build the third idea, as a page that can be touched"
private const val LONG_PROMPT =
    "Take the sun that goes down behind the peaks, and dig deeper into that one. " +
        "Show how the light changes when it gets lower. It has to work on a narrow screen, " +
        "and from across the room it should be clear how much time is left. " +
        "Show three ways, and one of them should be daring."

private val PromptAmplitudes = listOf(0.02f, 0.2f, 0.06f, 0.3f, 0.1f)

internal fun sampleRecording(
    phase: NockerlFieldRecordingPhase,
    errorMessage: String = "Nothing was heard",
    withRetry: Boolean = true,
) = NockerlFieldRecording(
    phase = phase,
    elapsedLabel = "0:48",
    amplitudes = PromptAmplitudes,
    errorMessage = errorMessage,
    onCancel = {},
    onDone = {},
    onRetry = if (withRetry) ({}) else null,
)

@Composable
private fun AccountAccessory() =
    NockerlButton(
        text = "Studio",
        onClick = {},
        variant = NockerlButtonVariant.GHOST,
        size = NockerlButtonSize.SM,
    )

@Composable
private fun RemoveCorner() =
    NockerlIconButton(
        icon = Icons.Filled.Close,
        contentDescription = "Remove row",
        onClick = {},
        tint = LocalNockerlColors.current.onChromeMuted,
        modifier = Modifier.size(40.dp),
        size = 40.dp,
        iconSize = 18.dp,
    )

/** Plain multi-line text area states: resting with helper, populated, error, and disabled. */
@ShowkaseComposable(name = "TextArea · Plain", group = GROUP, heightDp = 760)
@Preview(heightDp = 760)
@Composable
fun GalleryTextAreaPlain() {
    GalleryGroupFullWidth {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            NockerlTextArea(
                value = "",
                onValueChange = {},
                label = "Notes",
                placeholder = "Describe what the sensor should measure…",
                helperText = "Saved with the station profile.",
                modifier = Modifier.fillMaxWidth(),
            )
            NockerlTextArea(
                value = "Read the soil moisture every ten minutes and open the valve when it drops below 30%.",
                onValueChange = {},
                label = "Notes",
                modifier = Modifier.fillMaxWidth(),
            )
            NockerlTextArea(
                value = "Water",
                onValueChange = {},
                label = "Notes",
                errorText = "Add at least one full sentence.",
                modifier = Modifier.fillMaxWidth(),
            )
            NockerlTextArea(
                value = "Locked station note.",
                onValueChange = {},
                label = "Read-only",
                enabled = false,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun PromptStates(twoColumns: Boolean) {
    val items: List<@Composable () -> Unit> =
        listOf(
            {
                NockerlTextArea(
                    value = "",
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    placeholder = "What should it do?",
                    minLines = 1,
                    onMic = {},
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = SHORT_PROMPT,
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    accessory = { AccountAccessory() },
                    corner = { RemoveCorner() },
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = "",
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    recording = sampleRecording(NockerlFieldRecordingPhase.RECORDING),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = SHORT_PROMPT,
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    accessory = { AccountAccessory() },
                    corner = { RemoveCorner() },
                    recording = sampleRecording(NockerlFieldRecordingPhase.RECORDING),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = "",
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    recording = sampleRecording(NockerlFieldRecordingPhase.TRANSCRIBING),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = "",
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    recording = sampleRecording(NockerlFieldRecordingPhase.ERROR),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = SHORT_PROMPT,
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    minLines = 1,
                    onMic = {},
                    recording =
                        sampleRecording(
                            NockerlFieldRecordingPhase.ERROR,
                            errorMessage = "The microphone belongs to another app right now",
                        ),
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = "",
                    onValueChange = {},
                    label = "What should it do?",
                    showLabel = false,
                    placeholder = "What should it do?",
                    minLines = 1,
                    onMic = {},
                    micEnabled = false,
                    accessory = { AccountAccessory() },
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = LONG_PROMPT,
                    onValueChange = {},
                    label = "What it is for",
                    helperText = "Every session reads it",
                    onMic = {},
                    modifier = Modifier.fillMaxWidth(),
                )
            },
            {
                NockerlTextArea(
                    value = LONG_PROMPT,
                    onValueChange = {},
                    label = "At rest",
                    showLabel = false,
                    minLines = 1,
                    restLines = 2,
                    onMic = {},
                    accessory = { AccountAccessory() },
                    corner = { RemoveCorner() },
                    modifier = Modifier.fillMaxWidth(),
                )
            },
        )

    GalleryGroupFullWidth {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (!twoColumns) {
                for (item in items) item()
            } else {
                for (pair in items.chunked(2)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        for (item in pair) {
                            Column(modifier = Modifier.weight(1f)) { item() }
                        }
                        if (pair.size == 1) Column(modifier = Modifier.weight(1f)) {}
                    }
                }
            }
        }
    }
}

/** Prompt text area with microphone in every recording phase, on a phone. */
@ShowkaseComposable(name = "TextArea · Prompt", group = GROUP, heightDp = 1480)
@Preview(heightDp = 1480)
@Composable
fun GalleryTextAreaPrompt() = PromptStates(twoColumns = false)

/** The same prompt states in two columns on a wide screen. */
@ShowkaseComposable(name = "TextArea · Prompt wide", group = GROUP, widthDp = 900, heightDp = 900)
@Preview(widthDp = 900, heightDp = 900)
@Composable
fun GalleryTextAreaPromptWide() = PromptStates(twoColumns = true)
