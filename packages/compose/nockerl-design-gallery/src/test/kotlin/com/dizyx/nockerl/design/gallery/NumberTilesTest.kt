package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher.Companion.keyIsDefined
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlNumberTiles
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** Several numbers and one slider: which one it belongs to, what counts as changed, and typing a number. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class NumberTilesTest {
    private var values by mutableStateOf(mapOf<String, Double>())
    private var numbers by mutableStateOf(SampleNumbers)
    private var wide by mutableStateOf(388.dp)
    private val heard = mutableListOf<Pair<String, Double?>>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it says which number is changed, and the way back is only there then, on a place of its own`() {
        values = mapOf("temperature" to 0.6, "presence" to 0.0)
        // One without both ends is not there, because nobody knows how far its slider goes.
        numbers = SampleNumbers.map { if (it.id == "top_p") it.copy(max = null) else it }
        show {
            assertEquals(listOf("Temperature, 0.60, changed", "Top K, off", "Min P, 0.00"), said().take(3))
            assertEquals("the same number is not changed", "Presence, 0.0", said()[3])
            val before = slider().place
            onNode(hasText("All back")).performTouchInput { click() }
            waitForIdle()
            assertEquals(listOf<Pair<String, Double?>>("back" to null), heard)
            assertEquals("Temperature, 1.00", said().first())
            assertEquals(0, onAllNodes(hasText("All back")).fetchSemanticsNodes().size)
            assertEquals("the slider stays where it was", before, slider().place)
        }
    }

    @Test
    fun `a tap chooses a number, and the slider belongs to that one`() =
        show {
            assertEquals(listOf("Temperature", "1.00"), slider().words)
            tap("Top K")
            assertEquals(listOf("Top K", "off"), slider().words)
            onNode(SLIDER).performSemanticsAction(SemanticsActions.SetProgress) { it(40f) }
            tap("Temperature")
            // The slider counts with short numbers. None of that may be seen outside.
            onNode(SLIDER).performSemanticsAction(SemanticsActions.SetProgress) { it(0.6f) }
            assertEquals(listOf<Pair<String, Double?>>("top_k" to 40.0, "temperature" to 0.6), heard)
        }

    @Test
    fun `with a second tap somebody can type, each key counts, and nothing moves`() =
        show {
            val before = tile("Temperature").place
            tap("Temperature")
            val field = onNode(hasSetTextAction())
            val marked = field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange)
            assertEquals("the first key replaces all of it", TextRange(0, 4), marked)
            assertEquals(before, field.fetchSemanticsNode().place)
            // A comma, more than there is, and nothing at all, which is what it was.
            for (text in listOf("0", "0,", "0,73", "7", "")) field.performTextReplacement(text)
            assertEquals(listOf(0.0, 0.73, 2.0, 1.0), heard.map { it.second })
            field.performTextReplacement("0.5")
            field.performImeAction()
            waitForIdle()
            assertEquals("Temperature, 0.50, changed", said().first())
        }

    @Test
    fun `Escape takes back what somebody has typed, and closes nothing around it`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        values = mapOf("temperature" to 0.6)
        show {
            onNode(tileOf("Temperature")).requestFocus()
            onNode(tileOf("Temperature")).performKeyInput { pressKey(Key.Enter) }
            onNode(hasSetTextAction()).performTextReplacement("1.5")
            assertEquals("1.50", slider().words.last())
            keys.clear()
            onNode(hasSetTextAction()).performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals("Temperature, 0.60, changed", said().first())
            onNode(tileOf("Temperature")).assertIsFocused()
            assertTrue("$keys", Key.Escape !in keys)
        }
    }

    @Test
    fun `the slider ends the typing, and so do other numbers`() =
        show {
            tap("Temperature")
            onNode(SLIDER).performTouchInput { click(centerLeft) }
            waitForIdle()
            assertEquals("Temperature, 0.00, changed", said().first())
            tap("Temperature")
            numbers = SampleNumbers.drop(1)
            waitForIdle()
            numbers = SampleNumbers
            waitForIdle()
            assertEquals(SampleNumbers.size, said().size)
        }

    @Test
    fun `a screen reader can type, too`() =
        show {
            val actions = tile("Temperature").config.getOrNull(SemanticsActions.CustomActions)
            runOnIdle { actions!!.single { it.label == "Type it" }.action() }
            onNode(hasSetTextAction() and hasContentDescription("Temperature")).assertExists()
        }

    @Test
    fun `four stand in a row, or as many as have room, and nothing is cut off`() {
        show {
            for ((room, beside) in listOf(388.dp to 4, 860.dp to 4, 380.dp to 3, 180.dp to 1)) {
                wide = room
                waitForIdle()
                val places = tiles().map { it.place }
                assertEquals("$room", beside, places.count { it.top == places.first().top })
                assertEquals("$room", listOf(62f), places.map { it.height }.distinct())
            }
        }
    }

    @Test
    fun `with large letters fewer stand in a row, and nothing is cut off`() =
        show(fontScale = 2f) {
            assertEquals(2, tiles().map { it.place.left }.distinct().size)
            assertEquals(emptyList<String>(), cutOff())
        }

    private val keys = mutableListOf<Key>()

    /** In a row that asks beforehand how high it will be, as the app has them. */
    private fun show(
        fontScale: Float = 1f,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(fontScale = fontScale, content = {
        Row(
            Modifier
                .padding(16.dp)
                .width(wide)
                .height(IntrinsicSize.Min)
                .onKeyEvent { !keys.add(it.key) },
        ) {
            Column {
                NockerlNumberTiles(
                    label = "Sampling",
                    numbers = numbers.with(values),
                    onChange = { id, value ->
                        heard += id to value
                        values += id to value
                    },
                    onReset = {
                        heard += "back" to null
                        values = emptyMap()
                    },
                )
            }
        }
    }) { then() }

    private fun ComposeUiTest.tiles() = onAllNodes(keyIsDefined(SemanticsProperties.Selected)).fetchSemanticsNodes()

    private fun ComposeUiTest.said() =
        tiles().map { it.config.getOrNull(SemanticsProperties.ContentDescription)?.single() }

    private fun tileOf(name: String) =
        keyIsDefined(SemanticsProperties.Selected) and hasContentDescription(name, substring = true)

    private fun ComposeUiTest.tile(name: String) = onNode(tileOf(name)).fetchSemanticsNode()

    private fun ComposeUiTest.tap(name: String) {
        onNode(tileOf(name) and hasClickAction()).performTouchInput { click() }
        waitForIdle()
    }

    private fun ComposeUiTest.slider() = onNode(SLIDER).fetchSemanticsNode()
}

private val SLIDER = keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)

private val SemanticsNode.words: List<String?>
    get() =
        listOf(
            config.getOrNull(SemanticsProperties.ContentDescription)?.single(),
            config.getOrNull(SemanticsProperties.StateDescription),
        )
