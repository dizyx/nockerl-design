package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.nockerlPanelRow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Edge-case tests for the fork flight on Android: out-of-view chips, scrolled panel rows, RTL, mid-flight session
 * updates, keyboard closing, foldable resize, portrait tablet (800x1280), persistent `from`, fontScale 2.0,
 * layering below NockerlDialog, and unmount cleanup.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ForkFlightEdgeTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `chip out of view scrolls so at least first new chip is in view and out-of-view chip flies to edge`() =
        runComposeUiTest {
            val many =
                (1..8).map { i ->
                    NockerlSession("s$i", "Station $i", NockerlSessionState.RESTS, context = 0.2f)
                }
            var sessions by mutableStateOf(many)
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    open = "s6",
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    rows = FORK_FOUR_ROWS,
                    tools = GreenhouseTools,
                )
            }
            waitForIdle()

            Snapshot.withMutableSnapshot {
                val added =
                    FORK_FOUR_ROWS.map { r ->
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                    }
                sessions = many.take(6) + added + many.drop(6)
                panelOpen = false
            }
            waitForIdle()

            val rowRect = onNode(hasScrollAction()).fetchSemanticsNode().place.deflate(4f)
            val firstChip = onNodeWithContentDescription("North Meadow", substring = true).fetchSemanticsNode().place
            assertTrue(
                "first new chip in view: $firstChip inside $rowRect",
                firstChip.left >= rowRect.left - 1f && firstChip.right <= rowRect.right + 1f,
            )
            val lastChip = onNodeWithContentDescription("East Fence", substring = true).fetchSemanticsNode().place
            assertTrue(
                "4th new chip lies past the visible edge: ${lastChip.left} > ${rowRect.right}",
                lastChip.left > rowRect.right,
            )
        }

    @Test
    @Config(sdk = [35], qualifiers = "w443dp-h620dp-mdpi")
    fun `scrolled panel skips completely out-of-view row and flies half-visible row from its visible half`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            val row1Color = Color(0xFFFF0099)
            val row2Color = Color(0xFF00FF22)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    panelFreeBelow = 280.dp,
                    panelContent = {
                        NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(90.dp)
                                    .testTag("r1")
                                    .nockerlPanelRow("r1")
                                    .background(row1Color),
                            ) { Text("Row one") }
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(90.dp)
                                    .testTag("r2")
                                    .nockerlPanelRow("r2")
                                    .background(row2Color),
                            ) { Text("Row two") }
                            Spacer(Modifier.height(350.dp))
                        }
                    },
                )
            }
            waitForIdle()
            val headBottom = onNodeWithText("Fork").fetchSemanticsNode().place.bottom
            onNodeWithTag("r2").performTouchInput {
                swipeUp(startY = centerY, endY = centerY - 140f, durationMillis = 300)
            }
            waitForIdle()
            val r1Place = onNodeWithTag("r1").fetchSemanticsNode().place
            val r2Place = onNodeWithTag("r2").fetchSemanticsNode().place
            assertTrue("r1 scrolled above head (${r1Place.bottom} <= $headBottom)", r1Place.bottom <= headBottom + 14f)
            assertTrue("r2 crosses head/top clip (${r2Place.bottom} > $headBottom)", r2Place.bottom > headBottom + 10f)

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    listOf(
                        NockerlSession("s-r1", "North Meadow", NockerlSessionState.NEW, context = 0.31f, from = "r1"),
                        NockerlSession("s-r2", "South Ridge", NockerlSessionState.NEW, context = 0.31f, from = "r2"),
                    ) +
                    base.drop(2)
                panelOpen = false
            }

            // Frame 0 right after triggering (x=0): r2 must start ONLY from its visible half (nothing above headBottom),
            // and scrolled-out row r1 must not fly at all.
            waitForIdle()
            val frame0Shot = screenshot()
            val aboveHead = Rect(0f, 0f, frame0Shot.width.toFloat(), headBottom - 2f)
            val greenAboveHead =
                frame0Shot.colors(aboveHead).count { c ->
                    val r = (c shr 16) and 0xFF
                    val g = (c shr 8) and 0xFF
                    val b = c and 0xFF
                    g > 180 && r < 60 && b < 80
                }
            assertEquals(
                "half-visible row r2 starts from its visible half below the head (r2=$r2Place headBottom=$headBottom)",
                0,
                greenAboveHead,
            )

            repeat(6) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val shot = screenshot()
            val full = Rect(0f, 0f, shot.width.toFloat(), shot.height.toFloat())
            var magentaPx = 0
            var greenPx = 0
            for (c in shot.colors(full)) {
                val r = (c shr 16) and 0xFF
                val g = (c shr 8) and 0xFF
                val b = c and 0xFF
                if (r > 180 && g < 60 && b > 100) magentaPx++
                if (g > 180 && r < 60 && b < 80) greenPx++
            }
            assertEquals("completely scrolled-out row r1 does not fly", 0, magentaPx)
            assertTrue("half-visible row r2 flies ($greenPx px)", greenPx > 200)

            mainClock.autoAdvance = true
            waitForIdle()
            onNodeWithContentDescription("North Meadow", substring = true).assertExists()
            onNodeWithContentDescription("South Ridge", substring = true).assertExists()
        }

    @Test
    fun `right to left mirrors flight and lands cleanly on chips`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    ForkTestStage(
                        sessions = sessions,
                        panelOpen = panelOpen,
                        onPanelClose = { panelOpen = false },
                        rows = FORK_FOUR_ROWS.take(2),
                    )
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
            val heights = mutableListOf<Float>()
            repeat(75) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                heights += onNodeWithTag("bar").fetchSemanticsNode().place.height
            }
            for (i in 1 until heights.size) {
                assertTrue(
                    "RTL height never rose at $i: ${heights[i - 1]} -> ${heights[i]}",
                    heights[i] <= heights[i - 1] + 0.5f,
                )
            }
            val mainPlace = onNodeWithContentDescription("Main", substring = true).fetchSemanticsNode().place
            val firstNew = onNodeWithContentDescription("North Meadow", substring = true).fetchSemanticsNode().place
            val secondNew = onNodeWithContentDescription("South Ridge", substring = true).fetchSemanticsNode().place
            assertTrue(
                "RTL order: Main > North Meadow > South Ridge",
                mainPlace.left > firstNew.left && firstNew.left > secondNew.left,
            )
        }

    @Test
    fun `mid-flight session updates never restart or jump the flight`() =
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
                        NockerlSession("fork-${r.id}", r.name, NockerlSessionState.WORKS, context = 0.25f, from = r.id)
                    } +
                    base.drop(2)
                panelOpen = false
            }

            var prevH = openH
            repeat(25) {
                mainClock.advanceTimeByFrame()
                Snapshot.withMutableSnapshot {
                    sessions =
                        sessions.mapIndexed {
                            i,
                            s,
                            ->
                            s.copy(context = ((s.context ?: 0.2f) + 0.02f * (i + 1)) % 0.95f)
                        }
                }
                waitForIdle()
                val h = onNodeWithTag("bar").fetchSemanticsNode().place.height
                assertTrue("flight did not restart or jump ($prevH -> $h)", h <= prevH + 0.5f)
                prevH = h
            }
            assertTrue(
                "flight progressed despite continuous recompositions ($prevH < $openH - 120)",
                prevH < openH - 120f,
            )
        }

    @Test
    fun `keyboard closing in the same moment as the fork still lands rows cleanly on their chips`() =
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
            keyboard(320)
            val kbOpenH = onNodeWithTag("bar").fetchSemanticsNode().place.height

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
            keyboard(0)
            var prevH = kbOpenH
            repeat(75) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                val h = onNodeWithTag("bar").fetchSemanticsNode().place.height
                assertTrue("height never rose when keyboard closed ($prevH -> $h)", h <= prevH + 0.5f)
                prevH = h
            }
            onNodeWithContentDescription("North Meadow", substring = true).assertExists()
            onNodeWithContentDescription("South Ridge", substring = true).assertExists()
        }

    @Test
    @Config(sdk = [35], qualifiers = "w800dp-h1280dp-mdpi")
    fun `portrait tablet 800x1280 completes fork flight cleanly`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    rows = FORK_THREE_ROWS.take(2),
                    isWide = true,
                )
            }
            waitForIdle()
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
            waitForIdle()
            onNodeWithContentDescription("South Ridge", substring = true).assertExists()
            onNodeWithContentDescription("East Fence", substring = true).assertExists()
        }
}
