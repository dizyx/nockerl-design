package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlCombobox
import com.dizyx.nockerl.design.components.NockerlSelectChosen
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** How a select opens, what it says, and what it does while its options are on their way. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class SelectTest {
    private var models by mutableStateOf(SampleModels)
    private var chosen by mutableStateOf<SampleModel?>(SampleModels[0])
    private var isLoading by mutableStateOf(false)
    private var error by mutableStateOf<String?>(null)
    private var help by mutableStateOf<String?>(null)
    private var place by mutableStateOf(Alignment.TopStart)
    private var retries = 0
    private var hasBack = false
    private var wide = Dp.Unspecified

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the list is as wide as its field and stands right below it, and a tap takes one and closes it`() =
        show {
            tapField()
            assertEquals(2, windows())
            val list = menuPlace()
            assertEquals(
                select().run {
                    listOf(left, bottom + 4, right)
                },
                listOf(list.left, list.top, list.right).map { it.toFloat() },
            )
            assertEquals(true, entry("As the project").says(SemanticsProperties.Selected))
            assertEquals(false, entry("Medium 4.6").says(SemanticsProperties.Selected))
            entry("Medium 4.6").performTouchInput { click() }
            waitForIdle()
            assertEquals(1 to "Medium 4.6", windows() to chosen?.name)
            assertEquals("Model, Medium 4.6", said())
        }

    @Test
    fun `at a narrow field it is as wide as its names need, up to 360, and no name is cut off`() {
        wide = 200.dp
        chosen = null
        models = listOf("Large 2.1", "Large 2.1 for pictures and long texts").map { SampleModel(it) }
        show {
            tapField()
            val short = menuPlace()
            assertEquals("it begins where the field begins", 16, short.left)
            assertTrue("${short.width}", short.width in 201..359)

            models = listOf("Large 2.1", LONG).map { SampleModel(it) }
            waitForIdle()
            assertEquals(360, menuPlace().width)
            assertEquals(2, words(LONG).lines.lineCount)
            assertEquals(emptyList<String>(), cutOff())
            goBack()
            place = Alignment.TopEnd
            waitForIdle()
            tapField()
            assertEquals("without room it ends where the field ends", 443 - 16, menuPlace().right)
        }
    }

    @Test
    fun `it never covers the name and the line of help, and stands above them when there is more room`() {
        help = "For every new session."
        show {
            tapField()
            val line = onNode(hasText("For every new session.")).fetchSemanticsNode().place
            assertEquals(line.bottom + 4, menuPlace().top.toFloat())
            goBack()
            place = Alignment.BottomStart
            waitForIdle()
            tapField()
            // The shadow below the list is 4 high.
            assertEquals(select().top - 4, menuPlace().bottom - 4f)
        }
    }

    @Test
    fun `nobody can open it while it loads, and when that is over, the keyboard is still at the field`() {
        isLoading = true
        chosen = null
        byKeyboard()
        show {
            field().requestFocus()
            field().performKeyInput { pressKey(Key.Enter) }
            assertEquals("Model, Loading the models", focused())
            tapField()
            assertEquals(1, windows())
            assertEquals(ProgressBarRangeInfo.Indeterminate, field().says(SemanticsProperties.ProgressBarRangeInfo))
            assertTrue("a screen reader hears that it is off", field().has(SemanticsProperties.Disabled))
            val before = select()
            field().requestFocus()
            isLoading = false
            waitForIdle()
            assertEquals("nothing below it moves", before, select())
            assertEquals("Model, Loading the models", focused())
            field().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(2, windows())
        }
    }

    @Test
    fun `when it loads again, an open list goes away and does not come back by itself`() =
        show {
            tapField()
            isLoading = true
            waitForIdle()
            assertEquals(1, windows())
            assertEquals("what is chosen stays", "Model, Large 2.1, from the project", said())
            isLoading = false
            waitForIdle()
            assertEquals(1, windows())
        }

    @Test
    fun `without any options nothing opens, and Retry sends whoever came with the keyboard back to the field`() {
        models = emptyList()
        chosen = null
        error = "The cluster does not answer."
        // Without the keyboard anywhere, Android gives it to the first thing of the page.
        hasBack = true
        byKeyboard()
        show {
            tapField()
            assertEquals(1, windows())
            assertEquals("The cluster does not answer.", field().says(SemanticsProperties.Error))
            val retry = onNode(hasContentDescription("Retry, Model"))
            assertEquals(Role.Button, retry.says(SemanticsProperties.Role))
            retry.requestFocus()
            retry.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(1 to "Model, Loading the models", retries to focused())
        }
    }

    @Test
    fun `the keyboard begins at the chosen one, letters and arrows go through the list, and Enter takes one`() {
        chosen = SampleModels[2]
        byKeyboard()
        show {
            field().requestFocus()
            field().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals("Medium 4.6", reachedInMenu())
            press(Key.DirectionDown)
            assertEquals("coder-small", reachedInMenu())
            press(Key.L)
            assertEquals("Large 2.1", reachedInMenu())
            press(Key.Enter)
            assertEquals(1 to "Large 2.1", windows() to chosen?.name)
        }
    }

    @Test
    fun `when only one of them has a sign, all names begin at the same place`() {
        models = SampleModels.mapIndexed { at, it -> SampleModel(it.name, it.about, it.sign.takeIf { _ -> at == 1 }) }
        chosen = null
        show {
            tapField()
            assertEquals(1, models.map { words(it.name).place.left }.distinct().size)
            // 4 around the list, 1.5 for the outline of a chosen one, 12 before the sign, 18 for it, and 12 behind it.
            assertEquals(4 + 1.5f + 12 + 18 + 12, words("coder-small").place.left, 1f)
        }
    }

    @Test
    fun `a name of 60 letters is never cut off, and the note behind a shorter one is cut off in its line`() {
        models = listOf(SampleModel("As the project", whenChosen = NockerlSelectChosen(LONG, "from the project")))
        chosen = models[0]
        show {
            assertEquals(2, words(LONG).lines.lineCount)
            assertEquals("cut off", false, LONG in cutOff())
            assertEquals("Model, $LONG, from the project", said())

            val high = field().fetchSemanticsNode().size.height
            models = listOf(SampleModel("As the project", whenChosen = NockerlSelectChosen("Large 2.1", LONG)))
            chosen = models[0]
            waitForIdle()
            assertEquals("cut off", false, "Large 2.1" in cutOff())
            assertEquals(1 to true, words(LONG).lines.run { lineCount to isLineEllipsized(0) })
            assertEquals(44, field().fetchSemanticsNode().size.height)
            assertTrue("the long one takes two lines", high > 44)
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h500dp-mdpi")
    fun `a long list begins where the chosen one is, with others above and below it`() {
        models = List(30) { SampleModel("Model $it") }
        chosen = models[17]
        show {
            tapField()
            val seen = models.map { it.name }.filter { words(it).boundsInRoot.height > 0 }
            assertTrue("$seen", "Model 17" in seen && "Model 16" in seen && "Model 18" in seen)
        }
    }

    @Test
    fun `disabled options cannot be tapped, read as disabled, are skipped by keys, and can still be chosen`() {
        val expired = SampleModel("Personal 2", "Its login is not valid any more", enabled = false)
        models =
            listOf(
                SampleModel("As the project"),
                expired,
                SampleModel("Large 2.1"),
                SampleModel("Medium 4.6"),
            )
        chosen = expired
        byKeyboard()
        show {
            assertEquals("disabled chosen option still shows in the closed field", "Model, Personal 2", said())
            field().requestFocus()
            field().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(2, windows())
            val disabledRow =
                onNode(
                    SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton) and
                        hasText("Personal 2", substring = true),
                )
            // Disabled chosen option keeps Selected and also reports Disabled.
            assertEquals(true, disabledRow.says(SemanticsProperties.Selected))
            assertTrue("screen reader hears disabled", disabledRow.has(SemanticsProperties.Disabled))
            // Keyboard starts on the first enabled option when the chosen one is disabled.
            assertEquals("As the project", reachedInMenu())
            // Arrows and type-ahead jump over the disabled option.
            press(Key.DirectionDown)
            assertEquals("Large 2.1", reachedInMenu())
            press(Key.DirectionUp)
            assertEquals("As the project", reachedInMenu())
            press(Key.P)
            assertEquals("As the project", reachedInMenu())
            // Tapping the disabled row leaves the list open and keeps selection unchanged.
            disabledRow.performTouchInput { click() }
            waitForIdle()
            assertEquals(2 to "Personal 2", windows() to chosen?.name)
            // Tapping an enabled row picks it and closes the list.
            entry("Medium 4.6").performTouchInput { click() }
            waitForIdle()
            assertEquals(1 to "Medium 4.6", windows() to chosen?.name)
        }
    }

    @Test
    fun `combobox disabled options cannot be chosen and read as disabled`() {
        val expired = SampleModel("Personal 2", enabled = false)
        val ok = SampleModel("Large 2.1", enabled = true)
        var picked by mutableStateOf<SampleModel?>(null)
        showInChat(content = {
            NockerlCombobox(
                label = "Account",
                options = listOf(expired, ok),
                selected = picked,
                onSelect = { picked = it },
                optionLabel = { it.name },
                optionEnabled = { it.enabled },
            )
        }) {
            onNode(hasText("Account")).performTouchInput { click() }
            waitForIdle()
            val disabledItem = onAllNodes(hasText("Personal 2")).fetchSemanticsNodes().last()
            assertTrue("disabled item exposes Disabled", SemanticsProperties.Disabled in disabledItem.config)
            onNode(hasText("Personal 2")).performTouchInput { click() }
            waitForIdle()
            assertEquals(null, picked)
            onNode(hasText("Large 2.1")).performTouchInput { click() }
            waitForIdle()
            assertEquals("Large 2.1", picked?.name)

            // A disabled option can also be the currently selected one.
            picked = expired
            waitForIdle()
            onNode(hasText("Account")).performTouchInput { click() }
            waitForIdle()
            val selectedDisabled = onAllNodes(hasText("Personal 2")).fetchSemanticsNodes().last()
            assertTrue(
                "selected disabled item still exposes Disabled",
                SemanticsProperties.Disabled in selectedDisabled.config,
            )
            onNode(hasContentDescription("Selected")).assertExists()
        }
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = {
            if (hasBack) NockerlButton("Back", {})
            Box(Modifier.fillMaxSize().padding(16.dp), place) {
                SampleModelSelect(
                    models = models,
                    chosen = chosen,
                    modifier = Modifier.width(wide).testTag("select"),
                    placeholder = "Loading the models",
                    helperText = help,
                    errorText = error,
                    isLoading = isLoading,
                    onRetry = {
                        retries++
                        error = null
                        isLoading = true
                    },
                    onSelect = { chosen = it },
                )
            }
        }) { then() }

    /** Somebody has a keyboard, and nobody touches the screen. */
    private fun byKeyboard() = ShadowInstrumentation.getInstrumentation().setInTouchMode(false)

    private fun isField() = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList)

    private fun ComposeUiTest.field(): SemanticsNodeInteraction = onNode(isField())

    private fun ComposeUiTest.tapField() {
        field().performTouchInput { click() }
        waitForIdle()
    }

    private fun ComposeUiTest.select(): Rect = onNode(hasTestTag("select")).fetchSemanticsNode().place

    /** What a screen reader says at the field. */
    private fun ComposeUiTest.said(): String? = field().says(SemanticsProperties.ContentDescription)?.joinToString()

    private fun ComposeUiTest.focused(): String? =
        onNode(isFocused()).says(SemanticsProperties.ContentDescription)?.joinToString()

    private fun <T> SemanticsNodeInteraction.says(what: SemanticsPropertyKey<T>): T? =
        fetchSemanticsNode().config.getOrNull(what)

    private fun SemanticsNodeInteraction.has(what: SemanticsPropertyKey<*>): Boolean =
        what in fetchSemanticsNode().config

    /** The words themselves in the window that lies above all others, and not the row that they are in. */
    private fun ComposeUiTest.words(words: String): SemanticsNode =
        onAllNodes(hasText(words), useUnmergedTree = true).fetchSemanticsNodes().last()

    private companion object {
        const val LONG = "coder-small with a memory for one million words, only at night"
    }
}
