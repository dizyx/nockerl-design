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
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.SemanticsNodeInteractionCollection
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
            sign("Greenhouse").performClick()
            assertEquals("the page has made room", 400f, page().left)
            tap(Offset(200f, 132f))
            assertEquals("a name leads there", listOf("watering"), garden.tapped)
            assertEquals("and the names are still there", 400f, page().left)
            tap(Offset(700f, 400f))
            assertEquals("the page is in use", 1, taps)

            push(Offset(350f, 500f), by = 30f)
            assertEquals("that was not far enough", 400f, page().left)
            push(Offset(350f, 500f), by = 60f)
            assertEquals(76f, page().left)
            assertEquals("the app can remember it", listOf(true, false), garden.heard)
        }
    }

    @Test
    fun `an app can begin with the names, and on a narrower screen they wait`() {
        val garden = Garden(1280, 800)
        garden.defaultOut = true
        show(garden) {
            assertEquals(400f, page().left)
            garden.size = 800 to 1280
            waitForIdle()
            assertEquals(76f, page().left)
            garden.size = 1280 to 800
            waitForIdle()
            assertEquals("when somebody turns the tablet back, they are there again", 400f, page().left)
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
                    "a tap on the peak" to { tap(Offset(382f, 84f)) },
                    "a finger that pushes them" to { push(Offset(200f, 500f), by = 80f) },
                    "the same tap once more" to { sign("Greenhouse").performClick() },
                )
            for ((name, way) in ways) {
                sign("Greenhouse").performClick()
                waitForIdle()
                assertTrue("$name: they are there", areNamesThere())
                way()
                waitForIdle()
                assertTrue("$name closes them", !areNamesThere())
            }
            assertEquals("the page has not moved, and nobody has touched it", 76f to 0, page().left to taps)
            sign("Greenhouse").performClick()
            tap(Offset(200f, 132f))
            assertEquals("so does a choice", false to listOf("watering"), areNamesThere() to garden.tapped)
        }
    }

    @Test
    fun `a finger that lets go at the open one leaves the line out`() {
        for ((size, at) in listOf((852 to 883) to Offset(330f, 84f), (1280 to 800) to Offset(330f, 560f))) {
            val garden = Garden(size.first, size.second)
            show(garden) {
                onRoot().performTouchInput { swipe(at.copy(x = 50f), at, durationMillis = 300) }
                waitForIdle()
                assertTrue("$size", areNamesThere())
                assertEquals(emptyList<String>(), garden.tapped)
            }
        }
    }

    @Test
    fun `behind the dots and the plus stand all projects, and whoever has no room`() {
        val garden = Garden(852, 500)
        garden.groups = Groups
        garden.projects += Garden.stops("Bees", "Tools", "Shop")
        show(garden) {
            assertEquals(listOf("Greenhouse", "Watering", "Weather", "Pond", "Seeds", "Compost"), names().dropLast(2))
            for (way in listOf("More projects", "Add a project")) {
                button(way).performClick()
                val found = listOf("Bees", "Tools", "Shop", "Path, Garden", "Greenhouse, Garden, on the line")
                assertEquals("$way: first whoever has no room", found, found.sortedBy { row(it).place().top })
                button(way).performClick()
                onNode(hasSetTextAction()).assertDoesNotExist()
            }

            button("Add a project").performClick()
            button("House").performClick()
            button("Kitchen, House").performClick()
            assertEquals(listOf("kitchen"), garden.added)
            onNode(hasSetTextAction()).assertDoesNotExist()
        }
    }

    @Test
    fun `somebody writes, and Enter takes the first one`() {
        val garden = Garden(852, 883)
        garden.groups = Groups
        show(garden) {
            button("Add a project").performClick()
            val field = onNode(hasSetTextAction())
            field.performTextInput("kit")
            field.performImeAction()
            assertEquals(listOf("kitchen"), garden.added)
            waitForIdle()
            field.assertDoesNotExist()
        }
    }

    @Test
    fun `back takes one step at a time`() {
        val garden = Garden(852, 883)
        garden.groups = Groups
        show(garden) {
            sign("Greenhouse").performClick()
            button("Add a project").performClick()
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
        garden.project("weather") { copy(mark = ASKS) }
        show(garden) {
            sign("Greenhouse").performClick()
            val weather = "Weather, Garden, waits for an answer"
            val rows = listOf("Greenhouse, Garden", weather, "Compost", "Add a project")
            val tops = rows.map { row(it).place().top }
            assertEquals("$tops", tops.sorted(), tops)
            val places = listOf("Inbox", "Files").map { row(it).place().top }
            assertEquals("the places stand beside each other", 1, places.toSet().size)

            row(weather).performClick()
            assertEquals(listOf("weather"), garden.tapped)
            waitForIdle()
            assertEquals("the page is free again", 1, onAllNodes(hasContentDescription(weather)).count())

            sign("Weather").performClick()
            row("Add a project").performClick()
            assertEquals("the plus leads to all of them", 1, onAllNodes(hasSetTextAction()).count())
        }
    }

    @Test
    fun `however many they are, one sees some of the page below them`() {
        val garden = Garden(411, 860)
        garden.projects += Garden.stops(*Array(40) { "Bed ${it + 1}" })
        show(garden) {
            sign("Greenhouse").performClick()
            assertTrue(row("Files").place().bottom <= 860 - 96)
            tap(Offset(200f, 840f))
            assertEquals("a tap there closes them", 0, onAllNodes(hasContentDescription("Files")).count())
            assertEquals(0, taps)
        }
    }

    @Test
    fun `the open organization has a pencil behind its name, without moving the baseline`() {
        val garden = Garden(1280, 800)
        garden.groups = Groups
        garden.editsGroups = true
        show(garden) {
            button("Add a project").performClick()
            waitForIdle()
            val withPencil = listOf("Garden", "House").associateWith { onNode(hasText(it)).place().bottom }
            button("Edit Garden").performClick()
            assertEquals(listOf("Garden"), garden.editedGroups)
            // Switching organization moves the pencil to the newly chosen one.
            button("House").performClick()
            waitForIdle()
            onNode(hasContentDescription("Edit Garden")).assertDoesNotExist()
            button("Edit House").performClick()
            assertEquals(listOf("Garden", "House"), garden.editedGroups)
            // While searching, no organization is open, so there is no pencil and the words keep their baseline.
            onNode(hasSetTextAction()).performTextInput("green")
            waitForIdle()
            onNode(hasContentDescription("Edit House")).assertDoesNotExist()
            onNode(hasContentDescription("Edit Garden")).assertDoesNotExist()
            assertEquals(withPencil, listOf("Garden", "House").associateWith { onNode(hasText(it)).place().bottom })
        }
    }

    @Test
    fun `without onEditGroup there is no pencil, and the baseline stays the same`() {
        val garden = Garden(1280, 800)
        garden.groups = Groups
        garden.editsGroups = false
        show(garden) {
            button("Add a project").performClick()
            waitForIdle()
            onNode(hasContentDescription("Edit Garden")).assertDoesNotExist()
            val without = listOf("Garden", "House").associateWith { onNode(hasText(it)).place().bottom }
            garden.editsGroups = true
            waitForIdle()
            button("Edit Garden").assertExists()
            val with = listOf("Garden", "House").associateWith { onNode(hasText(it)).place().bottom }
            assertEquals(without, with)
        }
    }

    @Test
    fun `the list of all projects keeps the open organization by id across renames and duplicate names`() {
        val garden = Garden(1280, 800)
        val gardenProjects = Garden.stops("Greenhouse", "Watering", "Weather")
        val houseProjects = Garden.stops("Kitchen")
        garden.groups =
            listOf(
                NockerlNavGroup("Garden", gardenProjects, id = "org-1"),
                NockerlNavGroup("House", houseProjects, id = "org-2"),
            )
        garden.editsGroups = true
        show(garden) {
            button("Add a project").performClick()
            waitForIdle()
            button("House").performClick()
            waitForIdle()
            row("Kitchen, House").assertExists()
            // Rename the open organization while the list stays open.
            garden.groups =
                listOf(
                    NockerlNavGroup("Garden", gardenProjects, id = "org-1"),
                    NockerlNavGroup("Home", houseProjects, id = "org-2"),
                )
            waitForIdle()
            button("Edit Home").assertExists()
            row("Kitchen, Home").assertExists()
            // Two organizations with the same name stay distinct by id.
            garden.groups =
                listOf(
                    NockerlNavGroup("Shared", gardenProjects, id = "org-1"),
                    NockerlNavGroup("Shared", houseProjects, id = "org-2"),
                )
            waitForIdle()
            assertEquals(1, onAllNodes(hasContentDescription("Edit Shared")).count())
            row("Kitchen, Shared").assertExists()
            button("Edit Shared").performClick()
            assertEquals(listOf("org-2"), garden.editedGroups)
        }
    }

    @Test
    fun `without room for the logo, the name of the app does not stand there either`() {
        for ((high, hasLogo) in listOf(1200 to true, 500 to false)) {
            val garden = Garden(1300, high)
            garden.projects += Garden.stops(*Array(4) { "Bed ${it + 1}" })
            show(garden) {
                sign("Greenhouse").performClick()
                val seen = onAllNodes(hasText("Nockerl")).fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }
                assertEquals("$high", hasLogo, seen.isNotEmpty())
            }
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

    private fun SemanticsNodeInteraction.place(): Rect = fetchSemanticsNode().place

    private fun SemanticsNodeInteractionCollection.count(): Int = fetchSemanticsNodes().size

    /** The name of the app only stands there with all the others. */
    private fun ComposeUiTest.areNamesThere(): Boolean = onAllNodes(hasText("Nockerl")).count() > 0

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
                NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Path")),
                NockerlNavGroup("House", Garden.stops("Kitchen", "Roof")),
            )
    }
}
