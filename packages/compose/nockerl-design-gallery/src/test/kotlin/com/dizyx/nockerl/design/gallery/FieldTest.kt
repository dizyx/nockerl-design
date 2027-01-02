package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCombobox
import com.dizyx.nockerl.design.components.NockerlSearchField
import com.dizyx.nockerl.design.components.NockerlTextField
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The edge of a field says whether somebody can write in it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class FieldTest {
    @Before
    fun host() = declareHostActivity()

    private val fields =
        mapOf<String, @Composable (Boolean) -> Unit>(
            "a text field" to { isOn -> NockerlTextField("", {}, Modifier.fillMaxWidth(), enabled = isOn) },
            "a combobox" to
                { isOn ->
                    NockerlCombobox("", listOf("One"), null, {}, { it }, Modifier.fillMaxWidth(), enabled = isOn)
                },
            "a search field" to { isOn -> NockerlSearchField("", {}, Modifier.fillMaxWidth(), enabled = isOn) },
        )

    @Test
    fun `one that is off never has a stronger edge than one that is on`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for ((name, field) in fields) {
                showInChat(mode = mode, density = 3f, content = {
                    Column(Modifier.background(LocalNockerlColors.current.cardSurface1).padding(12.dp)) {
                        for (isOn in listOf(true, false)) Box(Modifier.testTag("$isOn").padding(8.dp)) { field(isOn) }
                    }
                }) {
                    val (on, off) = edgeOf("true") to edgeOf("false")
                    assertTrue("$name, $mode: on $on, off $off", on > 1.02f && off < on)
                }
            }
        }
    }

    @Test
    fun `search field exposes its accessible name in the Android accessibility tree when empty and filled`() {
        turnScreenReaderOn()
        var query by mutableStateOf("")
        var desc by mutableStateOf("Search")
        showInChat(content = {
            NockerlSearchField(
                value = query,
                onValueChange = { query = it },
                placeholder = "Search",
                contentDescription = desc,
            )
        }) {
            assertEquals(listOf("Search"), fieldAccessibilityLabels())

            desc = "Search projects"
            waitForIdle()
            val customEmpty = fieldAccessibilityLabels()
            assertTrue("exposes custom accessible name: $customEmpty", "Search projects" in customEmpty)

            query = "garden"
            waitForIdle()
            val field = onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText)).fetchSemanticsNode()
            val provider = (field.root as ViewRootForTest).view.accessibilityNodeProvider
            val info = provider.createAccessibilityNodeInfo(field.id)!!
            assertEquals("garden", info.text.toString())
            assertNull(info.contentDescription)
            assertEquals(listOf("Search projects"), fieldAccessibilityLabels())
        }
    }

    /** How much the edge at the left stands out from the field, in the middle of its height. */
    private fun ComposeUiTest.edgeOf(tag: String): Float {
        val place = onNodeWithTag(tag).fetchSemanticsNode().place
        val left = place.left + 8 * 3
        return screenshot().contrastIn(Rect(left, place.center.y - 6, left + 12, place.center.y + 6))
    }
}
