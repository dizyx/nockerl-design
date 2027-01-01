package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.SoftwareKeyboardController
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlFieldRecording
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.components.NockerlTextField
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/** Fake keyboard controller to verify hide/show calls across recording transitions. */
internal class SpyKeyboard : SoftwareKeyboardController {
    var shown = 0
    var hidden = 0
    val events = mutableListOf<String>()

    override fun show() {
        shown++
        events += "show"
    }

    override fun hide() {
        hidden++
        events += "hide"
    }
}

/** Shared mutable host state for [NockerlTextArea] tests. */
internal class AreaHost {
    var value by mutableStateOf("")
    var label by mutableStateOf("What should it do?")
    var showLabel by mutableStateOf(false)
    var placeholder by mutableStateOf<String?>("What should it do?")
    var helperText by mutableStateOf<String?>(null)
    var errorText by mutableStateOf<String?>(null)
    var enabled by mutableStateOf(true)
    var readOnly by mutableStateOf(false)
    var minLines by mutableStateOf(1)
    var maxLines by mutableStateOf(8)
    var restLines by mutableStateOf<Int?>(null)
    var hasMic by mutableStateOf(true)
    var micEnabled by mutableStateOf(true)
    var recording by mutableStateOf<NockerlFieldRecording?>(null)
    var hasAccessory by mutableStateOf(false)
    var accessoryHeight by mutableStateOf<Dp?>(null)
    var hasCorner by mutableStateOf(false)
    var wide by mutableStateOf(380.dp)
    var direction by mutableStateOf(LayoutDirection.Ltr)
    var showOther by mutableStateOf(false)
    var otherValue by mutableStateOf("")

    val heard = mutableListOf<String>()
    var onValueChangeOverride: ((String) -> Unit)? = null
    val keyboard = SpyKeyboard()

    fun says(
        phase: NockerlFieldRecordingPhase,
        error: String = "Nothing was heard",
        withRetry: Boolean = true,
    ): NockerlFieldRecording =
        NockerlFieldRecording(
            phase = phase,
            elapsedLabel = "0:48",
            amplitudes = listOf(0.02f, 0.2f, 0.06f, 0.3f, 0.1f),
            errorMessage = error,
            onCancel = { heard += "cancel" },
            onDone = { heard += "done" },
            onRetry = if (withRetry) ({ heard += "retry" }) else null,
        )

    @Composable
    fun Content() {
        CompositionLocalProvider(
            LocalLayoutDirection provides direction,
            LocalSoftwareKeyboardController provides keyboard,
        ) {
            Column(modifier = Modifier.width(wide)) {
                NockerlTextArea(
                    value = value,
                    onValueChange = { next ->
                        val custom = onValueChangeOverride
                        if (custom != null) {
                            custom(next)
                        } else {
                            heard += "text:$next"
                            value = next
                        }
                    },
                    label = label,
                    modifier = Modifier.fillMaxWidth().testTag("area"),
                    showLabel = showLabel,
                    placeholder = placeholder,
                    helperText = helperText,
                    errorText = errorText,
                    enabled = enabled,
                    readOnly = readOnly,
                    minLines = minLines,
                    maxLines = maxLines,
                    restLines = restLines,
                    onMic = if (hasMic) ({ heard += "mic" }) else null,
                    micEnabled = micEnabled,
                    recording = recording,
                    accessory =
                        if (hasAccessory) {
                            {
                                val tall = accessoryHeight
                                val accMod =
                                    if (tall != null) {
                                        Modifier.height(tall).testTag("accessory")
                                    } else {
                                        Modifier.testTag("accessory")
                                    }
                                NockerlButton(
                                    text = "Studio",
                                    onClick = { heard += "accessory" },
                                    variant = NockerlButtonVariant.GHOST,
                                    size = NockerlButtonSize.SM,
                                    modifier = accMod,
                                )
                            }
                        } else {
                            null
                        },
                    corner =
                        if (hasCorner) {
                            {
                                NockerlIconButton(
                                    icon = Icons.Filled.Close,
                                    contentDescription = "Remove row",
                                    onClick = { heard += "corner" },
                                    tint = LocalNockerlColors.current.onChromeMuted,
                                    modifier = Modifier.size(40.dp).testTag("corner"),
                                    size = 40.dp,
                                    iconSize = 18.dp,
                                )
                            }
                        } else {
                            null
                        },
                )
                if (showOther) {
                    NockerlTextField(
                        value = otherValue,
                        onValueChange = { otherValue = it },
                        label = "Name",
                        modifier = Modifier.fillMaxWidth().testTag("other"),
                    )
                }
            }
        }
    }
}

internal fun manyLines(count: Int): String = (1..count).joinToString("\n") { "Line $it" }

internal fun apart(
    a: Rect,
    b: Rect,
): Boolean =
    a.right <= b.left + 0.5f || b.right <= a.left + 0.5f || a.bottom <= b.top + 0.5f || b.bottom <= a.top + 0.5f

internal fun inside(
    inner: Rect,
    outer: Rect,
): Boolean =
    inner.left >= outer.left - 0.5f &&
        inner.right <= outer.right + 0.5f &&
        inner.top >= outer.top - 0.5f &&
        inner.bottom <= outer.bottom + 0.5f

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.areaRect(): Rect = onNodeWithTag("area").fetchSemanticsNode().place

internal fun hasEditableText() = SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText)

internal fun hasLiveRegion() = SemanticsMatcher.keyIsDefined(SemanticsProperties.LiveRegion)

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.fieldNode() = onNode(hasEditableText())

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.pillNode(description: String) =
    onNode(hasContentDescription(description) and !hasLiveRegion())

/** Draws the Compose root view itself, avoiding multi-window overlays like the cursor handle popup. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rootBitmap(): Bitmap {
    val view = (fieldNode().fetchSemanticsNode().root as ViewRootForTest).view
    val bmp = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
    view.draw(Canvas(bmp))
    return bmp
}

internal data class HeightRun(
    val name: String,
    val heights: List<Int>,
    val from: Int,
    val to: Int,
)
