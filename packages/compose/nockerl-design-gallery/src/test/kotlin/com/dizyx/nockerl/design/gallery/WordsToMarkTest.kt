package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import android.widget.Magnifier
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.dragAndDrop
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements

/** In whatever opens its words, somebody can mark a piece of them and copy it. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi", shadows = [NoMagnifier::class])
class WordsToMarkTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
    private var held = 0
    private var tapped = 0
    private var copies = 0
    private lateinit var input: InputModeManager

    @Before
    fun host() = declareHostActivity()

    private val opened: Map<String, @Composable () -> Unit> =
        mapOf(
            "a gray line" to { NockerlSystemLine("Job completed", fullText = WORDS, defaultExpanded = true) },
            "a gray line that copies" to
                { NockerlSystemLine("Job completed", fullText = WORDS, defaultExpanded = true, onCopy = {}) },
            "a long one" to
                { NockerlSystemLine("Job", fullText = "$WORDS\n" + "more\n".repeat(40), defaultExpanded = true) },
            "a thought" to { NockerlThinking(text = WORDS, defaultExpanded = true) },
            "a thought that copies" to { NockerlThinking(text = WORDS, defaultExpanded = true, onCopy = {}) },
            "a result of a subagent" to { NockerlSubagentCard(title = "Look", result = WORDS) },
            "a second line of a tool" to
                {
                    val second = NockerlToolSecondLine("$WORDS, and there it goes on for quite some time")
                    NockerlToolCard("Read", PencilIcon, secondLine = second, defaultExpanded = true)
                },
            "a fact" to { NockerlKeyValue(listOf(NockerlKeyValueItem("Where", WORDS))) },
        )

    @Test
    fun `holding a word marks it, and nothing around it hears of the finger`() {
        for ((name, part) in opened) {
            show(part) {
                hold(words().topLeft + Offset(12f, 9f))
                assertTrue("$name: its handles", windows() > 1)
                copy()
                assertEquals(name, "The", copied())
                assertEquals("$name: what it stands in", listOf(0, 0), listOf(held, tapped))
            }
        }
    }

    @Test
    fun `a piece over several lines is copied as it is, also beside a copy sign`() {
        for ((name, part) in opened) {
            show(part) {
                val place = words()
                assertTrue("$name: $place", place.height > 38)
                onAllNodes(isRoot()).onFirst().performMouseInput {
                    dragAndDrop(place.topLeft + Offset(0.5f, 9f), place.topLeft + Offset(place.width - 1, 50f))
                }
                waitForIdle()
                copy()
                val copied = copied().orEmpty()
                assertTrue("$name: $copied", copied.length > 60 && "$WORDS\nmore".startsWith(copied))
            }
        }
    }

    @Test
    fun `a tap on the line still closes it, also while a word is marked`() {
        for (isMarked in listOf(false, true)) {
            show(
                { NockerlSystemLine("Job completed", fullText = WORDS, defaultExpanded = true, onCopy = { tapped++ }) },
            ) {
                if (isMarked) hold(words().topLeft + Offset(12f, 9f))

                fun line() = onNode(hasContentDescription("Job completed", substring = true) and !hasCopy)
                onAllNodes(isRoot()).onFirst().performTouchInput { click(line().fetchSemanticsNode().place.center) }
                waitForIdle()
                assertEquals(
                    "Collapsed",
                    line().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
                )
                assertEquals("nothing is left of it", 1, windows())
            }
        }
    }

    @Test
    fun `the copy sign and the button for the rest work as before`() {
        show({
            NockerlSystemLine(
                "Job",
                fullText = "$WORDS\n" + "more\n".repeat(40),
                defaultExpanded = true,
                onCopy = { copies++ },
            )
        }) {
            onNode(hasCopy).performTouchInput { click() }
            assertEquals(1, copies)
            val before = words().height
            onNode(
                hasContentDescription("Show all", substring = true) and hasClickAction(),
            ).performTouchInput { click() }
            waitForIdle()
            assertTrue(words().height > before)
        }
    }

    @Test
    fun `whatever an app puts into the box hears its taps`() {
        show({
            NockerlSystemLine("Job completed", fullText = WORDS, defaultExpanded = true) {
                NockerlToolCard("Read", PencilIcon) { Text("inside") }
            }
        }) {
            onNode(hasContentDescription("Read", substring = true)).performTouchInput { click() }
            waitForIdle()
            onNode(hasText("inside")).assertExists()
        }
    }

    @Test
    fun `a keyboard stops at the line and at its buttons, and not at the words`() {
        show({ NockerlSystemLine("Job completed", fullText = WORDS, defaultExpanded = true, onCopy = {}) }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            val stops =
                List(3) {
                    onAllNodes(isRoot()).onFirst().performKeyInput { pressKey(Key.Tab) }
                    waitForIdle()
                    val now = onNode(isFocused()).fetchSemanticsNode().config
                    now.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
                }
            // The last one is what all of this stands in here.
            assertEquals(listOf("Job completed", "Copy: Job completed", null), stops)
        }
    }

    private fun show(
        part: @Composable () -> Unit,
        test: ComposeUiTest.() -> Unit,
    ) {
        held = 0
        tapped = 0
        copies = 0
        clipboard.clearPrimaryClip()
        showInChat(content = {
            input = LocalInputModeManager.current
            Box(Modifier.combinedClickable(onLongClick = { held++ }) { tapped++ }.padding(12.dp)) { part() }
        }) { test() }
    }

    /** Where the words stand. What is cut off in a row has the same ones, and is lower. */
    private fun ComposeUiTest.words(): Rect =
        onAllNodes(hasText("The notes", substring = true), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .map { it.place }
            .maxBy { it.height }

    private fun ComposeUiTest.hold(at: Offset) {
        onAllNodes(isRoot()).onFirst().performTouchInput { longClick(at) }
        waitForIdle()
    }

    private fun ComposeUiTest.copy() {
        onAllNodes(isRoot()).onFirst().performKeyInput { withKeyDown(Key.CtrlLeft) { pressKey(Key.C) } }
        waitForIdle()
    }

    private fun copied(): String? =
        clipboard.primaryClip
            ?.getItemAt(0)
            ?.text
            ?.toString()

    private val hasCopy = hasContentDescription("Copy", substring = true)

    private companion object {
        const val WORDS = "The notes for all of them are in research/wide-screens/closed-fold.md, and the job is done"
    }
}

/** Robolectric has no surface for the glass above a finger, and closing it fails there. */
@Implements(Magnifier::class)
class NoMagnifier {
    @Suppress("UNUSED_PARAMETER")
    @Implementation
    fun show(
        x: Float,
        y: Float,
    ) = Unit

    @Suppress("UNUSED_PARAMETER")
    @Implementation
    fun show(
        x: Float,
        y: Float,
        glassX: Float,
        glassY: Float,
    ) = Unit

    @Implementation
    fun update() = Unit

    @Implementation
    fun dismiss() = Unit
}
