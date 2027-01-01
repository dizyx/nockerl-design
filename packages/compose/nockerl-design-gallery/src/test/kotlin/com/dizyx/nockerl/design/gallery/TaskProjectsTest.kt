package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescriptionExactly
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** What somebody hears about the tasks of all projects, and what he can do there. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h970dp-mdpi")
class TaskProjectsTest {
    @Before
    fun host() = declareHostActivity()

    private val three = arrayOf("greenhouse >a -b", "pond >c? -d +e", "kitchen -f xg")

    /** Nine tasks, all of them to do. */
    private val nine = "greenhouse " + (1..9).joinToString(" ") { "-g$it" }

    private fun ComposeUiTest.has(what: SemanticsMatcher): Boolean =
        onAllNodes(what).fetchSemanticsNodes().any { it.layoutInfo.isPlaced }

    private fun ComposeUiTest.press(what: SemanticsMatcher) {
        tap(what)
        waitForIdle()
    }

    @Test
    fun `a screen reader hears how many are open and wait, and the tasks are a list with the name of the project`() {
        turnScreenReaderOn()
        ProjectsApp(*three).shown {
            val heard =
                listOf(
                    "Greenhouse, 2 open",
                    "Pond, 2 open, 1 waits for you",
                    "The c, in progress, waits for you, #c",
                    "The d, to do, #d",
                    "Kitchen, 1 open",
                )
            assertEquals(heard, readingOrder())
            assertEquals("Greenhouse Pond* Kitchen", projectOrder())
            for ((name, many) in listOf("What there is to do" to 3, "Pond" to 2)) {
                val list = onNode(hasContentDescriptionExactly(name)).fetchSemanticsNode().config
                assertEquals(name, many, list[SemanticsProperties.CollectionInfo].rowCount)
            }
        }
    }

    @Test
    fun `what is done has no row and does not count, and a project without an open task is not there`() {
        val app = ProjectsApp(*three, "attic +h xi")
        app.shown {
            assertEquals("Greenhouse Pond* Kitchen", projectOrder())
            app.has("greenhouse >a -b", "pond +c -d +e", "kitchen -f")
            waitForIdle()
            assertEquals("Pond, 1 open, Expanded", projectsSaid()[1])
            assertEquals("d", taskOrder())
            app.has("greenhouse >a -b", "pond +c +d +e", "kitchen -f")
            waitForIdle()
            assertEquals("Greenhouse Kitchen", projectOrder())
            app.projects = listOf(project("kitchen -f").copy(more = NockerlTaskCounts(todo = 1200, done = 9)))
            waitForIdle()
            assertEquals(listOf("Kitchen, 1201 open, Collapsed"), projectsSaid())
            app.has("kitchen +f")
            waitForIdle()
            assertEquals("without any project nothing is there", emptyList<String>(), readingOrder())
        }
    }

    @Test
    fun `the first one in which something waits is open at the beginning, and firstOpen counts more than that`() {
        ProjectsApp(*three).shown {
            assertEquals("Greenhouse Pond* Kitchen", projectOrder())
            tapProject("Greenhouse")
            assertEquals("one at a time", "Greenhouse* Pond Kitchen", projectOrder())
            tapProject("Greenhouse")
            assertEquals("Greenhouse Pond Kitchen", projectOrder())
        }
        val first = ProjectsApp(*three).apply { firstOpen = "kitchen" }
        first.shown { assertEquals("Greenhouse Pond Kitchen*", projectOrder()) }
        val nobody = ProjectsApp(*three).apply { firstOpen = "attic" }
        nobody.shown { assertEquals("Greenhouse Pond* Kitchen", projectOrder()) }
        ProjectsApp("greenhouse >a", "kitchen -f").shown { assertEquals("Greenhouse Kitchen", projectOrder()) }
    }

