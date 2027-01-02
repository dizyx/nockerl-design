package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlDialog
import com.dizyx.nockerl.design.components.NockerlHarness
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.nockerlPanelRow
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * Behavioral tests for the fork flight on Android: non-fork close parity, zero recompositions per frame,
 * TalkBack accessibility, reduced motion, and mid-flight reopen / session removal cancellation.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ForkFlightBehaviorTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `without from, with unknown from, and plain close use normal fast close without flight`() {
        for (mode in listOf("omitFrom", "unknownFrom", "closeOnly")) {
            runComposeUiTest {
                var sessions by mutableStateOf(forkBaseSessions())
                var panelOpen by mutableStateOf(true)
                setContent {
                    ForkTestStage(
                        sessions = sessions,
                        panelOpen = panelOpen,
                        onPanelClose = { panelOpen = false },
                    )
                }
                waitForIdle()
                val openH = onNodeWithTag("bar").fetchSemanticsNode().place.height

                mainClock.autoAdvance = false
                Snapshot.withMutableSnapshot {
                    if (mode != "closeOnly") {
                        val base = forkBaseSessions()
                        val added =
                            FORK_THREE_ROWS.take(2).mapIndexed { i, r ->
                                NockerlSession(
                                    id = "fork-${r.id}",
                                    name = r.name,
                                    state = NockerlSessionState.NEW,
                                    context = 0.31f,
                                    from = if (mode == "unknownFrom") "missing-$i" else null,
                                )
                            }
                        sessions = base.take(2) + added + base.drop(2)
                    }
                    panelOpen = false
                }
                var frames = 0
                var prevH = openH
                var stable = 0
                for (step in 1..70) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    frames = step
                    val h = onNodeWithTag("bar").fetchSemanticsNode().place.height
                    if (h < openH - 100f && abs(h - prevH) < 0.5f) {
                        stable++
                        if (stable >= 3) break
                    } else {
                        stable = 0
                    }
                    prevH = h
                }
                assertTrue("$mode settled fast with PANEL_CLOSE in ${frames - 3} frames", frames - 3 < 42)
            }
        }
    }

    @Test
    fun `nothing is composed again for each picture of the flight`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            var compositions = 0
            setContent {
                SideEffect { compositions++ }
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                )
            }
            waitForIdle()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    FORK_THREE_ROWS.take(2).map { r ->
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                    } +
                    base.drop(2)
                panelOpen = false
            }
            // One frame commits the state update that starts the flight; every subsequent flight frame composes 0 times.
            mainClock.advanceTimeByFrame()
            waitForIdle()
            val afterTrigger = compositions

            repeat(40) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            assertEquals("zero recompositions per frame while flying", afterTrigger, compositions)
        }

    @Test
    fun `talkback hears nothing twice and chips are reachable from the first frame`() {
        turnScreenReaderOn()
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                )
            }
            waitForIdle()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    FORK_THREE_ROWS.take(2).map { r ->
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                    } +
                    base.drop(2)
                panelOpen = false
            }

            for (step in listOf(1, 15)) {
                repeat(step) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                }
                assertEquals(
                    "South Ridge heard once at step $step",
                    1,
                    onAllNodes(hasContentDescription("South Ridge", substring = true)).fetchSemanticsNodes().size,
                )
                assertEquals(
                    "East Fence heard once at step $step",
                    1,
                    onAllNodes(hasContentDescription("East Fence", substring = true)).fetchSemanticsNodes().size,
                )
                onNodeWithText("Check the rain gauge along the south ridge").assertDoesNotExist()
            }
            val desc =
                onNodeWithContentDescription("South Ridge", substring = true)
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.ContentDescription)
                    ?.single()
            assertTrue("chip has full accessible description: $desc", desc?.startsWith("South Ridge") == true)
        }
    }

    @Test
    fun `reduced motion leaves no flight and shows chips in place on the next frame`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    panelContent = {
                        NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                            Box(Modifier.fillMaxWidth().height(120.dp).nockerlPanelRow("r1")) { Text("Idea") }
                        }
                    },
                )
            }
            waitForIdle()
            val openH = onNodeWithTag("bar").fetchSemanticsNode().place.height

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    NockerlSession("s-r1", "North Meadow", NockerlSessionState.NEW, context = 0.31f, from = "r1") +
                    base.drop(2)
                panelOpen = false
            }
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            waitForIdle()
            val closedH = onNodeWithTag("bar").fetchSemanticsNode().place.height
            assertTrue("snapped closed immediately ($closedH < $openH - 120)", closedH < openH - 120f)
            onNodeWithContentDescription("North Meadow", substring = true).assertExists()
        }

    @Test
    fun `reopening the panel or removing a flying session mid-flight ends the flight at once`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    rows = FORK_FOUR_ROWS.take(2),
                )
            }
            waitForIdle()
            val openH = onNodeWithTag("bar").fetchSemanticsNode().place.height

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    FORK_FOUR_ROWS.take(2).map { r ->
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                    } +
                    base.drop(2)
                panelOpen = false
            }
            repeat(12) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            Snapshot.withMutableSnapshot { panelOpen = true }
            mainClock.autoAdvance = true
            waitForIdle()
            assertEquals(
                "reopened cleanly to full open height",
                openH,
                onNodeWithTag("bar").fetchSemanticsNode().place.height,
                2f,
            )
            onNode(hasContentDescription("North Meadow, ", substring = true) and hasClickAction()).assertExists()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                sessions =
                    sessions +
                    listOf(
                        NockerlSession("fork2-r1", "Pine Trail", NockerlSessionState.NEW, context = 0.31f, from = "r1"),
                        NockerlSession("fork2-r2", "Wind Vane", NockerlSessionState.NEW, context = 0.31f, from = "r2"),
                    )
                panelOpen = false
            }
            repeat(10) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            Snapshot.withMutableSnapshot { sessions = sessions.filter { it.id != "fork2-r1" } }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            val afterRemoveH = onNodeWithTag("bar").fetchSemanticsNode().place.height
            assertTrue(
                "removing flying session ends flight at once ($afterRemoveH < $openH - 120)",
                afterRemoveH < openH - 120f,
            )
            onNodeWithContentDescription("Wind Vane", substring = true).assertExists()
        }

    @Test
    @Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
    fun `foldable resize, persistent from, unmount cleanup, fontScale 2_0, and layering below NockerlDialog`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            var widthDp by mutableStateOf(443.dp)
            var mounted by mutableStateOf(true)
            var dialogOpen by mutableStateOf(false)
            var fontScale by mutableStateOf(1f)

            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, fontScale)) {
                        Box(Modifier.fillMaxSize()) {
                            if (mounted) {
                                Column(Modifier.width(widthDp).padding(12.dp)) {
                                    NockerlSessionChipsBar(
                                        sessions = sessions,
                                        open = "meadow",
                                        onOpen = {},
                                        title = "Greenhouse",
                                        onAdd = {},
                                        modifier = Modifier.testTag("bar"),
                                        panelAbout = if (panelOpen) "meadow" else null,
                                        onPanelClose = { panelOpen = false },
                                        panel =
                                            if (panelOpen) {
                                                {
                                                    NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                                                        for (r in FORK_FOUR_ROWS.take(2)) {
                                                            ForkFieldRow(r, Modifier.fillMaxWidth())
                                                        }
                                                    }
                                                }
                                            } else {
                                                null
                                            },
                                    )
                                }
                            }
                            if (dialogOpen) {
                                NockerlDialog(
                                    onDismissRequest = { dialogOpen = false },
                                    title = "Above all",
                                    body = "Dialog covers flying rows",
                                    confirmLabel = "OK",
                                    onConfirm = { dialogOpen = false },
                                )
                            }
                        }
                    }
                }
            }
            waitForIdle()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    FORK_FOUR_ROWS.take(2).map { r ->
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                    } +
                    base.drop(2)
                panelOpen = false
            }
            repeat(10) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            Snapshot.withMutableSnapshot { widthDp = 852.dp }
            mainClock.autoAdvance = true
            waitForIdle()
            onNodeWithContentDescription("North Meadow", substring = true).assertExists()

            panelOpen = true
            waitForIdle()
            val openH = onNodeWithTag("bar").fetchSemanticsNode().place.height
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { panelOpen = false }
            var closeFrames = 0
            var prevH = openH
            var stable = 0
            for (step in 1..70) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                closeFrames = step
                val h = onNodeWithTag("bar").fetchSemanticsNode().place.height
                if (h < openH - 100f && abs(h - prevH) < 0.5f) {
                    stable++
                    if (stable >= 3) break
                } else {
                    stable = 0
                }
                prevH = h
            }
            assertTrue("persistent from did not re-fly (settled in ${closeFrames - 3} frames)", closeFrames - 3 < 42)

            mainClock.autoAdvance = true
            fontScale = 2f
            panelOpen = true
            dialogOpen = true
            waitForIdle()
            onNodeWithText("Above all").assertExists()

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                sessions = sessions + NockerlSession("fork-3", "Pine Trail", NockerlSessionState.NEW, from = "r1")
                panelOpen = false
            }
            repeat(5) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            Snapshot.withMutableSnapshot {
                dialogOpen = false
                mounted = false
            }
            repeat(10) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            assertEquals(0, onAllNodes(hasScrollAction()).fetchSemanticsNodes().size)
        }

    @Test
    fun `fork flight carries a harness session cleanly and lands on its 40dp chip`() =
        runComposeUiTest {
            val leaf = NockerlHarness("Leaf", LeafLogo)
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    rows = FORK_THREE_ROWS.take(1),
                )
            }
            waitForIdle()
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                val r = FORK_THREE_ROWS.first()
                sessions =
                    base.take(2) +
                    NockerlSession(
                        id = "fork-${r.id}",
                        name = r.name,
                        state = NockerlSessionState.WORKS,
                        context = 0.31f,
                        from = r.id,
                        harness = leaf,
                    ) +
                    base.drop(2)
                panelOpen = false
            }
            repeat(60) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            mainClock.autoAdvance = true
            waitForIdle()
            val chip =
                onNodeWithContentDescription(
                    "South Ridge, Leaf, works, context 31 percent full",
                ).fetchSemanticsNode()
            assertEquals(40f, chip.place.height, 0.5f)
        }
}
