package com.dizyx.nockerl.design.gallery

import android.view.KeyEvent
import androidx.activity.ComponentDialog
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipe
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.IntSize
import com.dizyx.nockerl.design.components.NockerlWindowSize
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowDialog

/** The window for a form: where it stands, what closes it, and what its keys do. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = PHONE)
class WindowTest {
    private val its = TaskWindow()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `from 600 on it stands in the middle, and below that at the lower edge`() {
        for ((wide, size, place) in listOf(
            Triple(599, NockerlWindowSize.MD, 0f..599f),
            Triple(600, NockerlWindowSize.MD, 44f..556f),
            Triple(600, NockerlWindowSize.LG, 24f..576f),
            Triple(1280, NockerlWindowSize.MD, 384f..896f),
            Triple(1280, NockerlWindowSize.LG, 256f..1024f),
        )) {
            RuntimeEnvironment.setQualifiers("w${wide}dp-h900dp-mdpi")
            its.size = size
            show {
                val stands = windowPlace()
                assertEquals("$wide $size", place, stands.left..stands.right)
                val (above, below) = stands.top to 900 - stands.bottom
                if (wide < 600) assertEquals(0f, below) else assertEquals("in the middle", above, below, 1f)
                assertEquals("an x only in the middle", wide >= 600, isThere("Close"))
            }
        }
    }

    @Test
    fun `with too much in it only its middle scrolls, and one still sees the page behind it`() {
        its.steps = 12
        for ((qualifiers, free) in listOf(PHONE to 48f to 0f, TABLET to 24f to 24f)) {
            RuntimeEnvironment.setQualifiers(qualifiers.first)
            show {
                val stands = windowPlace()
                assertEquals(qualifiers.second to free, stands.top to high() - stands.bottom)
                val before = listOf("New task", "Create task", "Name").map { top(it) }
                touch { swipe(Offset(centerX, 500f), Offset(centerX, 300f), 400) }
                val after = listOf("New task", "Create task", "Name").map { top(it) }
                assertEquals("its head and its buttons stay", before.take(2), after.take(2))
                assertTrue("$before, $after", after.last() < before.last() - 100)
                assertEquals("and so does the window", stands, windowPlace())
            }
        }
    }

    @Test
    fun `every way out asks the app once, and it goes back to its place when that leaves it open`() {
        val both =
            mapOf<String, ComposeUiTest.() -> Unit>(
                "Cancel" to { onNodeWithText("Cancel").performClick() },
                "beside it" to { touch { click(Offset(10f, 10f)) } },
                "Back" to { back() },
                "Escape" to { escape() },
                "a screen reader" to { window().performSemanticsAction(SemanticsActions.Dismiss) },
            )
        val phone = both + mapOf("pulled" to { pull(200) }, "thrown" to { pull(60, milliseconds = 40) })
        val tablet = both + mapOf("the x" to { onNodeWithContentDescription("Close").performClick() })
        for ((qualifiers, ways) in listOf(PHONE to phone, TABLET to tablet)) {
            RuntimeEnvironment.setQualifiers(qualifiers)
            for ((name, goes) in ways) {
                its.stays = true
                show {
                    val stands = windowPlace()
                    goes()
                    waitForIdle()
                    assertEquals(name, listOf("dismiss"), its.heard())
                    assertEquals("$name leaves it there", stands, windowPlace())
                    its.stays = false
                    goes()
                    waitForIdle()
                    assertEquals(name, listOf("dismiss") to 1, its.heard() to windows())
                }
            }
        }
    }

    @Test
    fun `it follows the finger that pulls it down, and springs back when that was not far`() =
        show {
            its.stays = true
            val top = windowPlace().top
            touch { down(Offset(200f, top + 40)) }
            // The first 16 only say that he pulls it, and does not tap on it.
            for ((to, stands) in listOf(-60 to 0, 14 to 0, 58 to 42, 28 to 12, -30 to 0, 78 to 62)) {
                touch { moveTo(Offset(200f, top + 40 + to), 100) }
                assertEquals("$to", stands.toFloat(), windowPlace().top - top, 0.5f)
            }
            mainClock.autoAdvance = false
            // Whoever has stopped does not throw it.
            touch {
                advanceEventTime(200)
                up()
            }
            val way = List(40) { frame().windowPlace().top - top }
            assertTrue("$way", way[3] in 10f..61f && way.last() == 0f && way.all { it >= 0 })
            assertEquals(emptyList<String>(), its.heard())
        }

    @Test
    fun `somebody can take it again while it springs back`() =
        show {
            its.stays = true
            val top = windowPlace().top
            mainClock.autoAdvance = false
            pull(70, holds = 200)
            repeat(4) { frame() }
            val now = windowPlace().top - top
            assertTrue("on its way: $now", now in 10f..60f)
            touch { down(Offset(200f, top + 40 + now)) }
            touch { moveBy(Offset(0f, 36f), 100) }
            repeat(3) { assertEquals(now + 20, frame().windowPlace().top - top, 1f) }
        }

    @Test
    fun `a finger pulls it only at its head, also beginning on a button, and never in the middle of a wide screen`() {
        its.hasActions = true
        show {
            pull(200, from = windowPlace().top + 200)
            assertEquals("at a field", emptyList<String>() to 2, its.heard() to windows())
            pull(200, from = windowPlace().bottom - 8)
            assertEquals("below its buttons", emptyList<String>() to 2, its.heard() to windows())
            onNodeWithContentDescription("Edit").performClick()
            assertEquals(listOf("edit"), its.heard())
            val button = onNodeWithContentDescription("Edit").fetchSemanticsNode().boundsInRoot.center
            touch { swipe(button, button + Offset(90f, 20f), 300) }
            assertEquals("sideways", emptyList<String>(), its.heard())
            touch { swipe(button, button + Offset(0f, 200f), 300) }
            assertEquals("no tap on it", listOf("dismiss"), its.heard())
        }
        its.isOpen = true
        RuntimeEnvironment.setQualifiers(TABLET)
        show {
            val stands = windowPlace()
            touch { swipe(stands.topCenter + Offset(0f, 20f), stands.topCenter + Offset(0f, 300f), 300) }
            assertEquals(emptyList<String>() to stands, its.heard() to windowPlace())
        }
    }

    @Test
    fun `Enter in a small field says yes, and in a large one it breaks the line`() =
        show {
            press(Key.Enter)
            assertEquals("at the window itself", emptyList<String>(), its.heard())
            field("Name").requestFocus()
            press(Key.Enter)
            assertEquals(listOf("confirm"), its.heard())
            val text = field("What it is about, in Markdown")
            text.requestFocus()
            val before = its.text
            press(Key.Enter)
            assertEquals(1, its.text.length - before.length)
            for (key in listOf(Key.CtrlLeft, Key.MetaLeft)) {
                top().performKeyInput { withKeyDown(key) { pressKey(Key.Enter) } }
            }
            waitForIdle()
            assertEquals(listOf("confirm", "confirm"), its.heard())
            assertEquals("no more lines", 1, its.text.length - before.length)
            its.isReady = false
            waitForIdle()
            top().performKeyInput { withKeyDown(Key.CtrlLeft) { pressKey(Key.Enter) } }
            field("Name").requestFocus()
            press(Key.Enter)
            assertEquals("when nobody can say yes", emptyList<String>(), its.heard())
        }

    @Test
    fun `while it works nobody can say yes again, but everybody can close it`() =
        show {
            its.isSaving = true
            its.stays = true
            waitForIdle()
            onNodeWithText("Create task").assertIsNotEnabled()
            field("Name").requestFocus()
            press(Key.Enter)
            assertEquals(emptyList<String>(), its.heard())
            onNodeWithText("Cancel").performClick()
            assertEquals(listOf("dismiss"), its.heard())
            its.isSaving = false
            waitForIdle()
            onNodeWithText("Create task").assertIsEnabled().performClick()
            assertEquals(listOf("confirm"), its.heard())
        }

    @Test
    fun `without words for a yes there are no buttons`() {
        its.confirm = null
        show {
            assertTrue(!isThere("Cancel"))
            field("Name").requestFocus()
            press(Key.Enter)
            assertEquals(emptyList<String>(), its.heard())
        }
    }

    @Test
    fun `the keyboard begins in the first field, and on a phone at the window itself`() {
        show { field("Name").assertIsNotFocused() }
        RuntimeEnvironment.setQualifiers(TABLET)
        show { field("Name").assertIsFocused() }
        its.words = "Only words"
        its.stays = true
        show {
            escape()
            assertEquals("its keys work also without a field", listOf("dismiss"), its.heard())
        }
    }

    @Test
    fun `whoever unfolds his phone keeps every word and the keyboard`() =
        show {
            field("Name").requestFocus()
            field("Name").performTextInput("Now: ")
            its.screen = IntSize(852, 883)
            waitForIdle()
            assertTrue("the other place", isThere("Close"))
            field("Name").assertIsFocused()
            field("Name").performTextInput("again ")
            its.screen = null
            waitForIdle()
            field("Name").assertIsFocused()
            assertEquals("Now: again Water the tomatoes", its.name)
        }

    @Test
    fun `it stands right above the keyboard of the phone, with its buttons and the field in use`() {
        for ((qualifiers, below) in listOf(PHONE to 16f, TABLET to 24f + 16f)) {
            RuntimeEnvironment.setQualifiers(qualifiers)
            its.steps = 8
            show {
                val last = field("Step 6")
                last.performScrollTo()
                last.requestFocus()
                waitForIdle()
                keyboardInWindow(300)
                val upper = high() - 300
                val button = onNodeWithText("Create task").fetchSemanticsNode().boundsInRoot
                assertEquals("its button", upper - below, button.bottom, 5f)
                val field = last.fetchSemanticsNode().boundsInRoot
                assertTrue("the field: $field", field.height > 40 && field.bottom <= button.top)
                assertTrue("and there is still something to tap on above it", windowPlace().top >= 24)
                keyboardInWindow(0)
            }
        }
    }

    @Test
    @Config(qualifiers = "w970dp-h443dp-mdpi")
    fun `on a phone that lies on its side, all of it scrolls above the keyboard`() =
        show {
            field("Name").requestFocus()
            keyboardInWindow(230)
            val stands = windowPlace()
            assertEquals("it takes all of the height", 0f..213f, stands.top..stands.bottom)
            val field = field("Name").fetchSemanticsNode().boundsInRoot
            assertTrue("$field", field.height > 40)
            assertTrue("its head goes, too", top("New task") < 100)
        }

    @Test
    fun `without motion it is there at once, and goes back at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            mainClock.autoAdvance = false
            setContent { NockerlTheme { its.Show() } }
            repeat(3) { frame() }
            assertEquals(high(), windowPlace().bottom)
            its.stays = true
            pull(200)
            repeat(2) { frame() }
            assertEquals(high(), windowPlace().bottom)
        }

    private fun show(then: ComposeUiTest.() -> Unit) {
        its.isOpen = true
        its.heard()
        showInChat(content = { its.Show() }) {
            // The system does that as soon as the window lies on top.
            runOnUiThread { dialog().window!!.decorView.dispatchWindowFocusChanged(true) }
            waitForIdle()
            then()
        }
    }

    private fun dialog() = ShadowDialog.getLatestDialog() as ComponentDialog

    private fun ComposeUiTest.top(): SemanticsNodeInteraction = onAllNodes(isRoot())[windows() - 1]

    private fun ComposeUiTest.window() = onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle))

    private fun ComposeUiTest.high(): Float = top().fetchSemanticsNode().boundsInRoot.height

    private fun ComposeUiTest.top(words: String): Float = onNodeWithText(words).fetchSemanticsNode().positionInRoot.y

    private fun ComposeUiTest.field(label: String): SemanticsNodeInteraction = onNodeWithText(label)

    private fun ComposeUiTest.isThere(name: String): Boolean =
        onAllNodes(hasText(name) or hasContentDescription(name)).fetchSemanticsNodes().isNotEmpty()

    private fun ComposeUiTest.press(key: Key) {
        top().performKeyInput { pressKey(key) }
        waitForIdle()
    }

    private fun ComposeUiTest.touch(what: TouchInjectionScope.() -> Unit) {
        top().performTouchInput(what)
        waitForIdle()
    }

    private fun ComposeUiTest.back() {
        runOnUiThread { dialog().onBackPressedDispatcher.onBackPressed() }
        waitForIdle()
    }

    /** The window of the system hears that key first. */
    private fun ComposeUiTest.escape() {
        runOnUiThread {
            for (action in listOf(KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP)) {
                dialog().dispatchKeyEvent(KeyEvent(action, KeyEvent.KEYCODE_ESCAPE))
            }
        }
        waitForIdle()
    }

    /** A finger takes it at its head, or [from] somewhere else, and goes down by so much. */
    private fun ComposeUiTest.pull(
        by: Int,
        milliseconds: Long = 400,
        from: Float = windowPlace().top + 40,
        holds: Long = 0,
    ) = touch {
        down(Offset(200f, from))
        repeat(10) { moveBy(Offset(0f, by / 10f), milliseconds / 10) }
        advanceEventTime(holds)
        up()
    }
}

private const val PHONE = "w443dp-h970dp-mdpi"
private const val TABLET = "w1280dp-h800dp-mdpi"