    @Test
    fun `the beginning is when the first projects are there, and after that nothing opens by itself`() {
        val app = ProjectsApp()
        app.shown {
            assertEquals(emptyList<String>(), projectsSaid())
            mainClock.autoAdvance = false
            app.has("greenhouse >a", "kitchen >f?")
            val card = hasContentDescriptionExactly("What there is to do")

            fun high() = onAllNodes(card).fetchSemanticsNodes().singleOrNull()?.run { size.height }
            val steps = picturesOf(many = 8) { high() }
            assertEquals("they are simply there: $steps", listOf(133 + 133 + 58 + 12), steps.filterNotNull().distinct())
            assertEquals("Greenhouse Kitchen*", projectOrder())
            mainClock.autoAdvance = true
            tapProject("Kitchen")
            app.has("greenhouse >a", "pond >c?", "kitchen >f?")
            waitForIdle()
            assertEquals("Greenhouse Pond Kitchen", projectOrder())
        }
    }

    @Test
    fun `the app hears which one is open, also the one that has opened by itself`() {
        val app = ProjectsApp()
        app.shown {
            assertEquals(emptyList<String?>(), app.heard)
            app.has("greenhouse >a", "pond >c?")
            waitForIdle()
            assertEquals(listOf("pond"), app.heard)
            for (name in listOf("Greenhouse", "Greenhouse", "Pond")) tapProject(name)
            assertEquals(listOf("greenhouse", null, "pond"), app.heard.drop(1))
            // Its last task is done, so it is not there any more.
            app.has("greenhouse >a", "pond +c")
            waitForIdle()
            assertEquals(listOf<String?>(null), app.heard.drop(4))
        }
    }

    @Test
    fun `seven tasks stand below a project, and more of them lead to all of them`() {
        val app = ProjectsApp(nine, "pond >c?").apply { canAll = true }
        app.projects = app.projects.map { it.copy(more = NockerlTaskCounts(backlog = 4, done = 9)) }
        app.shown {
            assertEquals(
                "only one, and four that the list does not have",
                "4 more: Pond",
                onNode(moreOf("Pond")).said(),
            )
            tapProject("Greenhouse")
            assertEquals("g1 g2 g3 g4 g5 g6 g7", taskOrder())
            val more = onNode(moreOf("Greenhouse"))
            assertEquals("6 more: Greenhouse", more.said())
            assertTrue(
                "it opens nothing here",
                SemanticsProperties.StateDescription !in more.fetchSemanticsNode().config,
            )
            press(moreOf("Greenhouse"))
            assertEquals(listOf("all greenhouse"), app.asked)
            assertEquals(7, tasksSaid().size)
        }
    }

    @Test
    fun `when nobody shows all of them, the rest opens right there`() {
        val app = ProjectsApp(nine, "pond -c")
        app.shown {
            tapProject("Greenhouse")
            assertEquals("2 more: Greenhouse", onNode(moreOf("Greenhouse")).said())
            press(moreOf("Greenhouse"))
            assertEquals("g1 g2 g3 g4 g5 g6 g7 g8 g9", taskOrder())
            assertEquals("Show less: Greenhouse", onNode(moreOf("Greenhouse")).said())
            assertTrue(has(hasContentDescriptionExactly("More of Greenhouse")))
            press(moreOf("Greenhouse"))
            assertEquals("g1 g2 g3 g4 g5 g6 g7", taskOrder())
            // With two of them done, there is nothing more.
            app.has(nine.replace("-g1 -g2", "+g1 +g2"), "pond -c")
            waitForIdle()
            assertEquals("g3 g4 g5 g6 g7 g8 g9", taskOrder())
            assertTrue(!has(moreOf("Greenhouse")))
        }
    }

    @Test
    fun `a task of a project holds others, too, and nothing that is open below one gets lost`() {
        val app = ProjectsApp("pond >pump(-hose -power? +well) +net(-knots)", "kitchen -oven(-shelf)")
        app.firstUnfolded = listOf("oven")
        app.shown {
            val heads = listOf("Pond, 4 open, 1 waits for you, Expanded", "Kitchen, 2 open, Collapsed")
            assertEquals("each one counts, and one below another one waits", heads, projectsSaid())
            assertEquals("pump knots", taskOrder())
            tap(arrowOf("pump"))
            assertEquals("what is done has no row here either", "pump hose power knots", taskOrder())
            assertEquals("The pump, in progress, 1 of 3 done, #pump", onNode(taskRow("pump")).said())
            tap(taskRow("power"))
            tapProject("Kitchen")
            assertEquals("oven shelf", taskOrder())
            tap(arrowOf("oven"))
            assertEquals(listOf(listOf("oven", "pump"), listOf("pump")), app.unfolded)
            assertEquals(listOf("open power in pond"), app.asked)
        }
    }

