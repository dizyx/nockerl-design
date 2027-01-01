package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.WindowInfo
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlTextField
import com.dizyx.nockerl.design.components.NockerlWindow
import com.dizyx.nockerl.design.components.NockerlWindowSize

/** An app with a window for a new task. What somebody types lives here, as it should. */
internal class TaskWindow {
    var isOpen by mutableStateOf(true)
    var title by mutableStateOf("New task")
    var confirm by mutableStateOf<String?>("Create task")
    var isReady by mutableStateOf(true)
    var isSaving by mutableStateOf(false)
    var size by mutableStateOf(NockerlWindowSize.MD)
    var hasActions by mutableStateOf(false)

    /** The app leaves it open, whatever somebody does. */
    var stays by mutableStateOf(false)

    /** Instead of the form. */
    var words by mutableStateOf<String?>(null)
    var name by mutableStateOf("Water the tomatoes")
    var text by mutableStateOf("## What it needs\n\n- Water in the morning\n- `+` and `-` stay in front")

    /** So many more fields. */
    var steps by mutableIntStateOf(0)

    /** How large the screen is by now, when somebody has unfolded his phone. */
    var screen by mutableStateOf<IntSize?>(null)

    private val said = mutableListOf<String>()

    fun heard(): List<String> = said.toList().also { said.clear() }

    @Composable
    fun Show() {
        val own = LocalWindowInfo.current
        val unfolded =
            screen?.let {
                object : WindowInfo by own {
                    override val containerSize = it
                }
            }
        if (isOpen) CompositionLocalProvider(LocalWindowInfo provides (unfolded ?: own)) { Window() }
    }

    @Composable
    private fun Window() =
        NockerlWindow(
            onDismissRequest = {
                said += "dismiss"
                isOpen = stays
            },
            title = title,
            confirmLabel = confirm,
            onConfirm = { said += "confirm" },
            confirmEnabled = isReady,
            isLoading = isSaving,
            size = size,
            actions =
                if (hasActions) {
                    { NockerlIconButton(Icons.Default.Edit, "Edit", { said += "edit" }, size = 32.dp) }
                } else {
                    null
                },
        ) {
            words?.lines()?.forEach { Text(it) } ?: Form()
        }

    @Composable
    private fun Form() {
        NockerlTextField(name, { name = it }, Modifier.fillMaxWidth(), label = "Name")
        Two({ Select("Workspace", "Garden", "Kitchen", it) }, { Select("Project", "Greenhouse", "Orchard", it) })
        Two({ Select("Priority", "High", "Low", it) }, { NockerlTextField("", {}, it, "Until", "No date") })
        NockerlTextField(
            value = text,
            onValueChange = { text = it },
            modifier = Modifier.fillMaxWidth().heightIn(min = 160.dp),
            label = "What it is about, in Markdown",
            singleLine = false,
            maxLines = 6,
        )
        repeat(steps) { NockerlTextField("", {}, Modifier.fillMaxWidth(), label = "Step ${it + 1}") }
    }

    @Composable
    private fun Two(
        one: @Composable (Modifier) -> Unit,
        other: @Composable (Modifier) -> Unit,
    ) = Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Bottom) {
        one(Modifier.weight(1f))
        other(Modifier.weight(1f))
    }

    @Composable
    private fun Select(
        label: String,
        chosen: String,
        other: String,
        modifier: Modifier,
    ) = NockerlSelect(label, listOf(chosen, other), chosen, onSelect = {}, optionLabel = { it }, modifier = modifier)
}

/** Where the window stands. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.windowPlace(): Rect =
    onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle)).fetchSemanticsNode().boundsInRoot

/** The keyboard of the phone in the window that lies on top, so many pixels high. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.keyboardInWindow(high: Int) {
    val top = (onAllNodes(isRoot())[windows() - 1].fetchSemanticsNode().root as ViewRootForTest).view
    val insets = WindowInsetsCompat.Builder().setInsets(WindowInsetsCompat.Type.ime(), Insets.of(0, 0, 0, high)).build()
    runOnIdle { ViewCompat.dispatchApplyWindowInsets(top, insets) }
    waitForIdle()
}
