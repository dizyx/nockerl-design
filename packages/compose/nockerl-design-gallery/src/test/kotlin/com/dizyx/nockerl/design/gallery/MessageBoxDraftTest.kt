package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.placeCursorAtEnd
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasImeAction
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlChatAction
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlRunning
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** The text of the message box as a value and as a state, and the key of the keyboard that says "Send". */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxDraftTest {
    private val box = BoxOverChat().apply { running = null }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `words that come from outside stay, and somebody goes on typing behind them`() {
        val draft = TextFieldState()
        box.draft = draft
        showBox {
            field().performClick()
            field().performTextInput("Look")
            // The words of a recording.
            runOnIdle {
                draft.edit {
                    append(" at the left one")
                    placeCursorAtEnd()
                }
            }
            field().assertIsFocused()
            field().performTextInput(" now")
            assertEquals("Look at the left one now", draft.text.toString())
            // A message comes back, because he wants to change it.
            runOnIdle { draft.setTextAndPlaceCursorAtEnd("Water the tomatoes") }
            field().assertIsFocused()
            field().performTextInput(" at six")
            assertEquals("Water the tomatoes at six", draft.text.toString())
        }
    }

    @Test
    fun `the app puts the cursor into the field, whatever else stands there`() {
        lateinit var input: InputModeManager
        val cursor = FocusRequester()
        box.cursor = cursor
        box.stops = true
        box.running = NockerlRunning(listOf(box.tests), "1 running")
        for (draft in listOf(null, TextFieldState())) {
            box.draft = draft
            showInChat(content = {
                input = LocalInputModeManager.current
                box.Chat()
            }) {
                // With a keyboard, every button takes the focus, too. The tag is the first one.
                runOnIdle { input.requestInputMode(InputMode.Keyboard) }
                runningTag().requestFocus()
                // A message comes back, because he wants to change it.
                runOnIdle { cursor.requestFocus() }
                field().assertIsFocused()
                field().performTextInput("Water the tomatoes")
                assertEquals("Water the tomatoes", draft?.text?.toString() ?: box.text)
            }
        }
    }

    @Test
    fun `the round button goes by the state, too`() {
        val draft = TextFieldState()
        box.draft = draft
        showBox {
            onNodeWithContentDescription("Voice input").performClick()
            runOnIdle { draft.setTextAndPlaceCursorAtEnd("Water the tomatoes") }
            waitForIdle()
            onNodeWithContentDescription("Send").performClick()
            assertEquals(listOf("mic", "send Water the tomatoes"), box.said)
            runOnIdle { draft.edit { replace(0, length, "") } }
            waitForIdle()
            onNodeWithContentDescription("Voice input").assertExists()
        }
    }

    @Test
    fun `the key of the keyboard sends whatever is there, and nothing when nothing is there`() {
        val finish = NockerlChatAction(Icons.Filled.Check, "Finish the recording") { box.said += "finish" }
        box.keyboardSends = true
        for (keeps in listOf("a value", "a state")) {
            val draft = TextFieldState().takeIf { keeps == "a state" }
            box.draft = draft
            showBox {
                val cases =
                    listOf(
                        Case("a text", text = "Hello", sends = true),
                        Case("only a photo", photos = 1, sends = true),
                        Case("nothing", sends = false),
                        Case("only spaces", text = "  ", sends = false),
                        Case("the button is off", text = "Hello", enabled = false, sends = false),
                        Case("a photo, while its words are on their way", photos = 1, action = finish, sends = false),
                        Case(
                            "a text, while the button does something else",
                            text = "Hello",
                            action = finish,
                            sends = true,
                        ),
                    )
                for (case in cases) {
                    box.said.clear()
                    draft?.setTextAndPlaceCursorAtEnd(case.text)
                    box.text = case.text
                    box.photos = case.photos
                    box.enabled = case.enabled
                    box.action = case.action
                    waitForIdle()
                    pressSend()
                    val said = if (case.sends) listOf("send ${draft?.text ?: ""}".trim()) else emptyList()
                    assertEquals("$keeps, ${case.what}", said, box.said)
                }
            }
        }
    }

    @Test
    fun `it says send, so it never records, also after a long press on the round button`() {
        box.keyboardSends = true
        box.text = "Hello"
        showBox {
            onNodeWithContentDescription("Send").performTouchInput { longClick() }
            waitForIdle()
            onNodeWithContentDescription("Voice input").assertExists()
            field().performImeAction()
            waitForIdle()
            assertEquals(listOf("send"), box.said)
            onNodeWithContentDescription("Send").assertExists()
        }
    }

    @Test
    fun `without that, the key begins a new line, and a real keyboard always does`() {
        for (sends in listOf(false, true)) {
            box.keyboardSends = sends
            for (draft in listOf(null, TextFieldState())) {
                box.draft = draft
                box.text = ""
                showBox {
                    field().assert(hasImeAction(if (sends) ImeAction.Send else ImeAction.Default))
                    field().performClick()
                    field().performTextInput("one")
                    field().performKeyInput { pressKey(Key.Enter) }
                    field().performTextInput("two")
                    assertEquals("one\ntwo", draft?.text?.toString() ?: box.text)
                    assertEquals(emptyList<String>(), box.said)
                }
            }
        }
    }

    @Test
    fun `both look the same, pixel by pixel`() {
        val texts = listOf("", "Hello", List(9) { "line $it" }.joinToString("\n"))
        for (text in texts) {
            for (enabled in listOf(true, false)) {
                showInChat(density = 2f, content = {
                    // So far apart that the shadow of the first one does not reach the second one.
                    Column(Modifier.width(200.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                        NockerlChatInput(text, {}, {}, {}, Modifier.testTag("value"), enabled = enabled)
                        val state = remember { TextFieldState(text, TextRange.Zero) }
                        NockerlChatInput(state, {}, {}, Modifier.testTag("state"), enabled = enabled)
                    }
                }) {
                    val (one, other) = listOf("value", "state").map { pixelsOf(it) }
                    assertEquals(one.size, other.size)
                    // The edge of a round corner is a hair different at another place of the screen.
                    val apart = one.indices.maxOf { colorsApart(one[it], other[it]) }
                    assertTrue("$text, enabled: $enabled, a color differs by $apart", apart <= 3)
                }
            }
        }
    }

    private class Case(
        val what: String,
        val sends: Boolean,
        val text: String = "",
        val photos: Int = 0,
        val enabled: Boolean = true,
        val action: NockerlChatAction? = null,
    )

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat() }) { then() }

    /** A field that is off has no keyboard. But whatever comes too late must not do anything either. */
    private fun ComposeUiTest.pressSend() {
        val press = field().fetchSemanticsNode().config.getOrNull(SemanticsActions.OnImeAction)
        runOnIdle { press?.action?.invoke() }
    }

    /** How far two colors are apart, from 0 to 255. */
    private fun colorsApart(
        one: Int,
        other: Int,
    ): Int = listOf(0, 8, 16, 24).maxOf { abs((one shr it and 0xFF) - (other shr it and 0xFF)) }

    private fun ComposeUiTest.pixelsOf(tag: String): IntArray {
        val place = onNodeWithTag(tag).fetchSemanticsNode().place
        val (wide, high) = place.width.toInt() to place.height.toInt()
        val pixels = IntArray(wide * high)
        screenshot().getPixels(pixels, 0, wide, place.left.toInt(), place.top.toInt(), wide, high)
        return pixels
    }
}
