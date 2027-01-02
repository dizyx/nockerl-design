package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlProjectPage
import com.dizyx.nockerl.design.components.NockerlTool

/** An app with a project that is open, and with what somebody has done there. */
internal class GreenhousePage {
    var name by mutableStateOf("Greenhouse")
    var sessions by mutableStateOf(GreenhouseSessions)
    var open by mutableStateOf("main")
    var tools by mutableStateOf<List<NockerlTool>>(GreenhouseTools)
    var tool by mutableStateOf<String?>(null)
    var defaultToolSheet by mutableStateOf(false)
    var back by mutableStateOf<String?>(null)
    var insets by mutableStateOf(WindowInsets(0))
    var messages: ScrollableState? = null

    /** What stands below the pill, for the `id` of a session. */
    var below: @Composable (session: String) -> Unit by mutableStateOf({})

    /** How high the list of files is. */
    var high by mutableStateOf(120.dp)

    /** What the app has heard, and how much room the pill has taken from the chat. */
    val heard = mutableListOf<String>()
    var top = 0.dp
    lateinit var system: OnBackPressedDispatcher
    lateinit var inputs: InputModeManager

    @Composable
    fun Page(chat: @Composable (session: String, top: Dp) -> Unit = { _, _ -> }) {
        inputs = LocalInputModeManager.current
        NockerlProjectPage(
            name = name,
            sessions = sessions,
            open = open,
            onOpen = {
                heard += "opens $it"
                open = it
            },
            tools = tools,
            tool = tool,
            onTool = {
                heard += "tool $it"
                tool = it
            },
            toolPage = { id, end -> Tool(id, end) },
            back = back,
            onBack = {
                heard += "back"
                back = null
            },
            messages = messages,
            below = below,
            insets = insets,
            defaultToolSheet = defaultToolSheet,
        ) { session, top ->
            this.top = top
            Box(Modifier.fillMaxSize().testTag("chat $session")) { chat(session, top) }
        }
    }

    @Composable
    private fun Tool(
        id: String,
        end: Dp,
    ) {
        system = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
        Box(Modifier.testTag(id).padding(bottom = end)) {
            Spacer(Modifier.fillMaxWidth().height(if (id == "tasks") 300.dp else high))
        }
    }
}

/** Everything that a screen reader says about this button. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.toolButton(name: String) =
    onNode(
        SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button) and
            hasContentDescription(name, substring = true),
    )

/** Somebody goes there with the keys of a keyboard, and presses Enter. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.enterByKeys(
    app: GreenhousePage,
    node: SemanticsNodeInteraction,
) {
    runOnIdle { app.inputs.requestInputMode(InputMode.Keyboard) }
    node.requestFocus()
    waitForIdle()
    node.performKeyInput { pressKey(Key.Enter) }
    waitForIdle()
}

/** The tools that stand in the pill, behind its sessions. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.inPill(tools: List<NockerlTool> = GreenhouseTools): List<String> =
    tools.map { it.label }.filter { name ->
        onAllNodes(
            SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button) and
                hasContentDescription(name, substring = true),
        ).fetchSemanticsNodes().isNotEmpty()
    }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.isPaneThere(title: String = "Tasks, Files"): Boolean =
    onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, title))
        .fetchSemanticsNodes()
        .isNotEmpty()

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.chatPlace(session: String = "main"): Rect =
    onNodeWithTag("chat $session").fetchSemanticsNode().place

/** The pane is an area of its own for a screen reader, with the names of all of its pages. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.paneNode(title: String = "Tasks, Files") =
    onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, title)).fetchSemanticsNode()
