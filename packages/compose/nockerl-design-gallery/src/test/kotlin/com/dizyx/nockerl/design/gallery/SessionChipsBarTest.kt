package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlHarness
import com.dizyx.nockerl.design.components.NockerlRunsOn
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.NockerlSessionState.ASKS
import com.dizyx.nockerl.design.components.NockerlSessionState.FAILED
import com.dizyx.nockerl.design.components.NockerlSessionState.NEW
import com.dizyx.nockerl.design.components.NockerlSessionState.RESTS
import com.dizyx.nockerl.design.components.NockerlSessionState.WORKS
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The sessions of a project in one pill: what a finger does, what stays in view, and what a screen reader hears. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = PHONE_443)
class SessionChipsBarTest {
    private var open by mutableStateOf("main")
    private var sessions by mutableStateOf(GreenhouseSessions)
    private var tools by mutableStateOf(GreenhouseTools)
    private val heard = mutableListOf<String>()

    @Before
    fun host() = declareHostActivity()

    private fun show(
        fontScale: Float = 1f,
        direction: LayoutDirection = LayoutDirection.Ltr,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(
        fontScale = fontScale,
        content = {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.padding(12.dp)) {
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = open,
                        onOpen = {
                            heard += "opens $it"
                            open = it
                        },
                        title = "Greenhouse",
                        onTitle = { heard += "title" },
                        onAdd = { heard += "new" },
                        onHold = { heard += "holds $it" },
                        tools = tools,
                        onTool = { heard += it },
                    )
                }
            }
        },
    ) { then() }

    private fun ComposeUiTest.session(name: String): SemanticsNodeInteraction =
        onNode(hasContentDescription(name, substring = true) and hasClickAction() and !hasText("Greenhouse"))

    private fun ComposeUiTest.placeOf(name: String): Rect = session(name).fetchSemanticsNode().place

    /** Where the chips can be. Around that, 4 are free for the ring of the keyboard. */
    private fun ComposeUiTest.row(): Rect = onNode(hasScrollAction()).fetchSemanticsNode().place.deflate(4f)

    /** A finger pulls the row by so much, and lets go when it stands still. */
    private fun ComposeUiTest.pull(by: Float) {
        onNode(hasScrollAction()).performTouchInput { swipe(center, center + Offset(by, 0f), durationMillis = 900) }
        waitForIdle()
    }

    @Test
    fun `a tap opens a session, and a long press asks for what one can do with it`() =
        show {
            session("PM").performTouchInput { click() }
            session("Main").performTouchInput { longClick() }
            waitForIdle()
            assertEquals(listOf("opens pm", "holds main"), heard)
        }

    @Test
    fun `the name, the plus and the tools do what they say`() =
        show {
            onNode(hasText("Greenhouse")).performTouchInput { click() }
            onNode(hasContentDescription("New session")).performScrollTo().performTouchInput { click() }
            onNode(hasContentDescription("Tasks, 5")).performTouchInput { click() }
            onNode(hasContentDescription("Files")).performTouchInput { click() }
            assertEquals(listOf("title", "new", "tasks", "files"), heard)
        }

    @Test
    fun `a screen reader hears everything that one sees`() =
        show {
            val main = session("Main").fetchSemanticsNode().config
            assertEquals("Main, works, context 34 percent full", main[SemanticsProperties.ContentDescription].single())
            assertEquals(true to Role.Tab, main[SemanticsProperties.Selected] to main[SemanticsProperties.Role])
            assertEquals("What can be done with it", main.getOrNull(SemanticsActions.OnLongClick)?.label)
            val b1 = session("Builder 1").fetchSemanticsNode().config
            assertEquals(
                "Builder 1, works, 2 subagents, context 72 percent full",
                b1[SemanticsProperties.ContentDescription].single(),
            )
            assertEquals(false, b1[SemanticsProperties.Selected])
        }

    @Test
    fun `the open one never leaves, and a finger still hits it at the edge`() =
        show {
            val before = placeOf("Main")
            pull(by = -300f)
            val (row, now) = row() to placeOf("Main")
            assertEquals("it stands at the edge", row.left, now.left, 1f)
            assertEquals("nobody has made it smaller", before.width, now.width, 0.1f)
            assertTrue("the next one has gone behind it", placeOf("PM").left < now.left)
            onRoot().performTouchInput { click(now.center) }
            waitForIdle()
            assertEquals(listOf("opens main"), heard)
        }

    @Test
    fun `tasks and files stay while the sessions go by`() =
        show {
            val before = placeOf("Files")
            pull(by = -300f)
            assertEquals(before, placeOf("Files"))
        }

    @Test
    fun `whoever gets opened comes into view by himself`() =
        show {
            assertTrue("first he is out of view", placeOf("Night").left > row().right)
            runOnIdle { open = "night" }
            waitForIdle()
            assertTrue(placeOf("Night").run { left >= row().left && right <= row().right + 1 })
        }

    @Test
    fun `one that is open from the beginning is there at once`() {
        open = "night"
        show { assertTrue(placeOf("Night").run { left >= row().left && right <= row().right + 1 }) }
    }

    @Test
    fun `a hand says that somebody waits out of view, and a tap on it brings him to the middle`() {
        sessions = GreenhouseSessions.map { if (it.id == "night") it.copy(state = ASKS) else it.copy(state = WORKS) }
        show {
            val hand = onNode(hasContentDescription("Night waits for an answer"))
            assertEquals("at the end", row().right, hand.fetchSemanticsNode().place.right, 1f)
            hand.performTouchInput { click() }
            waitForIdle()
            assertTrue(placeOf("Night, waits").right <= row().right + 1)
            assertEquals(0, onAllNodes(hasContentDescription("Night waits for an answer")).fetchSemanticsNodes().size)
            assertEquals("nothing else has happened", emptyList<String>(), heard)
        }
    }

    @Test
    fun `there is no hand for the open one, and none when one sees who waits`() {
        sessions = GreenhouseSessions.map { it.copy(state = if (it.id == "pm") ASKS else WORKS) }
        show {
            val hand = hasContentDescription("PM waits for an answer")
            assertEquals("one sees him", 0, onAllNodes(hand).fetchSemanticsNodes().size)
            pull(by = -300f)
            assertEquals("now he is behind the open one", 1, onAllNodes(hand).fetchSemanticsNodes().size)
            runOnIdle { open = "pm" }
            waitForIdle()
            assertEquals("he is the open one", 0, onAllNodes(hand).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `from right to left it is mirrored, also which edge has the hand`() {
        sessions = GreenhouseSessions.map { if (it.id == "night") it.copy(state = ASKS) else it.copy(state = WORKS) }
        show(direction = LayoutDirection.Rtl) {
            assertTrue(placeOf("Main").left > placeOf("PM").left)
            assertTrue(placeOf("Files").right < row().left)
            val hand = onNode(hasContentDescription("Night waits for an answer"))
            assertEquals(row().left, hand.fetchSemanticsNode().place.left, 1f)
            pull(by = 300f)
            assertEquals("the open one stands at its edge", row().right, placeOf("Main").right, 1f)
        }
    }

    @Test
    fun `it is as high as it should be, and everything can be hit`() =
        show {
            val pill = onNode(hasScrollAction()).fetchSemanticsNode().place
            assertEquals(40f, placeOf("Main").height, 0.1f)
            assertEquals("with the room for the ring of the keyboard", 48f, pill.height, 0.1f)
            assertEquals(22f, onNode(hasText("Greenhouse")).fetchSemanticsNode().place.height, 0.1f)
            val title = onNode(hasText("Greenhouse")).fetchSemanticsNode().touchBoundsInRoot
            assertTrue("a finger has 48 for the name", title.height >= 48)
        }

    @Test
    fun `a pill without sessions and without a plus is as high as one with a session`() {
        var sessions by mutableStateOf(GreenhouseSessions.take(1))
        var hasAdd by mutableStateOf(true)
        var title by mutableStateOf<String?>("Greenhouse")
        showInChat(
            content = {
                Box(Modifier.padding(12.dp)) {
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = "main",
                        onOpen = {},
                        title = title,
                        onTitle = {},
                        onAdd = if (hasAdd) ({}) else null,
                        onHold = {},
                    )
                }
            },
        ) {
            val high = { onNode(hasScrollAction()).fetchSemanticsNode().place.height }
            val withOne = high()
            assertEquals("as high as a chip, and the room around it", 48f, withOne, 0.1f)
            runOnIdle { sessions = emptyList() }
            waitForIdle()
            assertEquals("with a plus, and nothing in it", withOne, high(), 0.1f)
            runOnIdle { hasAdd = false }
            waitForIdle()
            assertEquals("without a plus, and nothing in it", withOne, high(), 0.1f)
            runOnIdle { title = null }
            waitForIdle()
            assertEquals("without a name in its upper edge too", withOne, high(), 0.1f)
        }
    }

    @Test
    fun `with letters twice as large nothing is cut off`() =
        show(fontScale = 2f) {
            assertEquals(emptyList<String>(), cutOff())
            assertTrue(placeOf("Main").height > 40)
        }

    @Test
    fun `one session alone, and none at all`() {
        sessions = GreenhouseSessions.take(1)
        show {
            assertEquals(1, onAllNodes(hasContentDescription("Main", substring = true)).fetchSemanticsNodes().size)
            runOnIdle { sessions = emptyList() }
            waitForIdle()
            onNode(hasContentDescription("New session")).performTouchInput { click() }
            assertEquals(listOf("new"), heard)
        }
    }

    @Test
    fun `an open session that is gone breaks nothing`() =
        show {
            pull(by = -200f)
            runOnIdle { sessions = sessions.filter { it.id != "main" } }
            waitForIdle()
            session("Night").performScrollTo().performTouchInput { click() }
            assertEquals(listOf("opens night"), heard)
        }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `with more room, tasks and files have their words, and the pill is only as wide as it has to be`() {
        sessions = GreenhouseSessions.take(3)
        show {
            assertEquals(1, onAllNodes(hasText("Tasks"), useUnmergedTree = true).fetchSemanticsNodes().size)
            assertTrue(placeOf("Files").right < 600)
            runOnIdle { sessions = GreenhouseSessions + NockerlSession("more", "One more") }
            waitForIdle()
            assertEquals("and never wider than 680", 12 + 680 - 9.5f, placeOf("Files").right, 1f)
        }
    }

    @Test
    fun `three sessions, the plus and two tools have room on a phone of 443`() {
        sessions =
            listOf(
                NockerlSession("main", "PM", WORKS),
                NockerlSession("primary", "Primary", WORKS, subagents = 2),
                NockerlSession("b4", "Builder 4"),
            )
        show { assertTrue(placeOf("New session").right <= row().right) }
    }

    @Test
    fun `what a session runs on stands in the lower edge, and says when its budget runs low`() {
        fun left(part: Float?) =
            GreenhouseSessions.map {
                it.copy(
                    runsOn = NockerlRunsOn("Large 2.1", "Personal 2", left = part, until = "7 AM"),
                )
            }
        sessions = left(0.16f)
        show {
            val tag = hasText("Large 2.1", substring = true) and hasClickAction()
            val low = listOf(0.15f to "15% left", 0.001f to "1% left", 0f to "empty until 7 AM")
            for ((part, words) in listOf(0.16f to null) + low) {
                runOnIdle { sessions = left(part) }
                waitForIdle()
                val said = onNode(tag).fetchSemanticsNode()
                val all = listOfNotNull("Large 2.1", "Personal 2", words).joinToString(" · ")
                assertEquals(all, said.config[SemanticsProperties.Text].single().text)
                assertEquals("in the middle", 221.5f, said.place.center.x, 1f)
            }
            onNode(tag).performTouchInput { click() }
            assertEquals("the same as a long press on the open one", listOf("holds main"), heard)
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `with more room it is always there, and right below the name`() {
        sessions = GreenhouseSessions.map { it.copy(runsOn = NockerlRunsOn("Model of ${it.name}")) }
        show {
            fun middle(words: String) =
                onNode(hasText(words))
                    .fetchSemanticsNode()
                    .place.center.x
            assertEquals(middle("Greenhouse"), middle("Model of Main"), 1f)
            runOnIdle { open = "pm" }
            waitForIdle()
            assertEquals("of the open one", middle("Greenhouse"), middle("Model of PM"), 1f)
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `with one short session, the pill widens for its widest edge label and centers the chips`() {
        sessions = listOf(NockerlSession("main", "PM", runsOn = NockerlRunsOn("Large 2.1", "Personal 2", left = 0.1f)))
        tools = emptyList()
        show {
            assertEquals(emptyList<String>(), cutOff())
            val runsLabel = onNode(hasText("Large 2.1 · Personal 2 · 10% left")).fetchSemanticsNode().place
            val nameLabel = onNode(hasText("Greenhouse")).fetchSemanticsNode().place
            val pmChip = placeOf("PM")
            val plus = placeOf("New session")
            val chipsCenter = (pmChip.left + plus.right) / 2f
            val pillWidth = (runsLabel.width + 70f)
            assertEquals("both labels share the middle", nameLabel.center.x, runsLabel.center.x, 1f)
            assertEquals("chips and plus stand in the middle", runsLabel.center.x, chipsCenter, 1.5f)
            assertEquals("35 on the left of the widest label", 12f + 35f, runsLabel.left, 1.5f)
            assertTrue("pill widened past chips width", pillWidth > (plus.right - pmChip.left) + 40f)
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `opening another session widens and narrows the pill smoothly, caps at room, and snaps with reduced motion`() {
        val two =
            listOf(
                NockerlSession("short", "PM", runsOn = NockerlRunsOn("Fast 1")),
                NockerlSession("long", "Local", runsOn = NockerlRunsOn("Mountain-Weather-Station-4.1", "Personal 1")),
            )
        // Motion ON: smooth intermediate widths, chips stay centered on every frame.
        var active by mutableStateOf("short")
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    Box(Modifier.width(600.dp), contentAlignment = Alignment.TopCenter) {
                        NockerlSessionChipsBar(
                            sessions = two,
                            open = active,
                            onOpen = { active = it },
                            onAdd = {},
                            onHold = {},
                            modifier = Modifier.testTag("bar"),
                        )
                    }
                }
            }
            waitForIdle()
            val startW = onNodeWithTag("bar").fetchSemanticsNode().place.width
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { active = "long" }
            val widths = mutableListOf<Float>()
            val offs = mutableListOf<Float>()
            repeat(30) {
                mainClock.advanceTimeByFrame()
                val bar = onNodeWithTag("bar").fetchSemanticsNode().place
                val pm = onNode(hasContentDescription("PM", substring = true)).fetchSemanticsNode().place
                val plus = onNode(hasContentDescription("New session")).fetchSemanticsNode().place
                widths += bar.width
                offs += kotlin.math.abs((pm.left + plus.right) / 2f - bar.center.x)
            }
            val endLabelW = onNodeWithText("Mountain-Weather-Station-4.1 · Personal 1").fetchSemanticsNode().place.width
            val endW = widths.last()
            assertEquals("widened to label + 70", endLabelW + 70f, endW, 1.5f)
            assertTrue(
                "animated through intermediate widths: $widths",
                widths.count { it > startW + 2f && it < endW - 2f } >= 3,
            )
            assertTrue("chips stayed centered on every frame: $offs", offs.all { it <= 2f })

            // Switch back to short: narrows smoothly back to startW with chips centered on every frame.
            Snapshot.withMutableSnapshot { active = "short" }
            val backWidths = mutableListOf<Float>()
            val backOffs = mutableListOf<Float>()
            repeat(30) {
                mainClock.advanceTimeByFrame()
                val bar = onNodeWithTag("bar").fetchSemanticsNode().place
                val pm = onNode(hasContentDescription("PM", substring = true)).fetchSemanticsNode().place
                val plus = onNode(hasContentDescription("New session")).fetchSemanticsNode().place
                backWidths += bar.width
                backOffs += kotlin.math.abs((pm.left + plus.right) / 2f - bar.center.x)
            }
            assertEquals("narrowed back to start width", startW, backWidths.last(), 1.5f)
            assertTrue(
                "narrowed through intermediate widths: $backWidths",
                backWidths.count { it > startW + 2f && it < endW - 2f } >= 3,
            )
            assertTrue("chips stayed centered while narrowing: $backOffs", backOffs.all { it <= 2f })
        }

        // Reduced motion: snaps on the very next frame.
        active = "short"
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme {
                    Box(Modifier.width(600.dp), contentAlignment = Alignment.TopCenter) {
                        NockerlSessionChipsBar(
                            sessions = two,
                            open = active,
                            onOpen = { active = it },
                            onAdd = {},
                            onHold = {},
                            modifier = Modifier.testTag("bar"),
                        )
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { active = "long" }
            mainClock.advanceTimeByFrame()
            val labelW = onNodeWithText("Mountain-Weather-Station-4.1 · Personal 1").fetchSemanticsNode().place.width
            assertEquals("snapped at once", labelW + 70f, onNodeWithTag("bar").fetchSemanticsNode().place.width, 1.5f)
        }

        // Tight room: pill never exceeds room, and label within room stays uncut (as in A).
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    Box(Modifier.width(210.dp)) {
                        NockerlSessionChipsBar(
                            sessions =
                                listOf(
                                    NockerlSession(
                                        "long",
                                        "Local",
                                        runsOn = NockerlRunsOn("Large 2.1", "Personal 2", left = 0.1f),
                                    ),
                                ),
                            open = "long",
                            onOpen = {},
                            onAdd = {},
                            modifier = Modifier.testTag("bar"),
                        )
                    }
                }
            }
            waitForIdle()
            val barW = onNodeWithTag("bar").fetchSemanticsNode().place.width
            assertEquals("capped at available room", 210f, barW, 1f)
            assertEquals("label inside room is not cut", emptyList<String>(), cutOff())
        }
    }

    @Test
    fun `a long open session narrows at both edges, moves no sibling, keeps signs whole, and frees taps`() {
        sessions =
            listOf(
                NockerlSession("s1", "North Hut"),
                NockerlSession("s2", "East Shed"),
                NockerlSession("lake", "The long way around the lake", WORKS, context = 0.65f, subagents = 2),
                NockerlSession("s4", "West Mill"),
                NockerlSession("s5", "South Pond"),
            )
        open = "lake"
        show {
            val view = row()
            val most = maxOf(72f, view.width * 0.4f)
            val fullW = placeOf("The long way").width
            val subFullW = onNodeWithText("2", useUnmergedTree = true).fetchSemanticsNode().place.width
            assertTrue("long open chip starts wider than most ($fullW > $most)", fullW > most + 20f)
            assertTrue("subagents starts with real width ($subFullW)", subFullW > 4f)
            val gap12 = placeOf("East Shed").left - placeOf("North Hut").left
            val gap14 = placeOf("West Mill").left - placeOf("North Hut").left
            val gap15 = placeOf("South Pond").left - placeOf("North Hut").left

            fun assertSiblingsUnmoved(why: String) {
                assertEquals("$why: s2", gap12, placeOf("East Shed").left - placeOf("North Hut").left, 1.5f)
                assertEquals("$why: s4", gap14, placeOf("West Mill").left - placeOf("North Hut").left, 1.5f)
                assertEquals("$why: s5", gap15, placeOf("South Pond").left - placeOf("North Hut").left, 1.5f)
            }

            // Half pushed at start edge: width is between most and fullW.
            val beforeStart = placeOf("The long way").left
            pull(by = -(beforeStart - view.left + 40f))
            val halfStart = placeOf("The long way")
            assertEquals("half at start edge", view.left, halfStart.left, 1.5f)
            assertTrue(
                "narrower than full and wider than most ($halfStart)",
                halfStart.width < fullW - 5f && halfStart.width > most + 5f,
            )
            assertSiblingsUnmoved("half start")

            // Fully held at start edge: narrowed to most, subagents stay inside chip, freed space taps sibling behind it.
            pull(by = -350f)
            val atStart = placeOf("The long way")
            assertEquals("pinned at start edge", view.left, atStart.left, 1.5f)
            assertEquals("narrowed to most at start", most, atStart.width, 1.5f)
            assertSiblingsUnmoved("full start")
            val subStart = onNodeWithText("2", useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("subagents keeps its full width at start", subFullW, subStart.width, 0.5f)
            assertTrue(
                "subagents stays whole inside chip ($subStart in $atStart)",
                subStart.left >= atStart.left && subStart.right <= atStart.right + 1f,
            )

            heard.clear()
            onRoot().performTouchInput { click(atStart.center) }
            waitForIdle()
            assertEquals(listOf("opens lake"), heard)

            // Find a sibling whose box sits inside the freed room [atStart.right, atStart.left + fullW] and tap there.
            val freedStartFrom = atStart.right + 2f
            val freedStartTo = atStart.left + fullW - 2f
            val behindStart =
                listOf("West Mill", "South Pond").firstNotNullOf { name ->
                    val r = placeOf(name)
                    val l = maxOf(r.left, freedStartFrom)
                    val ri = minOf(r.right, freedStartTo)
                    if (ri - l >= 4f) (l + ri) / 2f else null
                }
            heard.clear()
            onRoot().performTouchInput { click(Offset(behindStart, atStart.center.y)) }
            waitForIdle()
            assertTrue(
                "tap in freed room at start hits sibling behind it: $heard",
                heard.size == 1 && heard.single() != "opens lake",
            )

            // Restore open = lake and scroll back to beginning so lake is held at the end edge.
            runOnIdle { open = "lake" }
            waitForIdle()
            pull(by = 500f)
            val atEnd = placeOf("The long way")
            assertEquals("pinned at end edge", view.right, atEnd.right, 1.5f)
            assertEquals("narrowed to most at end", most, atEnd.width, 1.5f)
            assertSiblingsUnmoved("full end")
            val subEnd = onNodeWithText("2", useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("subagents keeps its full width at end", subFullW, subEnd.width, 0.5f)
            assertTrue(
                "subagents stays whole at end ($subEnd in $atEnd)",
                subEnd.left >= atEnd.left && subEnd.right <= atEnd.right + 1f,
            )

            val freedEndFrom = atEnd.right - fullW + 2f
            val freedEndTo = atEnd.left - 2f
            val behindEnd =
                listOf("North Hut", "East Shed").firstNotNullOf { name ->
                    val r = placeOf(name)
                    val l = maxOf(r.left, freedEndFrom)
                    val ri = minOf(r.right, freedEndTo)
                    if (ri - l >= 4f) (l + ri) / 2f else null
                }
            heard.clear()
            onRoot().performTouchInput { click(Offset(behindEnd, atEnd.center.y)) }
            waitForIdle()
            assertTrue(
                "tap in freed room at end hits sibling behind it: $heard",
                heard.size == 1 && heard.single() != "opens lake",
            )
        }
    }

    @Test
    fun `waiting hand uses the narrowed width of the held open session`() {
        sessions =
            listOf(
                NockerlSession("s1", "North Hut", ASKS),
                NockerlSession("s2", "East Shed"),
                NockerlSession("lake", "The long way around the lake", WORKS, subagents = 2),
                NockerlSession("s4", "West Mill"),
                NockerlSession("s5", "South Pond"),
            )
        open = "lake"
        show {
            pull(by = -400f)
            val openRect = placeOf("The long way")
            val handRect = onNodeWithContentDescription("North Hut waits for an answer").fetchSemanticsNode().place
            assertEquals("hand sits beside narrowed chip", openRect.right, handRect.left, 2f)
        }
    }

    @Test
    fun `from right to left a long open session narrows from the mirrored edge and frees room for taps`() {
        sessions =
            listOf(
                NockerlSession("s1", "North Hut"),
                NockerlSession("s2", "East Shed"),
                NockerlSession("lake", "The long way around the lake", WORKS, subagents = 2),
                NockerlSession("s4", "West Mill"),
                NockerlSession("s5", "South Pond"),
            )
        open = "lake"
        show(direction = LayoutDirection.Rtl) {
            val view = row()
            val most = maxOf(72f, view.width * 0.4f)
            val fullW = placeOf("The long way").width
            pull(by = 400f)
            val atStart = placeOf("The long way")
            assertEquals("pinned at right edge in RTL", view.right, atStart.right, 1.5f)
            assertEquals("narrowed to most in RTL", most, atStart.width, 1.5f)
            val freedFrom = atStart.right - fullW + 2f
            val freedTo = atStart.left - 2f
            val freedX =
                listOf("West Mill", "South Pond").firstNotNullOf { name ->
                    val r = placeOf(name)
                    val l = maxOf(r.left, freedFrom)
                    val ri = minOf(r.right, freedTo)
                    if (ri - l >= 4f) (l + ri) / 2f else null
                }
            heard.clear()
            onRoot().performTouchInput { click(Offset(freedX, atStart.center.y)) }
            waitForIdle()
            assertTrue(
                "tap in freed room hits sibling behind it in RTL: $heard",
                heard.size == 1 && heard.single() != "opens lake",
            )
        }
    }

    @Test
    fun `a long open session narrows cleanly with larger letters too`() {
        sessions =
            listOf(
                NockerlSession("s1", "North Hut"),
                NockerlSession("s2", "East Shed"),
                NockerlSession("lake", "The long way around the lake", WORKS, context = 0.65f, subagents = 2),
                NockerlSession("s4", "West Mill"),
                NockerlSession("s5", "South Pond"),
            )
        open = "lake"
        show(fontScale = 1.3f) {
            val view = row()
            val most = maxOf(72f, view.width * 0.4f)
            val subFullW = onNodeWithText("2", useUnmergedTree = true).fetchSemanticsNode().place.width
            assertTrue("subagents starts with real width at 1.3x ($subFullW)", subFullW > 4f)
            pull(by = -400f)
            val atStart = placeOf("The long way")
            assertEquals(view.left, atStart.left, 1.5f)
            assertEquals(most, atStart.width, 1.5f)
            val sub = onNodeWithText("2", useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("subagents keeps its full width at 1.3x", subFullW, sub.width, 0.5f)
            assertTrue(
                "subagents fits inside narrowed chip at 1.3x ($sub in $atStart)",
                sub.left >= atStart.left && sub.right <= atStart.right + 1f,
            )
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `with a harness, the name stays put through all five states, height stays 40, and TalkBack says the harness`() {
        val flake = NockerlHarness("Large", FlakeLogo)
        var currentState by mutableStateOf(WORKS)
        sessions =
            listOf(
                NockerlSession("plain", "Plain", RESTS, context = 0.2f),
                NockerlSession("b1", "Builder 1", currentState, context = 0.72f, subagents = 2, harness = flake),
            )
        open = "b1"
        tools = emptyList()
        show {
            val plainChip = placeOf("Plain")
            val plainName = onNodeWithText("Plain", useUnmergedTree = true).fetchSemanticsNode().place
            val plainOffset = plainName.left - plainChip.left

            var firstOffset: Float? = null
            for (state in NockerlSessionState.entries) {
                runOnIdle {
                    currentState = state
                    sessions =
                        listOf(
                            NockerlSession("plain", "Plain", RESTS, context = 0.2f),
                            NockerlSession("b1", "Builder 1", state, context = 0.72f, subagents = 2, harness = flake),
                        )
                }
                waitForIdle()
                val chipRect = placeOf("Builder 1")
                val nameRect = onNodeWithText("Builder 1", useUnmergedTree = true).fetchSemanticsNode().place
                val offset = nameRect.left - chipRect.left
                assertEquals("chip height stays 40 in $state", 40f, chipRect.height, 0.1f)
                // Harness sign box is 20dp vs plain 13dp (+7dp before the name).
                assertEquals("20dp sign box adds 7dp before name in $state", plainOffset + 7f, offset, 0.5f)
                if (firstOffset == null) {
                    firstOffset = offset
                } else {
                    assertEquals("name never moves in $state", firstOffset, offset, 0.1f)
                }
                val expectedState =
                    when (state) {
                        WORKS -> "works"
                        NEW -> "something new"
                        ASKS -> "waits for an answer"
                        FAILED -> "failed"
                        RESTS -> null
                    }
                val expectedDesc =
                    listOfNotNull("Builder 1", "Large", expectedState, "2 subagents", "context 72 percent full")
                        .joinToString()
                val desc =
                    session("Builder 1")
                        .fetchSemanticsNode()
                        .config[SemanticsProperties.ContentDescription]
                        .single()
                assertEquals(expectedDesc, desc)
            }
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `when the row overflows by only a few dp, the fade stays narrow and leaves the plus clear`() {
        val two = GreenhouseSessions.take(2)
        var room by mutableStateOf(600.dp)
        showInChat(
            content = {
                Box(Modifier.width(room).padding(12.dp)) {
                    NockerlSessionChipsBar(
                        sessions = two,
                        open = "main",
                        onOpen = {},
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                    )
                }
            },
        ) {
            val fullWidth = onNodeWithTag("bar").fetchSemanticsNode().place.width
            val plusFull = onNodeWithContentDescription("New session").fetchSemanticsNode().place
            val clearShot = screenshot()
            // Sample the cyan disc of the plus button near its right half, away from the centered + icon.
            val sampleOffsetX = 26
            val sampleOffsetY = 8
            val clearX = plusFull.left.toInt() + sampleOffsetX
            val clearY = plusFull.top.toInt() + sampleOffsetY
            val clearPixel = clearShot.getPixel(clearX, clearY)

            // Narrow the container by 8dp so only ~8dp overflows past the right edge of the scroll viewport.
            runOnIdle { room = (fullWidth + 24f - 8f).dp }
            waitForIdle()
            val scrollRect = onNode(hasScrollAction()).fetchSemanticsNode().place
            val plusTight = onNodeWithContentDescription("New session").fetchSemanticsNode().place
            val overflow = plusTight.right + 4f - scrollRect.right
            assertTrue("overflow is only a few dp ($overflow)", overflow in 5f..12f)
            val tightShot = screenshot()
            val sampleX = plusTight.left.toInt() + sampleOffsetX
            val sampleY = plusTight.top.toInt() + sampleOffsetY
            val tightPixel = tightShot.getPixel(sampleX, sampleY)

            // This pixel sits ~10dp inside the right edge: inside the old 30dp fade, outside an ~8dp fade.
            val clearBlue = clearPixel and 0xFF
            val tightBlue = tightPixel and 0xFF
            assertTrue(
                "plus cyan stayed clear (blue $tightBlue vs $clearBlue, distFromEdge=${scrollRect.right - sampleX}, overflow=$overflow)",
                kotlin.math.abs(clearBlue - tightBlue) <= 6,
            )
        }
    }
}

private const val PHONE_443 = "w443dp-h970dp-mdpi"
