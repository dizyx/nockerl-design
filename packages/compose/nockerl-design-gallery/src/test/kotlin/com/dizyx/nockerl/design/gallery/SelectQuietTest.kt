package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.SoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSelectChosen
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.components.nockerlPanelRow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** Quiet NockerlSelect: ghost-button parity, 48dp touch without line inflation, truncation, fork row & flight behavior. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class SelectQuietTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `matches small ghost button, keeps 48dp touch without inflating its line, and hides label and help`() {
        var chosen by mutableStateOf(SampleForkAccounts[0])
        showInChat(content = {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                Row(Modifier.testTag("ghost-row")) {
                    NockerlButton(
                        text = "Personal 2",
                        onClick = {},
                        variant = NockerlButtonVariant.GHOST,
                        size = NockerlButtonSize.SM,
                        trailingContent = { Icon(DownGlyph, contentDescription = null, Modifier.size(12.dp)) },
                    )
                }
                Row(Modifier.testTag("quiet-row")) {
                    NockerlSelect(
                        label = "Account",
                        options = SampleForkAccounts,
                        selected = chosen,
                        onSelect = { chosen = it },
                        optionLabel = { it.name },
                        optionSecondary = { it.secondary },
                        optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                        helperText = "Hidden help line",
                        errorText = "Hidden error line",
                        modifier = Modifier.testTag("quiet-select"),
                        quiet = true,
                    )
                }
            }
        }) {
            val quietBox = onNodeWithTag("quiet-select").fetchSemanticsNode().place
            val quietRow = onNodeWithTag("quiet-row").fetchSemanticsNode().place
            val ghostWords = onAllNodes(hasText("Personal 2"), useUnmergedTree = true).fetchSemanticsNodes()[0].place
            val quietWords = onAllNodes(hasText("Personal 2"), useUnmergedTree = true).fetchSemanticsNodes()[1].place
            // 32dp visual height in its row without adding 48dp layout inflation.
            assertEquals(32f, quietBox.height, 1f)
            assertEquals(32f, quietRow.height, 1f)
            // Words start at the exact same x as the small ghost button (12dp inside left edge).
            assertEquals(ghostWords.left, quietWords.left, 1f)
            // No visible label or helper/error text rendered.
            assertEquals(0, onAllNodes(hasText("Account"), useUnmergedTree = true).fetchSemanticsNodes().size)
            assertEquals(0, onAllNodes(hasText("Hidden help line"), useUnmergedTree = true).fetchSemanticsNodes().size)
            assertEquals(0, onAllNodes(hasText("Hidden error line"), useUnmergedTree = true).fetchSemanticsNodes().size)
            // Screen reader still hears the label, chosen name, and note.
            val field = onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList))
            assertEquals(
                "Account, Personal 2, 38% left",
                field
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.ContentDescription)
                    ?.joinToString(),
            )
            // Touch target is 48dp tall: tapping 6dp above the 32dp box still opens the list.
            val hitBounds = field.fetchSemanticsNode().boundsInRoot
            assertTrue("touch height >= 48dp: ${hitBounds.height}", hitBounds.height >= 48f)
            onRoot().performTouchInput { click(Offset(quietBox.center.x, quietBox.top - 6f)) }
            waitForIdle()
            assertEquals(2, windows())
        }
    }

    @Test
    fun `is as wide as its words, and when narrowed first the note ellipsizes and then the name`() {
        var boxWidth by mutableStateOf<Dp>(360.dp)
        val chosen = SampleForkAccounts[0]
        showInChat(content = {
            Box(Modifier.padding(16.dp).width(boxWidth)) {
                NockerlSelect(
                    label = "Account",
                    options = SampleForkAccounts,
                    selected = chosen,
                    onSelect = {},
                    optionLabel = { it.name },
                    optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                    modifier = Modifier.testTag("quiet-select"),
                    quiet = true,
                )
            }
        }) {
            val fullW = onNodeWithTag("quiet-select").fetchSemanticsNode().place.width
            assertTrue("as wide as its words, not 360dp: $fullW", fullW < 240f)
            assertFalse(words("Personal 2").lines.isLineEllipsized(0))
            assertFalse(words("38% left").lines.isLineEllipsized(0))

            // Slightly narrower than full width: note ellipsizes, name stays intact.
            boxWidth = (fullW - 20f).dp
            waitForIdle()
            assertFalse(words("Personal 2").lines.isLineEllipsized(0))
            assertTrue(words("38% left").lines.isLineEllipsized(0))

            // Narrower than the name: note drops and name ellipsizes.
            boxWidth = 68.dp
            waitForIdle()
            assertTrue(words("Personal 2").lines.isLineEllipsized(0))
        }
    }

    @Test
    fun `list opens 6dp below left-aligned, sized to its names, and flips 6dp above when near bottom`() {
        var place by mutableStateOf(Alignment.TopStart)
        val shortOptions = listOf("Off", "Low", "High")
        var chosen by mutableStateOf(shortOptions[0])
        showInChat(content = {
            Box(Modifier.fillMaxSize().padding(16.dp), place) {
                NockerlSelect(
                    label = "Level",
                    options = shortOptions,
                    selected = chosen,
                    onSelect = { chosen = it },
                    optionLabel = { it },
                    modifier = Modifier.testTag("quiet-select"),
                    quiet = true,
                )
            }
        }) {
            val trigger = onNodeWithTag("quiet-select").fetchSemanticsNode().place
            onNode(
                SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList),
            ).performTouchInput { click() }
            waitForIdle()
            assertEquals(2, windows())
            val below = menuPlace()
            assertEquals(trigger.left, below.left.toFloat(), 1f)
            assertEquals(trigger.bottom + 6f, below.top.toFloat(), 1f)
            assertTrue("sized to names, not 216dp: ${below.width}", below.width < 180)
            goBack()
            assertEquals(1, windows())

            place = Alignment.BottomStart
            waitForIdle()
            val lowTrigger = onNodeWithTag("quiet-select").fetchSemanticsNode().place
            onNode(
                SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList),
            ).performTouchInput { click() }
            waitForIdle()
            val above = menuPlace()
            assertEquals(lowTrigger.left, above.left.toFloat(), 1f)
            // The shadow below the list is 4dp high.
            assertEquals(lowTrigger.top - 6f, above.bottom - 4f, 1f)
        }
    }

    @Test
    fun `in a fork row, tap skips textarea and keyboard, Back and Escape close list, and choosing keeps text`() {
        var panelOpen by mutableStateOf(true)
        var text by mutableStateOf("Read the soil sensors")
        var account by mutableStateOf(SampleForkAccounts[0])
        var keyboardShows = 0
        val spyKeyboard =
            object : SoftwareKeyboardController {
                override fun show() {
                    keyboardShows++
                }

                override fun hide() {}
            }
        byKeyboard()
        showInChat(content = {
            CompositionLocalProvider(LocalSoftwareKeyboardController provides spyKeyboard) {
                NockerlSessionChipsBar(
                    sessions = forkBaseSessions(),
                    open = "meadow",
                    onOpen = {},
                    title = "Greenhouse",
                    modifier = Modifier.testTag("bar"),
                    panelAbout = if (panelOpen) "meadow" else null,
                    onPanelClose = { panelOpen = false },
                    panel =
                        if (panelOpen) {
                            {
                                NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                                    NockerlTextArea(
                                        value = text,
                                        onValueChange = { text = it },
                                        label = "Idea 1",
                                        showLabel = false,
                                        minLines = 1,
                                        maxLines = 4,
                                        restLines = 2,
                                        onMic = {},
                                        modifier = Modifier.fillMaxWidth().testTag("fork-row").nockerlPanelRow("one"),
                                        accessory = {
                                            NockerlSelect(
                                                label = "Account",
                                                options = SampleForkAccounts,
                                                selected = account,
                                                onSelect = { account = it },
                                                optionLabel = { it.name },
                                                optionSecondary = { it.secondary },
                                                optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                                                modifier = Modifier.testTag("quiet-select"),
                                                quiet = true,
                                            )
                                        },
                                    )
                                }
                            }
                        } else {
                            null
                        },
                )
            }
        }) {
            val rowBefore = onNodeWithTag("fork-row").fetchSemanticsNode().place
            val selectNode = onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList))

            // Tap on quiet select: opens list, does not focus textarea or request keyboard, and list extends below panel edge unclipped.
            val panelBounds = onNodeWithTag("bar").fetchSemanticsNode().place
            selectNode.performTouchInput { click() }
            waitForIdle()
            assertEquals(2, windows())
            assertEquals(0, keyboardShows)
            assertFalse(
                onNode(hasSetTextAction()).fetchSemanticsNode().config.getOrNull(SemanticsProperties.Focused) == true,
            )
            assertTrue(
                "list extends past panel edge: ${menuPlace().bottom} > ${panelBounds.bottom}",
                menuPlace().bottom > panelBounds.bottom,
            )
            assertTrue(seenInMenu("Alpine Club"))

            // Back closes ONLY the list, panel stays open.
            goBack()
            assertEquals(1, windows())
            assertTrue(panelOpen)

            // Keyboard open + Escape closes ONLY the list and keeps focus on the select.
            selectNode.requestFocus()
            selectNode.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(2, windows())
            goBack(android.view.KeyEvent.KEYCODE_ESCAPE)
            assertEquals(1, windows())
            assertTrue(panelOpen)
            assertEquals(
                "Account, Personal 2, 38% left",
                onNode(
                    isFocused(),
                ).fetchSemanticsNode().config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString(),
            )

            // Tap beside closes ONLY the list, panel stays open.
            selectNode.performTouchInput { click() }
            waitForIdle()
            assertEquals(2, windows())
            touchBesideMenu()
            assertEquals(1, windows())
            assertTrue(panelOpen)

            // Type in textarea, then navigate with all keys (arrows, Home, End, letters) and pick another account:
            // typed text stays and row height does not move.
            onNode(hasSetTextAction()).performTextInput(" now")
            waitForIdle()
            assertEquals("Read the soil sensors now", text)
            selectNode.requestFocus()
            selectNode.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals("Personal 2", reachedInMenu())
            press(Key.MoveEnd)
            assertEquals("Alpine Club", reachedInMenu())
            press(Key.MoveHome)
            assertEquals("Personal 2", reachedInMenu())
            press(Key.DirectionDown)
            assertEquals("Personal 1", reachedInMenu())
            press(Key.A)
            assertEquals("Alpine Club", reachedInMenu())
            press(Key.DirectionUp)
            assertEquals("Personal 1", reachedInMenu())
            press(Key.Enter)
            assertEquals(1, windows())
            assertEquals("Personal 1", account.name)
            assertEquals("Read the soil sensors now", text)
            assertEquals(rowBefore.height, onNodeWithTag("fork-row").fetchSemanticsNode().place.height, 1f)
        }
    }

    @Test
    fun `when the container around the quiet select scrolls, the open list moves along with its words`() {
        var scrollTo by mutableStateOf(0)
        var account by mutableStateOf(SampleForkAccounts[0])
        showInChat(content = {
            val scroll = rememberScrollState()
            LaunchedEffect(scrollTo) { scroll.scrollTo(scrollTo) }
            Column(Modifier.fillMaxSize().verticalScroll(scroll).padding(16.dp)) {
                Box(Modifier.size(120.dp))
                NockerlSelect(
                    label = "Account",
                    options = SampleForkAccounts,
                    selected = account,
                    onSelect = { account = it },
                    optionLabel = { it.name },
                    optionSecondary = { it.secondary },
                    optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                    modifier = Modifier.testTag("quiet-select"),
                    quiet = true,
                )
                Box(Modifier.size(900.dp))
            }
        }) {
            onNode(
                SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList),
            ).performTouchInput { click() }
            waitForIdle()
            assertEquals(2, windows())
            val beforeTop = menuPlace().top
            scrollTo = 40
            waitForIdle()
            val afterTop = menuPlace().top
            assertEquals(beforeTop - 40, afterTop)
        }
    }

    @Test
    fun `when a fork row flies up into the pill while its list is open, the list closes first`() {
        var sessions by mutableStateOf(forkBaseSessions())
        var panelOpen by mutableStateOf(true)
        var account by mutableStateOf(SampleForkAccounts[0])
        showInChat(content = {
            NockerlSessionChipsBar(
                sessions = sessions,
                open = "meadow",
                onOpen = {},
                title = "Greenhouse",
                panelAbout = if (panelOpen) "meadow" else null,
                onPanelClose = { panelOpen = false },
                panel =
                    if (panelOpen) {
                        {
                            NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                                NockerlTextArea(
                                    value = "Check the south ridge",
                                    onValueChange = {},
                                    label = "Idea 1",
                                    showLabel = false,
                                    minLines = 1,
                                    onMic = {},
                                    modifier = Modifier.fillMaxWidth().nockerlPanelRow("one"),
                                    accessory = {
                                        NockerlSelect(
                                            label = "Account",
                                            options = SampleForkAccounts,
                                            selected = account,
                                            onSelect = { account = it },
                                            optionLabel = { it.name },
                                            optionSecondary = { it.secondary },
                                            optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                                            quiet = true,
                                        )
                                    },
                                )
                            }
                        }
                    } else {
                        null
                    },
            )
        }) {
            onNode(
                SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList),
            ).performTouchInput { click() }
            waitForIdle()
            assertEquals(2, windows())

            // Start fork flight while the list is open: list must close immediately.
            sessions =
                sessions.take(2) +
                listOf(
                    NockerlSession("fork-one", "South Ridge", NockerlSessionState.WORKS, context = 0.31f, from = "one"),
                ) +
                sessions.drop(2)
            panelOpen = false
            waitForIdle()
            assertEquals(1, windows())
        }
    }

    private fun byKeyboard() = ShadowInstrumentation.getInstrumentation().setInTouchMode(false)

    private fun ComposeUiTest.words(text: String): SemanticsNode =
        onAllNodes(hasText(text), useUnmergedTree = true).fetchSemanticsNodes().last()

    private companion object {
        val DownGlyph = drawing("m6 9 6 6 6-6", thick = 2f)
    }
}
