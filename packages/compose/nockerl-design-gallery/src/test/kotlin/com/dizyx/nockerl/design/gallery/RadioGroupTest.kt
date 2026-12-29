package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlRadioGroup
import com.dizyx.nockerl.design.components.NockerlRadioOrientation
import com.dizyx.nockerl.design.components.NockerlRadioSize
import com.dizyx.nockerl.design.components.NockerlRadioVariant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a finger, the keyboard and a screen reader find in a group with one choice, and how it looks. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class RadioGroupTest {
    private var chosen by mutableStateOf<String?>("Local")
    private val said = mutableListOf<String>()
    private val about = mapOf("Cloud" to "In the cloud", "Local" to "Here", "Batch" to "Not on this plan")

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap anywhere on a row chooses it, and only one is chosen`() =
        show {
            for (name in listOf("Cloud", "Local")) {
                option(name).performTouchInput { click(centerRight - Offset(3f, 0f)) }
                waitForIdle()
                assertEquals(listOf(name), selected())
            }
            option("Batch").assertIsNotEnabled().performTouchInput { click() }
            assertEquals("nobody can choose the last one", listOf("Cloud", "Local"), said)
        }

    @Test
    fun `a row is 48 high for a finger, and two of them with a second line stand 12 apart`() {
        var hasSecond by mutableStateOf(false)
        show(description = { about[it].takeIf { hasSecond } }) {
            assertEquals(List(3) { 48f }, rows().map { it.height })
            hasSecond = true
            waitForIdle()
            // 20 for the words, 2 between them, 16 for the second line, and 6 above and below.
            assertEquals(List(3) { 50f }, rows().map { it.height })
            rows().zipWithNext { one, other -> assertEquals("nothing between them", one.bottom, other.top, 0f) }
        }
    }

    @Test
    @Config(qualifiers = "w900dp-h891dp-mdpi")
    fun `the circle begins where the label begins, and the words 28 further`() =
        show(density = 2f, description = { null }) {
            val row = rows().first()
            val picture = screenshot()
            val middle = picture.colors(Rect(row.left - 8, row.center.y, row.left + 64, row.center.y + 1))
            val ground = middle.first()
            val ink = middle.indices.filter { middle[it] != ground }.map { (it - 8) / 2 }
            assertEquals("the circle", 0..19, ink.first()..ink.last { it < 28 })
            val words = onAllNodes(hasText("Cloud"), useUnmergedTree = true).fetchSemanticsNodes().single().place
            assertEquals("the words", 28f, (words.left - row.left) / 2, 0.5f)
        }

    @Test
    @Config(qualifiers = "w900dp-h891dp-mdpi")
    fun `cards beside each other are as wide and as high as each other`() {
        val long =
            mapOf("Cloud" to "In the cloud", "Local" to "On one of your own machines at home", "Batch" to "Never")
        show(
            description = { long[it] },
            variant = NockerlRadioVariant.CARD,
            orientation = NockerlRadioOrientation.HORIZONTAL,
            wide = 600,
        ) {
            val sizes = rows().map { it.size }.distinct()
            assertEquals("$sizes", 1, sizes.size)
            assertEquals("12 between them", 12f, rows()[1].left - rows()[0].right, 1f)
        }
    }

    @Test
    @Config(qualifiers = "w900dp-h891dp-mdpi")
    fun `cards without enough room stand below each other`() {
        for ((wide, letters, isBelow) in listOf(
            Triple(504, 1f, false),
            Triple(503, 1f, true),
            Triple(504, 1.3f, true),
        )) {
            show(
                variant = NockerlRadioVariant.CARD,
                orientation = NockerlRadioOrientation.HORIZONTAL,
                wide = wide,
                letters = letters,
            ) {
                val rows = rows()
                assertEquals("$wide, $letters: $rows", isBelow, rows[1].top >= rows[0].bottom)
                if (isBelow) assertEquals("all of the room", List(3) { wide.toFloat() }, rows.map { it.width })
                val between = if (isBelow) rows[1].top - rows[0].bottom else rows[1].left - rows[0].right
                assertEquals("12 between them", 12f, between, 1f)
            }
        }
    }

    @Test
    fun `what has no room beside the others goes into the next row`() =
        show(orientation = NockerlRadioOrientation.HORIZONTAL, description = { null }, wide = 200) {
            val rows = rows()
            assertEquals("the first two", rows[0].top, rows[1].top, 0f)
            assertTrue("$rows", rows[2].top >= rows[1].bottom)
            assertEquals("16 between them", 16f, rows[1].left - rows[0].right, 1f)
        }

    @Test
    fun `as long as nobody has chosen it says so`() {
        chosen = null
        var isInvalid by mutableStateOf(false)
        show(isInvalid = { isInvalid }) {
            val words = hasText("Select an option to continue")
            assertEquals(0, onAllNodes(words).fetchSemanticsNodes().size)
            isInvalid = true
            waitForIdle()
            val said = onNode(words).fetchSemanticsNode().config
            assertEquals("Select an option to continue", said.getOrNull(SemanticsProperties.Error))
            assertEquals(
                "a screen reader hears it",
                LiveRegionMode.Polite,
                said.getOrNull(SemanticsProperties.LiveRegion),
            )
        }
    }

    @Test
    fun `a screen reader hears which one is chosen, and each option in one go`() {
        turnScreenReaderOn()
        show {
            val options = listOf("Cloud, In the cloud", "Local, Here", "Batch, Not on this plan")
            assertEquals(listOf("Engine") + options, readingOrder())
            val roles = onAllNodes(IsOption).fetchSemanticsNodes().map { it.config[SemanticsProperties.Role] }
            assertEquals(List(3) { Role.RadioButton }, roles)
            val group = SemanticsMatcher.keyIsDefined(SemanticsProperties.SelectableGroup)
            assertEquals("they belong together", 1, onAllNodes(group).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `the keyboard reaches each option`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            Group()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            option("Cloud").requestFocus()
            option("Cloud").performKeyInput { pressKey(Key.Spacebar) }
            waitForIdle()
            assertEquals(listOf("Cloud"), selected())
        }
    }

    private fun show(
        density: Float = 1f,
        description: (String) -> String? = { about[it] },
        variant: NockerlRadioVariant = NockerlRadioVariant.LIST,
        orientation: NockerlRadioOrientation = NockerlRadioOrientation.VERTICAL,
        wide: Int = 387,
        letters: Float = 1f,
        isInvalid: () -> Boolean = { false },
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(density = density, fontScale = letters, content = {
        Column(Modifier.padding(start = 12.dp).width(wide.dp)) { Group(description, variant, orientation, isInvalid()) }
    }) { then() }

    @Composable
    private fun Group(
        description: (String) -> String? = { about[it] },
        variant: NockerlRadioVariant = NockerlRadioVariant.LIST,
        orientation: NockerlRadioOrientation = NockerlRadioOrientation.VERTICAL,
        invalid: Boolean = false,
    ) = NockerlRadioGroup(
        label = "Engine",
        options = about.keys.toList(),
        selected = chosen,
        onSelect = {
            said += it
            chosen = it
        },
        optionLabel = { it },
        optionDescription = description,
        optionEnabled = { it != "Batch" },
        variant = variant,
        orientation = orientation,
        size = NockerlRadioSize.MD,
        invalid = invalid,
    )

    private fun ComposeUiTest.option(name: String) = onNode(IsOption and hasText(name))

    private fun ComposeUiTest.rows(): List<Rect> = onAllNodes(IsOption).fetchSemanticsNodes().map { it.place }

    private fun ComposeUiTest.selected(): List<String> =
        onAllNodes(IsOption).fetchSemanticsNodes().filter { it.config[SemanticsProperties.Selected] }.map {
            it.config[SemanticsProperties.Text].first().text
        }

    private companion object {
        val IsOption = SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected)
    }
}
