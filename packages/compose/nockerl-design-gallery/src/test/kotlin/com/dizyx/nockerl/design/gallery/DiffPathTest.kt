package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import android.graphics.Bitmap
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.LongPress
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.rightClick
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.REGULAR
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The name of the file above a change: a tap opens it, and holding it copies its path. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class DiffPathTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
    private val felt = mutableListOf<HapticFeedbackType>()
    private var opened = 0
    private var above = 0

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap on the name opens the file, and one on its folder does nothing`() {
        eachKind { size, isLink ->
            show(size, isLink) {
                val name = name().place
                tap(name.center)
                assertEquals(if (isLink) 1 else 0, opened)
                tap(name.centerLeft - Offset(30f, 0f))
                assertEquals("on the folder", if (isLink) 1 else 0, opened)
                assertEquals("nothing is copied", null, copied())
            }
        }
    }

    @Test
    fun `a finger hits 44 around the name, and nothing gets higher for that`() {
        for (size in WithHead) {
            val heights = mutableListOf<Float>()
            for (isLink in listOf(true, false)) {
                show(size, isLink) {
                    heights +=
                        onRoot()
                            .fetchSemanticsNode()
                            .children
                            .sumOf { it.place.height.toDouble() }
                            .toFloat()
                }
            }
            assertEquals("$size", heights[1], heights[0])
            show(size, isLink = true) {
                val x = name().place.center.x
                val hits =
                    (0..160).filter { y ->
                        opened = 0
                        tap(Offset(x, y + 0.5f))
                        opened == 1
                    }
                assertTrue("$size: $hits", hits.size >= 44)
                assertEquals("$size: without a hole", hits.last() - hits.first() + 1, hits.size)
            }
        }
    }

    @Test
    fun `whatever stands right above the box keeps every finger that is on it`() {
        for (size in WithHead) {
            show(size, isClose = true) {
                val x = name().place.center.x
                tap(Offset(x, ABOVE - 0.5f))
                assertEquals("$size", listOf(1, 0), listOf(above, opened))
                tap(Offset(x, ABOVE + 0.5f))
                assertEquals("$size", listOf(1, 1), listOf(above, opened))
            }
        }
    }

    @Test
    fun `holding the name copies the whole path with one tick, says so for a moment, and opens nothing`() {
        eachKind { size, isLink ->
            show(size, isLink) {
                mainClock.autoAdvance = false
                repeat(2) { time ->
                    hold(name().place.center)
                    assertEquals("$size, $time", PATH, copied())
                    assertEquals("$size, $time", listOf(LongPress), felt)
                    assertEquals(
                        "$size, $time",
                        "Copied",
                        name().config.getOrNull(SemanticsProperties.StateDescription),
                    )
                    after(2_100)
                    assertEquals("$size, $time", null, name().config.getOrNull(SemanticsProperties.StateDescription))
                    felt.clear()
                    clipboard.clearPrimaryClip()
                }
                assertEquals(0, opened)
            }
        }
    }

    @Test
    fun `what is copied is the path as it is, also a strange one`() {
        val paths = listOf("a.ts", "src/", "C:\\app\\Main.kt", "src/\u202Ea.ts", "src/\u05D0\u05D1.ts", "a b/c d.md")
        for (path in paths) {
            show(path = path) {
                hold(name().place.center)
                assertEquals(path, copied())
                tap(name().place.center)
                assertEquals(path, 1, opened)
            }
        }
    }

    @Test
    fun `with a mouse, the right button copies the path, and the name has a ground under it`() {
        eachKind { size, isLink ->
            show(size, isLink) {
                val name = name().place
                val beside = name.centerLeft - Offset(2f, 0f)
                val ground = screenshot().at(beside)
                onRoot().performMouseInput { moveTo(name.center) }
                waitForIdle()
                assertEquals("$size", isLink, screenshot().at(beside) != ground)
                onRoot().performMouseInput { rightClick(name.center) }
                waitForIdle()
                assertEquals("$size", listOf(PATH, 0), listOf(copied(), opened))
                onRoot().performMouseInput { click(name.center) }
                waitForIdle()
                assertEquals("$size", if (isLink) 1 else 0, opened)
                onRoot().performMouseInput {
                    // A phone says again where the mouse is, as soon as its button is up.
                    moveTo(name.center + Offset(3f, 0f))
                    moveTo(Offset(name.center.x, 600f))
                }
                waitForIdle()
                assertEquals("$size", ground, screenshot().at(beside))
            }
        }
    }

    @Test
    fun `with a keyboard, Enter opens the file, and the menu key copies the path`() {
        lateinit var input: InputModeManager
        show(more = { input = LocalInputModeManager.current }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNode(Name).requestFocus()
            onNode(Name).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf(1, null), listOf(opened, copied()))
            onNode(Name).performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            assertEquals(listOf(1, PATH), listOf(opened, copied()))
        }
    }

    @Test
    fun `a screen reader hears the path, and what a tap and holding do`() {
        eachKind { size, isLink ->
            show(size, isLink) {
                val name = name().config
                assertEquals(listOf(PATH), name[SemanticsProperties.Text].map { it.text })
                assertEquals(Role.Button.takeIf { isLink }, name.getOrNull(SemanticsProperties.Role))
                val said =
                    listOf(
                        SemanticsActions.OnClick,
                        SemanticsActions.OnLongClick,
                    ).map { name.getOrNull(it)?.label }
                assertEquals(listOf("Open the file".takeIf { isLink }, "Copy the path"), said)
                runOnIdle { name[SemanticsActions.OnLongClick].action?.invoke() }
                waitForIdle()
                assertEquals(PATH, copied())
                assertEquals(
                    "it is said once",
                    1,
                    onAllNodes(hasText("reconnect.ts", substring = true)).fetchSemanticsNodes().size,
                )
            }
        }
    }

    @Test
    fun `a check stands right behind the name for two seconds, and nothing moves for it`() {
        eachKind { size, isLink ->
            show(size, isLink) {
                val (name, facts) = name().place to facts()
                mainClock.autoAdvance = false
                assertEquals("$size", null, check())
                hold(name.center)
                val check = checkNotNull(check())
                assertTrue("$size: $check behind $name", check.left - name.right in 8f..12f)
                assertTrue("$size: $check beside $name", check.top >= name.top && check.bottom <= name.bottom)
                assertEquals("$size", listOf(name, facts), listOf(name().place, facts()))
                after(1_700)
                assertEquals("$size: still", check, check())
                after(500)
                assertEquals("$size: gone", null, check())
            }
        }
    }

    @Test
    fun `when the name fills its line, the check lies on its end and never on what is behind it`() {
        for (size in WithHead) {
            for (letters in 1..40 step 3) {
                show(size, path = "src/${"a".repeat(letters)}.ts", width = 300.dp) {
                    hold(name().place.center)
                    val check = checkNotNull(check())
                    assertTrue("$size, $letters: $check and ${facts()}", check.right <= facts().left - 8f)
                }
            }
        }
    }

    @Test
    fun `in a card that is a button, a name that is no link lets a tap through, and only holding stays here`() {
        for (isLink in listOf(true, false)) {
            show(SLIM, isLink, isInButton = true) {
                tap(name().place.center)
                assertEquals(listOf(if (isLink) 0 else 1, if (isLink) 1 else 0), listOf(above, opened))
                hold(name().place.center)
                assertEquals(PATH, copied())
                assertEquals(listOf(if (isLink) 0 else 1, if (isLink) 1 else 0), listOf(above, opened))
            }
        }
    }

    @Test
    fun `in a message whose words can be marked, holding the name marks nothing`() {
        for (isLink in listOf(true, false)) {
            show(isLink = isLink, isInMessage = true) {
                hold(name().place.center)
                assertEquals(PATH, copied())
                assertEquals("no handles of a selection", 1, windows())
            }
        }
    }

    private fun eachKind(test: (NockerlCodeBlockSize, isLink: Boolean) -> Unit) {
        for (size in WithHead) for (isLink in listOf(true, false)) test(size, isLink)
    }

    private fun show(
        size: NockerlCodeBlockSize = REGULAR,
        isLink: Boolean = true,
        path: String = PATH,
        width: Dp = 380.dp,
        isClose: Boolean = false,
        isInButton: Boolean = false,
        isInMessage: Boolean = false,
        more: @Composable () -> Unit = {},
        test: ComposeUiTest.() -> Unit,
    ) {
        felt.clear()
        opened = 0
        above = 0
        clipboard.clearPrimaryClip()
        val hand =
            object : HapticFeedback {
                override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                    felt += hapticFeedbackType
                }
            }
        showInChat(content = {
            more()
            CompositionLocalProvider(LocalHapticFeedback provides hand) {
                val diff = @Composable {
                    val open = { opened++ }.takeIf { isLink }
                    NockerlDiff(
                        "a",
                        "b",
                        Modifier.width(width),
                        path = path,
                        size = size,
                        onOpen = open?.let { opens -> { opens() } },
                    )
                }
                if (isClose) Box(Modifier.fillMaxWidth().height(ABOVE.dp).clickable { above++ })
                when {
                    isInMessage -> NockerlMessage(from = AGENT) { diff() }
                    isInButton -> Box(Modifier.clickable { above++ }.padding(20.dp)) { diff() }
                    else -> Column(Modifier.padding(top = if (isClose) 0.dp else ABOVE.dp)) { diff() }
                }
            }
        }) { test() }
    }

    private fun ComposeUiTest.name(): SemanticsNode = onNode(Name, useUnmergedTree = true).fetchSemanticsNode()

    /** How many lines are new and old, at the end of the head. */
    private fun ComposeUiTest.facts(): Rect =
        onNode(hasContentDescription("1 new line, 1 old line")).fetchSemanticsNode().place

    private fun ComposeUiTest.tap(at: Offset) {
        onRoot().performTouchInput { click(at) }
        waitForIdle()
    }

    private fun ComposeUiTest.hold(at: Offset) {
        onRoot().performTouchInput { longClick(at) }
        after(100)
    }

    private fun ComposeUiTest.after(time: Long) {
        waitForIdle()
        mainClock.advanceTimeBy(time)
        waitForIdle()
    }

    private fun copied(): String? =
        clipboard.primaryClip
            ?.getItemAt(0)
            ?.text
            ?.toString()

    /** Where the check is. It has the pure cyan, and in the one of a link is some of the ink. */
    private fun ComposeUiTest.check(): Rect? {
        val screen = screenshot()
        val found =
            (0 until 200)
                .flatMap { y -> (0 until facts().left.toInt()).map { x -> x to y } }
                .filter { (x, y) -> Color(screen.getPixel(x, y)).run { green > 0.4f && red * 5 < green } }
        if (found.isEmpty()) return null
        val (xs, ys) = found.map { it.first.toFloat() } to found.map { it.second.toFloat() }
        return Rect(xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    }

    private fun Bitmap.at(place: Offset): Int = getPixel(place.x.toInt(), place.y.toInt())

    private companion object {
        const val PATH = "src/net/reconnect.ts"

        /** Free above the box. */
        const val ABOVE = 60

        /** The sizes that show a path. A whole page has no head, so there is nothing to tap on. */
        val WithHead = NockerlCodeBlockSize.entries - NockerlCodeBlockSize.PAGE

        /** What a screen reader comes by for the path. */
        val Name =
            androidx.compose.ui.test.SemanticsMatcher("copies its path") { node ->
                node.config.getOrNull(SemanticsActions.OnLongClick)?.label == "Copy the path"
            }
    }
}
