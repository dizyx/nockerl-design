package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlChatAside
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** A few quiet words at the end of the empty field of the message box. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxAsideTest {
    private val box =
        BoxOverChat().apply {
            running = null
            aside = NockerlChatAside("No ZDR", ShieldOffIcon)
        }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it stands 12 in front of the round button, and the placeholder ends 12 in front of it`() {
        for (scale in listOf(1f, 1.5f)) {
            showInChat(fontScale = scale, content = { box.Chat(wide = 300) }) {
                val (placeholder, aside) = written()
                assertEquals("to the button, $scale", 12f, button() - aside.right, 1.5f)
                assertTrue("$scale: $placeholder, $aside", aside.left - placeholder.right >= 12)
                assertEquals(
                    "in the middle, $scale",
                    field()
                        .fetchSemanticsNode()
                        .place.center.y,
                    aside.center.y,
                    1.5f,
                )
                assertTrue("a sign of 14, 6 and the words, $scale: $aside", aside.width > 50 * scale)
            }
        }
    }

    @Test
    fun `it goes with the first letter, in a moment, and is back as soon as the field is empty`() =
        showBox {
            val all = strength()
            mainClock.autoAdvance = false
            box.text = "a"
            repeat(4) { frame() }
            assertTrue("it is on its way: ${strength()} of $all", strength() in all / 5..all * 4 / 5)
            repeat(8) { frame() }
            assertEquals("it is gone", 0, strength())
            box.text = ""
            repeat(12) { frame() }
            assertEquals(all, strength())
        }

    @Test
    fun `it stays with the cursor in the field, with a photo that waits, and also when the app keeps the text`() =
        showBox {
            val all = strength()
            field().performClick()
            box.photos = 1
            waitForIdle()
            assertEquals(all, strength())
            val draft = TextFieldState()
            box.draft = draft
            waitForIdle()
            assertEquals(all, strength())
            runOnIdle { draft.setTextAndPlaceCursorAtEnd("a") }
            waitForIdle()
            assertEquals(0, strength())
        }

    @Test
    fun `it is no button, and a screen reader hears it with the field`() =
        showBox {
            assertEquals("Message Nockerl…, No ZDR", said())
            onRoot().performTouchInput { click(written().last().center) }
            waitForIdle()
            field().assertIsFocused()
            assertEquals("the chat got nothing of that", emptyList<String>(), box.said)
            box.aside = NockerlChatAside("No ZDR", ShieldOffIcon, label = "The provider may keep this")
            waitForIdle()
            assertEquals("Message Nockerl…, The provider may keep this", said())
            // Nobody loses his place when it goes.
            box.aside = null
            waitForIdle()
            assertEquals("Message Nockerl…", said())
            field().assertIsFocused()
        }

    @Test
    fun `it is paler when the box is off`() =
        showBox {
            val all = strength()
            box.enabled = false
            waitForIdle()
            assertEquals(all * 0.38f, strength().toFloat(), 6f)
        }

    /** What a screen reader hears of the empty field. */
    private fun ComposeUiTest.said(): String? =
        field()
            .fetchSemanticsNode()
            .config
            .getOrNull(SemanticsProperties.Text)
            ?.joinToString { it.text }

    /** Where the round button begins. */
    private fun ComposeUiTest.button(): Float = field().fetchSemanticsNode().place.right + 4

    /** What stands in the field, from its start to its end. What is 11 apart is something else. */
    private fun ComposeUiTest.written(): List<Rect> {
        val field = seen()
        val columns =
            (field.place.left.toInt() until field.place.right.toInt()).mapNotNull { x ->
                val high = field.down.filter { field.inkAt(x, it) > 40 }
                if (high.isEmpty()) null else Rect(x.toFloat(), high.first().toFloat(), x + 1f, high.last() + 1f)
            }
        return columns.fold(emptyList()) { all, next ->
            val last = all.lastOrNull()
            if (last == null || next.left - last.right >= 11) all + next else all.dropLast(1) + last.with(next)
        }
    }

    private fun Rect.with(next: Rect) = Rect(left, min(top, next.top), next.right, max(bottom, next.bottom))

    /** How strong the words at the end of the field are: 0 when there is nothing. */
    private fun ComposeUiTest.strength(): Int {
        val field = seen()
        val end = field.place.right.toInt()
        return (end - 60 until end - 8).maxOf { x -> field.down.maxOf { field.inkAt(x, it) } }
    }

    private fun ComposeUiTest.seen() = Field(field().fetchSemanticsNode().place, screenshot())

    private class Field(
        val place: Rect,
        private val picture: Bitmap,
    ) {
        val down = place.top.toInt() until place.bottom.toInt()

        // Right in front of the round button there is never anything.
        private val ground = picture.getPixel(place.right.toInt() - 3, place.center.y.toInt())

        /** How far a pixel is from the ground, from 0 to 255. */
        fun inkAt(
            x: Int,
            y: Int,
        ): Int = listOf(0, 8, 16).maxOf { abs((picture.getPixel(x, y) shr it and 0xFF) - (ground shr it and 0xFF)) }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat() }) { then() }
}
