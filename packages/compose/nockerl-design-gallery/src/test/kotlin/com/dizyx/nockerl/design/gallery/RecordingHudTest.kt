package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.IntSize
import com.dizyx.nockerl.design.components.NockerlRecordingHud
import com.dizyx.nockerl.design.components.NockerlRecordingHudPhase
import com.dizyx.nockerl.design.components.NockerlRecordingHudPhase.ERROR
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The pill of a recording: how high it is, and an error that has much to say. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class RecordingHudTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it is as high in every phase, also with an error of one line`() {
        for (phase in NockerlRecordingHudPhase.entries) {
            showInChat(content = {
                NockerlRecordingHud(
                    Modifier.testTag(IT),
                    phase,
                    elapsedLabel = "0:07",
                    amplitudes = listOf(0.3f, 0.9f),
                    errorMessage = "No connection",
                    animate = false,
                )
            }) { assertEquals("$phase", 40, size().height) }
        }
    }

    @Test
    fun `what is in the pill stands in its middle, with Cancel, too`() {
        for (error in listOf("No connection", LONG)) {
            showInChat(content = {
                NockerlRecordingHud(
                    Modifier.testTag(IT),
                    phase = ERROR,
                    errorMessage = error,
                    animate = false,
                    showCancel = true,
                )
            }) {
                val pill = onNodeWithTag(IT).fetchSemanticsNode().place
                val logo = onNode(hasContentDescription("Nockerl")).fetchSemanticsNode().place
                val cancel = onNode(hasText("Cancel"), useUnmergedTree = true).fetchSemanticsNode().place
                assertEquals(error, logo.left - pill.left, pill.right - cancel.right)
            }
        }
    }

    @Test
    fun `a long error breaks, and Cancel keeps its room beside it`() {
        val cancels = mutableListOf<IntSize>()
        for (error in listOf("No", LONG)) {
            showInChat(content = {
                NockerlRecordingHud(phase = ERROR, errorMessage = error, animate = false, showCancel = true)
            }) {
                val cancel = onNode(hasText("Cancel")).fetchSemanticsNode()
                cancels += cancel.size
                assertEquals("as wide as beside a short one", cancels.first(), cancel.size)
                assertEquals("nothing is cut off", emptyList<String>(), cutOff())
                val words = onNode(hasText(error)).fetchSemanticsNode()
                assertTrue("$error: ${words.place} and ${cancel.place}", words.place.right <= cancel.place.left)
                if (error == LONG) assertTrue("more than one", words.lines.lineCount > 1)
            }
        }
    }

    @Test
    fun `without an end at the side, an error has one line`() =
        showInChat(content = {
            Row(Modifier.horizontalScroll(rememberScrollState())) {
                NockerlRecordingHud(phase = ERROR, errorMessage = LONG, animate = false, showCancel = true)
            }
        }) {
            assertEquals(1, onNode(hasText(LONG)).fetchSemanticsNode().lines.lineCount)
            assertEquals(emptyList<String>(), cutOff())
        }

    private fun ComposeUiTest.size(): IntSize = onNodeWithTag(IT).fetchSemanticsNode().size

    private companion object {
        const val IT = "it"
        const val LONG = "Couldn't reach the transcription service. The recording is still there, so nothing is lost."
    }
}
