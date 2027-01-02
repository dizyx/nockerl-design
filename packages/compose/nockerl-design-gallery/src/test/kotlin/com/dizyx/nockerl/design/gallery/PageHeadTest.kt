package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.SemanticsProperties.Heading
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsMatcher.Companion.expectValue
import androidx.compose.ui.test.SemanticsMatcher.Companion.keyIsDefined
import androidx.compose.ui.test.assertHasNoClickAction
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPageWord
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The head of a page: where its words stand, where a tap leads, and what a screen reader hears. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class PageHeadTest {
    private var pages by mutableStateOf(PumpWords)
    private var open by mutableStateOf("pumps")
    private var back by mutableStateOf<String?>(null)
    private var title by mutableStateOf<String?>(null)
    private val heard = mutableListOf<String>()

    @Before
    fun host() = declareHostActivity()

    @Composable
    private fun Head() =
        NockerlPageHead(
            pages = pages,
            open = open,
            modifier = Modifier.testTag("head"),
            onOpen = {
                heard += it
                open = it
            },
            back = back,
            onBack = { heard += "back" },
            title = title,
            actions = { NockerlIconButton(FileIcon, "New", onClick = { heard += "new" }) },
        )

    /** In a window that is so wide. Then it is in no line. */
    private fun alone(
        wide: Int = 443,
        fontScale: Float = 1f,
        direction: LayoutDirection = LayoutDirection.Ltr,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(
        fontScale = fontScale,
        content = {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.size(wide.dp, 400.dp)) { Head() }
            }
        },
    ) { then() }

    private fun ComposeUiTest.word(name: String): SemanticsNode =
        onNode(hasText(name), useUnmergedTree = true).fetchSemanticsNode()

    /** Where the letters stand: how far from the side, and how far below the top of the head. */
    private fun ComposeUiTest.lettersOf(name: String): Offset {
        val (head, word) = onNodeWithTag("head").fetchSemanticsNode().place to word(name)
        return Offset(word.place.left - head.left, word.place.top + word.lines.firstBaseline - head.top)
    }

    private fun ComposeUiTest.high(): Float = onNodeWithTag("head").fetchSemanticsNode().place.height

    @Test
    fun `beside the line it is larger than below it, and all words stand on one line`() {
        val garden = Garden(1280, 800)
        showInChat(content = { garden.App { Column(Modifier.fillMaxSize()) { Head() } } }) {
            for ((wide, start, baseline, high) in listOf(listOf(1280, 36, 65, 92), listOf(443, 20, 72, 84))) {
                garden.size = wide to 800
                waitForIdle()
                open = "heating"
                waitForIdle()
                assertEquals("$wide: the first letter", start.toFloat(), lettersOf("Heating").x, 0.5f)
                assertEquals("$wide", high.toFloat(), high())
                for (one in listOf("heating", "pumps", "doors")) {
                    open = one
                    waitForIdle()
                    val ys = PumpWords.map { lettersOf(it.label).y }
                    assertTrue("$wide, $one: $ys and not $baseline", ys.all { it in baseline - 1f..baseline + 1f })
                }
                val button = onNode(hasContentDescription("New")).fetchSemanticsNode().place.center
                val middle = if (wide == 443) Offset(443f - 34, 38f + 22) else Offset(1204f - 54, 30f + 22)
                val top = onNodeWithTag("head").fetchSemanticsNode().place.topLeft
                assertEquals("$wide: the middle of the button", middle, button - top)
            }
        }
    }

    @Test
    @Config(qualifiers = "w599dp-h900dp-mdpi")
    fun `without a line, a small window has the small one`() = alone { assertEquals(84f, high()) }

    @Test
    fun `without a line, a large window has the large one`() = alone(900) { assertEquals(92f, high()) }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `a tap leads to another page, and nothing between two words is lost`() =
        alone {
            val top = onNodeWithTag("head").fetchSemanticsNode().place.top
            for ((from, to) in PumpWords.zipWithNext()) {
                open = "none"
                waitForIdle()
                val gap = word(from.label).place.right to word(to.label).place.left
                val middle = (gap.first + gap.second) / 2
                // A finger has 48 there: a little more than the line of the words is high.
                for (y in listOf(37f, 60f, 83f)) {
                    for (x in listOf(middle - 1, middle + 1)) {
                        tap(Offset(x, top + y))
                        open = "none"
                        waitForIdle()
                    }
                }
                assertEquals(List(3) { listOf(from.id, to.id) }.flatten(), heard)
                heard.clear()
            }
        }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `a screen reader hears tabs, and the number at each word`() {
        pages = PumpWords.map { if (it.id == "light") it.copy(count = 8) else it }
        alone {
            onNode(hasContentDescription("Pumps, 3") and hasText("Pumps")).assertIsSelected()
            assertTrue("only the open one shows it", onAllNodes(hasText("8")).fetchSemanticsNodes().isEmpty())
            onNode(hasContentDescription("Light, 8")).performClick().assertIsSelected()
            assertEquals(listOf("light"), heard)
            assertEquals(
                "four tabs",
                4,
                onAllNodes(expectValue(SemanticsProperties.Role, Role.Tab)).fetchSemanticsNodes().size,
            )
        }
    }

    @Test
    fun `a single page is a title, and nobody can tap it`() {
        pages = listOf(NockerlPageWord("tasks", "Tasks", count = 24))
        open = "another"
        alone {
            onNode(
                keyIsDefined(Heading) and hasText("Tasks") and hasContentDescription("Tasks, 24"),
            ).assertHasNoClickAction()
            onNode(hasContentDescription("New")).performClick()
            assertEquals(listOf("new"), heard)
        }
    }

    @Test
    fun `the way back stands in place of all words, and Back of the system does the same`() {
        lateinit var system: OnBackPressedDispatcher
        back = "Pumps"
        showInChat(content = {
            system = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
            Head()
        }) {
            onNodeWithText("Heating").assertDoesNotExist()
            onNode(hasContentDescription("Back to Pumps")).performClick()
            assertEquals(listOf("back"), heard)
            runOnIdle { system.onBackPressed() }
            assertEquals(listOf("back", "back"), heard)

            back = null
            waitForIdle()
            onNode(hasText("Pumps")).assertIsSelected()
            assertTrue("nobody waits for it any more", !system.hasEnabledCallbacks())
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `what has no room scrolls, and the open one is always in view`() {
        pages = MoreWords
        for (direction in LayoutDirection.entries) {
            open = "power"
            alone(direction = direction) {
                val row = onNode(hasScrollAction()).fetchSemanticsNode().place

                fun inView(name: String) {
                    val word = word(name).place
                    val room = if (name == "Heating" || name == "Power") 0f else 16f
                    assertTrue(
                        "$direction, $name: $word in $row",
                        word.left >= row.left + room && word.right <= row.right - room,
                    )
                }
                inView("Power")
                for (page in MoreWords.reversed() + MoreWords) {
                    open = page.id
                    waitForIdle()
                    inView(page.label)
                }
            }
        }
    }

    @Test
    @Config(qualifiers = "w443dp-h970dp-mdpi")
    fun `with letters twice as large nothing is cut off`() {
        alone(fontScale = 2f) { assertEquals(emptyList<String>(), cutOff()) }
        back = "A machine with a very long name that has no room there"
        alone { assertTrue(onNode(hasContentDescription("New")).fetchSemanticsNode().place.right <= 443f) }
        back = "Settings"
        title = "Projects"
        alone(fontScale = 2f) { assertEquals(emptyList<String>(), cutOff()) }
    }

    @Test
    fun `every name in every look has all the height it needs, at normal and larger letters`() {
        fun ComposeUiTest.heightOverflows(): List<String> =
            onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
                .fetchSemanticsNodes()
                .filter { it.layoutInfo.isPlaced && it.lines.didOverflowHeight }
                .map { it.lines.layoutInput.text.text }

        for (density in listOf(1f, 1.5f)) {
            for (scale in listOf(1f, 1.3f, 2f)) {
                for (wide in listOf(1280, 443)) {
                    val garden = Garden(wide, 600)
                    pages = PumpWords
                    open = "pumps"
                    back = null
                    title = null
                    showInChat(density = density, fontScale = scale, content = {
                        garden.App { Column(Modifier.fillMaxSize()) { Head() } }
                    }) {
                        val at = "wide=$wide scale=$scale d=$density"
                        assertEquals("tabs $at", emptyList<String>(), heightOverflows())
                        // Single title.
                        pages = listOf(NockerlPageWord("tasks", "Tasks", count = 24))
                        open = "tasks"
                        waitForIdle()
                        assertEquals("single $at", emptyList<String>(), heightOverflows())
                        // Way back alone.
                        back = "Settings"
                        waitForIdle()
                        assertEquals("back $at", emptyList<String>(), heightOverflows())
                        // Way back with subpage title.
                        title = "Projects"
                        waitForIdle()
                        assertEquals("subpage $at", emptyList<String>(), heightOverflows())
                    }
                }
            }
        }
    }

    @Test
    fun `with back and title, the title stands below the way back, clamps at two lines, and nothing jumps sideways`() {
        val garden = Garden(1280, 800)
        showInChat(content = { garden.App { Column(Modifier.fillMaxSize()) { Head() } } }) {
            for ((wide, start, high, lineHigh, rowHigh) in listOf(
                listOf(443, 20, 136, 40, 84),
                listOf(1280, 36, 132, 44, 76),
            )) {
                garden.size = wide to 800
                back = null
                title = "Projects"
                waitForIdle()
                // Without back, title draws nothing and keeps exact height.
                onNodeWithText("Projects").assertDoesNotExist()
                assertEquals("$wide without back", if (wide == 443) 84f else 92f, high())
                val firstX = lettersOf("Heating").x
                val buttonBefore = onNode(hasContentDescription("New")).fetchSemanticsNode().place.center

                // Back alone: exact same height as today.
                back = "Settings"
                title = null
                waitForIdle()
                assertEquals("$wide back only", if (wide == 443) 84f else 92f, high())
                val backLeftOnly = onNode(hasContentDescription("Back to Settings")).fetchSemanticsNode().place.left

                // Back + title: heading on line 2, actions and back stay in place.
                title = "Projects"
                waitForIdle()
                val head = onNodeWithTag("head").fetchSemanticsNode().place
                val heading = onNode(keyIsDefined(Heading) and hasText("Projects")).fetchSemanticsNode().place
                assertEquals("$wide total height", high.toFloat(), high(), 1.5f)
                assertEquals("$wide title start", start.toFloat(), heading.left - head.left, 0.5f)
                assertEquals("$wide title top", rowHigh.toFloat(), heading.top - head.top, 0.5f)
                assertEquals("$wide title line height", lineHigh.toFloat(), heading.height, 1f)
                assertEquals(
                    "$wide back does not jump",
                    backLeftOnly,
                    onNode(hasContentDescription("Back to Settings")).fetchSemanticsNode().place.left,
                    0.5f,
                )
                assertEquals("$wide title aligns with first word", firstX, heading.left - head.left, 0.5f)
                assertEquals(
                    "$wide button stays on row 1",
                    buttonBefore,
                    onNode(hasContentDescription("New")).fetchSemanticsNode().place.center,
                )

                // Long title clamps to two lines.
                title =
                    "Watering schedules and greenhouse moisture sensors for the alpine meadow station in late winter"
                waitForIdle()
                val longNode = onNode(keyIsDefined(Heading)).fetchSemanticsNode()
                assertTrue("$wide at most two lines", longNode.lines.lineCount <= 2)
                if (wide == 443) assertTrue("$wide overflows with ellipsis", longNode.lines.hasVisualOverflow)
            }
        }
    }
}
