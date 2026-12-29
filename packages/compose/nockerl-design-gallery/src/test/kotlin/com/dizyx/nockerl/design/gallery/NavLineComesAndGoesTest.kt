package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.components.NockerlNavGroup
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** One tap puts a project on the line, and one takes it off. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class NavLineComesAndGoesTest {
    private val garden =
        Garden(1280, 800).apply {
            groups = listOf(NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Path")))
            defaultOut = true
        }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap in the list puts a project at the end of the line, and it opens`() =
        show {
            button("Add a project").performClick()
            button("Path, Garden").performClick()
            assertEquals(listOf("path"), garden.added)
            waitForIdle()
            onNode(hasSetTextAction()).assertDoesNotExist()
            assertEquals("behind the six that were there", "Path", names()[6])
            sign("Path").assertIsSelected()
            assertEquals("the names stay beside the page", 400f, page().left)
        }

    @Test
    fun `whoever is on the line stands below the others, and a tap only opens it`() =
        show {
            button("Add a project").performClick()
            val rows = listOf("Path, Garden", "Greenhouse, Garden, on the line", "Weather, Garden, on the line")
            assertEquals(rows, rows.sortedBy { button(it).place().top })
            button(rows.last()).performClick()
            assertEquals(listOf("weather") to emptyList<String>(), garden.tapped to garden.added)
        }

    @Test
    fun `the open one has an x, and when it goes, the others close up`() =
        show {
            val before = garden.projects
            assertEquals(
                "28 before the line, as high as its name",
                Offset(340f, 84f),
                button("Close Greenhouse").center(),
            )
            button("Close Greenhouse").performClick()
            waitForIdle()
            assertEquals(listOf("greenhouse"), garden.closed)
            assertEquals("the next one stands at its place", 84f, signs().getValue("Watering, Garden").y)
            assertEquals("and has the x now", listOf("Close Watering"), crosses())

            garden.projects = before
            garden.open = "greenhouse"
            waitForIdle()
            assertEquals("somebody takes that back", 84f, signs().getValue("Greenhouse, Garden").y)
            assertEquals(132f, signs().getValue("Watering, Garden").y)
        }

    @Test
    fun `the last one stays, and without somebody who listens all of them do`() {
        show { assertEquals(1, crosses().size) }
        garden.changes = false
        show { assertEquals(emptyList<String>(), crosses()) }
        garden.changes = true
        garden.projects = garden.projects.take(1)
        show { assertEquals(emptyList<String>(), crosses()) }
    }

    @Test
    fun `a screen reader can close each of them, also without the names`() {
        garden.defaultOut = false
        show {
            assertEquals(emptyList<String>(), crosses())
            val actions = sign("Weather").fetchSemanticsNode().config[SemanticsActions.CustomActions]
            runOnIdle { actions.single { it.label == "Close" }.action() }
            waitForIdle()
            assertEquals(listOf("weather"), garden.closed)
            sign("Greenhouse").assertIsSelected()
        }
    }

    @Test
    fun `across the top, the line goes up together with the rows`() {
        garden.size = 411 to 860
        show {
            sign("Greenhouse").performClick()
            waitForIdle()
            val seen = listOf("Inbox", "Compost")
            val before = seen.map { row(it).place().top }
            mainClock.autoAdvance = false
            button("Close Greenhouse").performClick()
            val way =
                List(60) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    seen.map { row(it).place().top }
                }
            assertEquals("both are one row higher", before.map { it - 48 }, way.last())
            val steps = (listOf(before) + way).zipWithNext { last, now -> last.zip(now) { a, b -> abs(a - b) }.max() }
            assertTrue("nothing jumps: $steps", steps.max() < 12)
        }
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = { garden.App { Box(Modifier.fillMaxSize().testTag(Garden.PAGE)) } }) { then() }

    private fun ComposeUiTest.button(name: String): SemanticsNodeInteraction =
        onNode(hasContentDescription(name) and hasClickAction())

    /** In the list, and not on the line behind it. */
    private fun ComposeUiTest.row(says: String): SemanticsNodeInteraction =
        onAllNodes(hasContentDescription(says)).onLast()

    /** What each x is called. */
    private fun ComposeUiTest.crosses(): List<String> =
        onAllNodes(hasContentDescription("Close ", substring = true) and hasClickAction())
            .fetchSemanticsNodes()
            .map { it.said }

    private fun SemanticsNodeInteraction.place(): Rect = fetchSemanticsNode().place

    private fun SemanticsNodeInteraction.center(): Offset = place().center
}