    @Test
    fun `a tap and a long press say which task it is, and of which project`() {
        val app = ProjectsApp(*three)
        app.shown {
            press(taskRow("d"))
            onNode(taskRow("c")).performTouchInput { longClick() }
            waitForIdle()
            assertEquals(listOf("open d in pond", "hold c in pond"), app.asked)
        }
    }

    @Test
    fun `with a keyboard, somebody reaches every project and every task`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        val app = ProjectsApp(*three)
        app.shown {
            onNode(projectHead("Greenhouse")).performSemanticsAction(SemanticsActions.RequestFocus)
            onRoot().performKeyInput { pressKey(Key.Tab) }
            onRoot().performKeyInput { pressKey(Key.Tab) }
            onRoot().performKeyInput { pressKey(Key.Enter) }
            onRoot().performKeyInput { pressKey(Key.Tab) }
            onRoot().performKeyInput { pressKey(Key.Menu) }
            assertEquals(listOf("open c in pond", "hold d in pond"), app.asked)
            onRoot().performKeyInput { pressKey(Key.Tab) }
            onRoot().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals("Greenhouse Pond Kitchen*", projectOrder())
        }
    }

    @Test
    fun `from 600 on, all of a project stands in one row, and larger letters need a wider card`() {
        fun high(
            card: Int,
            letters: Float = 1f,
        ): Int {
            var high = 0
            ProjectsApp("pond -c").shown(wide = card + 40, fontScale = letters) {
                high = onNode(projectHead("Pond")).fetchSemanticsNode().size.height
            }
            return high
        }
        assertEquals(listOf(132, 64), listOf(high(599), high(600)))
        assertTrue("the line of the name is higher", high(700, letters = 1.5f) in 142..144)
        assertEquals(64, high(743, letters = 1.5f))
    }

    @Test
    fun `on every screen and with every size of letters all of it can be read`() {
        for ((wide, letters) in listOf(443 to 1f, 443 to 1.3f, 443 to 2f, 852 to 1.3f, 800 to 2f, 1280 to 1f)) {
            // A name has two lines at most.
            val garden =
                GardenTasks.all.map { one -> one.copy(tasks = one.tasks.map { it.copy(name = it.name.take(24)) }) }
            val app = ProjectsApp().apply { projects = garden }
            app.shown(wide, high = 960, fontScale = letters) {
                tapProject("Greenhouse")
                assertEquals("$wide, letters $letters", emptyList<String>(), cutOff())
                val heads = onAllNodes(projectHead()).fetchSemanticsNodes()
                assertTrue("$wide", heads.all { it.size.height >= 64 && it.size.width == wide - 40 })
            }
        }
    }

    @Test
    fun `under a finger the whole head lights up, a little wider than what stands in it`() {
        for ((wide, begins) in listOf(443 to 4, 852 to 8)) {
            ProjectsApp("greenhouse >a", "pond -c").shown(wide) {
                val head = onNode(projectHead("Pond")).fetchSemanticsNode().place

                // Where its color is another one, along a line above its name.
                fun row() = screenshot().colors(Rect(head.left, head.top + 30, head.right, head.top + 31)).toList()
                val before = row()
                mainClock.autoAdvance = false
                onNode(projectHead("Pond")).performTouchInput { down(Offset(width / 2f, height - 4f)) }
                picturesOf(many = 20) { topOfProject("Pond") }
                val lit = row().zip(before).map { (now, then) -> now != then }
                assertEquals("$wide", begins.toFloat(), lit.indexOf(true).toFloat(), 3f)
                assertEquals("$wide", (wide - 40 - begins).toFloat(), lit.lastIndexOf(true) + 1f, 3f)
            }
        }
    }
}
