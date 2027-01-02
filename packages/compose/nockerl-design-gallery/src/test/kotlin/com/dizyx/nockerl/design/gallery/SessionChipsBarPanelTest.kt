package com.dizyx.nockerl.design.gallery

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlProjectPage
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
@OptIn(ExperimentalTestApi::class)
class SessionChipsBarPanelTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `plus becomes Close x when open, and without onAdd the x still appears while open`() {
        var openPanel by mutableStateOf(false)
        var addCalls = 0
        var closeCalls = 0
        showInChat(
            content = {
                NockerlSessionChipsBar(
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    title = "Greenhouse",
                    onAdd = { addCalls++ },
                    panel =
                        if (openPanel) {
                            { NockerlSessionPanel("New one", isNew = true) { Text("Inside") } }
                        } else {
                            null
                        },
                    panelAbout = if (openPanel) "new" else null,
                    onPanelClose = {
                        closeCalls++
                        openPanel = false
                    },
                )
            },
        ) {
            onNodeWithContentDescription("New session").performClick()
            waitForIdle()
            assertEquals(1, addCalls)

            openPanel = true
            waitForIdle()
            onNodeWithContentDescription("Close").assertIsDisplayed().performClick()
            waitForIdle()
            assertEquals(1, closeCalls)
            assertFalse(openPanel)
            onNodeWithContentDescription("New session").assertIsDisplayed()
        }

