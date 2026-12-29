package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The line that stays pulled out: with all names beside the page or above it, and with all projects. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class NavLineNamesTest {
    private var taps = 0

    /** Whether something is open in the page, and closes with "Back". */
    private var isOpenInPage by mutableStateOf(false)
    private lateinit var back: OnBackPressedDispatcher

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `on a wide screen the names stay beside the page, until somebody pushes them back`() {
        val garden = Garden(1280, 800)
        show(garden) {
            sign("Main").performClick()
            assertEquals("the page has made room", 288f, page().left)
            tap(Offset(200f, 180f))
            assertEquals("a name leads there", listOf("pm"), garden.tapped)
            assertEquals("and the names are still there", 288f, page().left)
            tap(Offset(700f, 400f))
            assertEquals("the page is in use", 1, taps)
            push(Offset(250f, 500f), by = 30f)
            assertEquals("that was not far enough", 288f, page().left)
            push(Offset(250f, 500f), by = 60f)
            assertEquals(76f, page().left)
            assertEquals("the app can remember it", listOf(true, false), garden.heard)
        }
    }

    @Test
    fun `an app can begin with the names, and on a narrower screen they wait`() {
        val garden = Garden(1280, 800)
        garden.defaultOut = true
        show(garden) {
            assertEquals(288f, page().left)
            garden.size = 800 to 1280
            waitForIdle()
            assertEquals(76f, page().left)
            garden.size = 1280 to 800
            waitForIdle()
            assertEquals("when somebody turns the tablet back, they are there again", 288f, page().left)
            assertEquals("the app hears nothing of that", emptyList<Boolean>(), garden.heard)
        }
    }

    @Test
    fun `with less width they lie above the page, and go when they have done their work`() {
        val garden = Garden(852, 883)
        show(garden) {
            val ways =
                mapOf<String, ComposeUiTest.() -> Unit>(
                    "a tap beside them" to { tap(Offset(600f, 400f)) },
                    "back" to { runOnIdle { back.onBackPressed() } },
                    "a tap on the peak" to { tap(Offset(270f, 132f)) },
                    "a finger that pushes them" to { push(Offset(200f, 500f), by = 80f) },
                    "the same tap once more" to { sign("Main").performClick() },
                )
            for ((name, way) in ways) {
                sign("Main").performClick()
                waitForIdle()
                assertTrue("$name: they are there", areNamesThere())
                way()
                waitForIdle()
                assertTrue("$name closes them", !areNamesThere())
            }
            assertEquals("the page has not moved, and nobody has touched it", 76f to 0, page().left to taps)
            sign("Main").performClick()
            tap(Offset(200f, 180f))
            assertEquals("so does a choice", false to listOf("pm"), areNamesThere() to garden.tapped)
        }
    }

    @Test
    fun `a finger that lets go at the open one leaves the line out`() {
        for ((size, at) in listOf((852 to 883) to Offset(330f, 132f), (1280 to 800) to Offset(330f, 560f))) {
            val garden = Garden(size.first, size.second)
            show(garden) {
                onRoot().performTouchInput { swipe(Offset(50f, 200f), at, durationMillis = 300) }
                waitForIdle()
                assertTrue("$size", areNamesThere())
                assertEquals(emptyList<String>(), garden.tapped)
            }
        }
    }

    @Test
    fun `behind the dots stand all projects, and whoever has no room`() {
        val garden = Garden(852, 500)
        garden.groups = Groups
        garden.sessions = Garden.stops("Main", "PM", "Builder 1", "Builder 2", "Builder 3", "Builder 4", "Builder 5")
        show(garden) {
            assertTrue("${names()}", "Builder 5" !in names())
            button("All projects").performClick()
            val found = listOf("Builder 5, Greenhouse", "Pond", "Watering")
            assertEquals(
                found,
                found.filter { onAllNodes(hasContentDescription(it)).fetchSemanticsNodes().isNotEmpty() },
            )
            button("House").performClick()
            button("Kitchen").performClick()
            assertEquals(listOf("kitchen"), garden.tapped)
            onNode(hasSetTextAction()).assertDoesNotExist()
        }
    }

    @Test
    fun `somebody writes, and Enter takes the first one`() {
        val garden = Garden(852, 883)
        garden.groups = Groups
        show(garden) {
            sign("Main").performClick()
            button("Find a project").performClick()
            val field = onNode(hasSetTextAction())
            field.assertIsFocused().performTextInput("kit")
            field.performImeAction()
            assertEquals(listOf("kitchen"), garden.tapped)
            waitForIdle()
            assertTrue("everything is gone", !areNamesThere())
        }
    }

    @Test
    fun `back takes one step at a time`() {
        val garden = Garden(852, 883)
        garden.groups = Groups
        show(garden) {
            sign("Main").performClick()
            button("All projects").performClick()
            assertEquals(1, onAllNodes(hasSetTextAction()).fetchSemanticsNodes().size)
            runOnIdle { back.onBackPressed() }
            waitForIdle()
            onNode(hasSetTextAction()).assertDoesNotExist()
            assertTrue("the names are still there", areNamesThere())
            isOpenInPage = true
            waitForIdle()
            runOnIdle { back.onBackPressed() }
            waitForIdle()
            assertTrue(!areNamesThere())
            assertTrue("the page lies below them, so it comes later", isOpenInPage)
            runOnIdle { back.onBackPressed() }
            assertTrue(!isOpenInPage)
        }
    }

    @Test
    fun `on a small screen, all names stand below each other`() {
        val garden = Garden(411, 860)
        garden.groups = Groups
        garden.sessions = garden.sessions.map { it.copy(time = "2m") }
        garden.session("builder2") { copy(mark = ASKS) }
        show(garden) {
            sign("Main").performClick()
            val rows =
                listOf(
                    "Main, Greenhouse, 2 minutes",
                    "Builder 2, Greenhouse, waits for an answer, 2 minutes",
                    "Weather",
                )
            val tops = rows.map { row(it).fetchSemanticsNode().place.top }
            assertEquals("$tops", tops.sorted(), tops)
            assertEquals(
                "the places stand beside each other",
                1,
                listOf("Inbox", "Files")
                    .map {
                        row(it).fetchSemanticsNode().place.top
                    }.toSet()
                    .size,
            )
            row("Weather").performClick()
            assertEquals(listOf("weather"), garden.tapped)
            waitForIdle()
            onNode(hasContentDescription("Weather")).assertExists()
            assertEquals(
                "the page is free again",
                1,
                onAllNodes(hasContentDescription("Weather")).fetchSemanticsNodes().size,
            )
        }
    }

    @Test
    fun `however many they are, one sees some of the page below them`() {
        val garden = Garden(411, 860)
        garden.sessions = Garden.stops("Main", *Array(40) { "Builder ${it + 1}" })
        show(garden) {
            sign("Main").performClick()
            assertTrue(row("Files").fetchSemanticsNode().place.bottom <= 860 - 96)
            tap(Offset(200f, 840f))
            assertEquals(
                "a tap there closes them",
                0,
                onAllNodes(hasContentDescription("Files")).fetchSemanticsNodes().size,
            )
            assertEquals(0, taps)
        }
    }

    private fun show(
        garden: Garden,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = {
        back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
        garden.App {
            Box(Modifier.fillMaxSize().testTag(Garden.PAGE).clickable { taps++ })
            BackHandler(isOpenInPage) { isOpenInPage = false }
        }
    }) { then() }

    private fun ComposeUiTest.button(name: String): SemanticsNodeInteraction =
        onNode((hasContentDescription(name) or hasText(name)) and hasClickAction())

    /** In the list, and not on the line behind it. */
    private fun ComposeUiTest.row(says: String): SemanticsNodeInteraction =
        onAllNodes(hasContentDescription(says)).onLast()

    /** The button for a new session only stands there with the names. */
    private fun ComposeUiTest.areNamesThere(): Boolean =
        onAllNodes(hasContentDescription("New session")).fetchSemanticsNodes().isNotEmpty()

    private fun ComposeUiTest.push(
        from: Offset,
        by: Float,
    ) {
        onRoot().performTouchInput { swipe(from, from - Offset(by + 18, 0f), durationMillis = 200) }
        waitForIdle()
    }

    private companion object {
        val Groups =
            listOf(
                NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Pond")),
                NockerlNavGroup("House", Garden.stops("Kitchen", "Roof")),
            )
    }
}