        // Without onAdd: no button when closed, Close x appears when open and closes on tap.
        var withoutAddOpen by mutableStateOf(false)
        showInChat(
            content = {
                NockerlSessionChipsBar(
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    onAdd = null,
                    panel =
                        if (withoutAddOpen) {
                            { NockerlSessionPanel("PM", isNew = false) { Text("Details") } }
                        } else {
                            null
                        },
                    panelAbout = if (withoutAddOpen) "pm" else null,
                    onPanelClose = { withoutAddOpen = false },
                )
            },
        ) {
            onNodeWithContentDescription("Close").assertDoesNotExist()
            withoutAddOpen = true
            waitForIdle()
            onNodeWithContentDescription("Close").assertIsDisplayed().performClick()
            waitForIdle()
            assertFalse(withoutAddOpen)
            onNodeWithContentDescription("Close").assertDoesNotExist()
        }
    }

    @Test
    fun `back closes rename first, then the app page, then the panel`() =
        runComposeUiTest {
            var panelOpen by mutableStateOf(true)
            var page by mutableStateOf("confirm")
            var name by mutableStateOf("North Hut")
            var dispatcher: androidx.activity.OnBackPressedDispatcher? = null

            setContent {
                dispatcher = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = withLeft(0.6f).take(3),
                        open = "main",
                        onOpen = {},
                        onAdd = {},
                        panel =
                            if (panelOpen) {
                                {
                                    NockerlSessionPanel(
                                        title = name,
                                        onTitleChange = { name = it },
                                        isNew = false,
                                        page = page,
                                    ) {
                                        if (page == "confirm") {
                                            BackHandler { page = "main" }
                                            Text("Confirm step")
                                        } else {
                                            Text("Main step")
                                        }
                                    }
                                }
                            } else {
                                null
                            },
                        panelAbout = if (panelOpen) "pm" else null,
                        onPanelClose = { panelOpen = false },
                    )
                }
            }
            waitForIdle()

            // Start renaming while on the confirm sub-page.
            onNodeWithContentDescription("Rename").performClick()
            waitForIdle()
            onNodeWithContentDescription("Session name").assertExists()

            // 1st Back -> cancels rename only.
            runOnUiThread { dispatcher!!.onBackPressed() }
            waitForIdle()
            onNodeWithContentDescription("Session name").assertDoesNotExist()
            assertEquals("confirm", page)
            assertTrue(panelOpen)

            // 2nd Back -> pops the app's confirm page back to main.
            runOnUiThread { dispatcher!!.onBackPressed() }
            waitForIdle()
            assertEquals("main", page)
            assertTrue(panelOpen)

            // 3rd Back -> closes the panel.
            runOnUiThread { dispatcher!!.onBackPressed() }
            waitForIdle()
            assertFalse(panelOpen)
        }

    @Test
    fun `panel lies over chat, respects panelFreeBelow and keyboard, and scrolls body while head stays`() {
        var openPanel by mutableStateOf(false)
        showInChat(
            content = {
                Box(Modifier.fillMaxSize()) {
                    Column(Modifier.fillMaxSize().padding(top = 200.dp)) {
                        Text("Chat message below", Modifier.testTag("chat-msg"))
                    }
                    NockerlSessionChipsBar(
                        sessions = withLeft(0.6f).take(3),
                        open = "main",
                        onOpen = {},
                        title = "Greenhouse",
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelFreeBelow = 96.dp,
                        panelAbout = if (openPanel) "pm" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                {
                                    NockerlSessionPanel(
                                        title = "Meadow",
                                        isNew = false,
                                        modifier = Modifier.testTag("panel"),
                                    ) {
                                        repeat(30) { i ->
                                            Box(Modifier.fillMaxWidth().height(60.dp)) {
                                                Text("Long item $i")
                                            }
                                        }
                                    }
                                }
                            } else {
                                null
                            },
                    )
                }
            },
        ) {
            val chatBefore = onNodeWithTag("chat-msg").fetchSemanticsNode().place.top
            openPanel = true
            waitForIdle()
            // Chat did not move a single pixel.
            assertEquals(chatBefore, onNodeWithTag("chat-msg").fetchSemanticsNode().place.top, 0.5f)
            // Panel ends at least panelFreeBelow (96dp) above 970dp room bottom.
            val barPlace = onNodeWithTag("bar").fetchSemanticsNode().place
            assertTrue("bar bottom ${barPlace.bottom} <= ${970f - 96f + 1f}", barPlace.bottom <= 970f - 96f + 1f)

            // Scrolling body keeps head fixed.
            val headBefore = onNodeWithText("Meadow").fetchSemanticsNode().place.top
            onNodeWithText("Long item 2").performTouchInput { swipeUp() }
            waitForIdle()
            assertEquals(headBefore, onNodeWithText("Meadow").fetchSemanticsNode().place.top, 0.5f)

            // Raising the keyboard shrinks the panel to end above the keyboard.
            keyboard(320)
            val withKb = onNodeWithTag("bar").fetchSemanticsNode().place
            assertTrue("bar bottom with kb ${withKb.bottom} <= ${970f - 320f}", withKb.bottom <= 970f - 320f)
            keyboard(0)
        }
    }

    @Test
    fun `runsOn cannot be pressed while open and comes back clickable when closed`() {
        var openPanel by mutableStateOf(false)
        var holdCalls = 0
        showInChat(
            content = {
                NockerlSessionChipsBar(
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    title = "Greenhouse",
                    onAdd = {},
                    onHold = { holdCalls++ },
                    panelAbout = if (openPanel) "pm" else null,
                    onPanelClose = { openPanel = false },
                    panel =
                        if (openPanel) {
                            { NockerlSessionPanel("PM", isNew = false) { Text("Body") } }
                        } else {
                            null
                        },
                )
            },
        ) {
            // Closed: runsOn is clickable.
            onNodeWithText("Personal 2", substring = true).performClick()
            waitForIdle()
            assertEquals(1, holdCalls)

            // Open: runsOn is hidden from TalkBack and cannot be pressed.
            openPanel = true
            waitForIdle()
            onNodeWithText("Personal 2", substring = true).assertDoesNotExist()

            // Closed again: runsOn returns clickable.
            openPanel = false
            waitForIdle()
            onNodeWithText("Personal 2", substring = true).performClick()
            waitForIdle()
            assertEquals(2, holdCalls)
        }
    }

    @Test
    fun `row scrolls once to panelAbout on open and stays where scrolled while typing`() {
        val many = (1..12).map { i -> NockerlSession("s$i", "Session $i") }
        var openPanel by mutableStateOf(false)
        var about by mutableStateOf<String?>(null)
        var draft by mutableStateOf("Note")
        showInChat(
            content = {
                NockerlSessionChipsBar(
                    sessions = many,
                    open = "s1",
                    onOpen = {},
                    onAdd = {},
                    panelAbout = about,
                    onPanelClose = { openPanel = false },
                    panel =
                        if (openPanel) {
                            {
                                NockerlSessionPanel(
                                    title = draft,
                                    onTitleChange = { draft = it },
                                    isNew = true,
                                ) { Text("Draft $draft") }
                            }
                        } else {
                            null
                        },
                )
            },
        ) {
            // Open about s10 (initially offscreen right) -> row brings s10 into view.
            about = "s10"
            openPanel = true
            waitForIdle()
            val s10Place = onNodeWithText("Session 10").fetchSemanticsNode().place
            assertTrue("Session 10 brought into view: $s10Place", s10Place.left >= 0f && s10Place.right <= 443f)

            // User scrolls the row manually; typing in the panel must not move the row back.
            onNodeWithText("Session 10").performTouchInput { swipeLeft() }
            waitForIdle()
            val afterScroll = onNodeWithText("Session 10").fetchSemanticsNode().place.left

            draft = "Note updated while typing"
            waitForIdle()
            assertEquals(afterScroll, onNodeWithText("Session 10").fetchSemanticsNode().place.left, 0.5f)
        }
    }

    @Test
    fun `talkback gives the panel its session title, reads it after the row, and hides it while closing`() {
        turnScreenReaderOn()
        var openPanel by mutableStateOf(true)
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    Column(Modifier.fillMaxSize()) {
                        NockerlSessionChipsBar(
                            sessions = withLeft(0.6f).take(3),
                            open = "main",
                            onOpen = {},
                            title = "Greenhouse",
                            onAdd = {},
                            panelAbout = if (openPanel) "pm" else null,
                            onPanelClose = { openPanel = false },
                            panel =
                                if (openPanel) {
                                    {
                                        NockerlSessionPanel(
                                            title = "North Hut",
                                            isNew = false,
                                            modifier = Modifier.testTag("panel"),
                                        ) { Text("Panel detail text") }
                                    }
                                } else {
                                    null
                                },
                        )
                        Text("Message below")
                    }
                }
            }
            waitForIdle()

            val paneTitle = onNodeWithTag("panel").fetchSemanticsNode().config.getOrNull(SemanticsProperties.PaneTitle)
            assertEquals("North Hut", paneTitle)

            val order = readingOrder()
            val rowIdx = order.indexOfFirst { it.contains("Close") }
            val panelIdx = order.indexOfFirst { it.contains("Panel detail text") }
            val chatIdx = order.indexOfFirst { it.contains("Message below") }
            assertTrue(
                "panel ($panelIdx) comes after row ($rowIdx) and before chat ($chatIdx): $order",
                rowIdx in 0 until panelIdx && panelIdx < chatIdx,
            )

            // Mid-close: nothing inside the panel is reachable to TalkBack.
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { openPanel = false }
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            onNodeWithText("Panel detail text").assertDoesNotExist()
            mainClock.autoAdvance = true
            waitForIdle()
        }
    }

    @Test
    fun `project page on a phone brings the pill back when a panel opens and keeps it while open`() {
        var openPanel by mutableStateOf(false)
        showInChat(
            content = {
                // It begins at the newest message, as a chat does.
                val listState = rememberLazyListState(initialFirstVisibleItemIndex = 39)
                NockerlProjectPage(
                    name = "Greenhouse",
                    sessions = withLeft(0.6f).take(3),
                    open = "main",
                    onOpen = {},
                    onAdd = {},
                    messages = listState,
                    insets = WindowInsets(0),
                    panelAbout = if (openPanel) "pm" else null,
                    onPanelClose = { openPanel = false },
                    panel =
                        if (openPanel) {
                            { NockerlSessionPanel("PM", isNew = false) { Text("Inside project page") } }
                        } else {
                            null
                        },
                ) { _, top ->
                    LazyColumn(state = listState, modifier = Modifier.fillMaxSize().testTag("chat-list")) {
                        items(40) { i ->
                            Box(Modifier.fillMaxWidth().height(80.dp).padding(top = if (i == 0) top else 0.dp)) {
                                Text("Chat row $i")
                            }
                        }
                    }
                }
            },
        ) {
            val pillTopInitial = onNodeWithText("Main").fetchSemanticsNode().place.top
            // Somebody reads what came before, so the pill goes up behind the line.
            onNodeWithTag("chat-list").performTouchInput { swipeDown() }
            waitForIdle()
            val pillTopHidden = onNodeWithText("Main").fetchSemanticsNode().place.top
            assertTrue("pill scrolled away ($pillTopHidden < $pillTopInitial)", pillTopHidden < pillTopInitial - 20f)

            // Opening panel brings the pill back immediately.
            openPanel = true
            waitForIdle()
            val pillTopBack = onNodeWithText("Main").fetchSemanticsNode().place.top
            assertEquals(pillTopInitial, pillTopBack, 2f)

            // Scrolling while panel is open keeps the pill visible.
            onNodeWithTag("chat-list").performTouchInput { swipeDown() }
            waitForIdle()
            assertEquals(pillTopInitial, onNodeWithText("Main").fetchSemanticsNode().place.top, 2f)
        }
    }
}
