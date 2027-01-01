package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.nockerlPanelRow
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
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
 * Core visual and pixel tests for the fork flight on Android: start/end geometry at 443 and 1280 for 1/2/3 rows,
 * no-double / stacking order, fade curves (58% / 35% / 20%), solid ground over stripes, and chip pixel parity.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ForkFlightTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `first picture lies on each row and last picture lies on each chip within 1dp for 1, 2, and 3 rows at 443`() {
        for (count in listOf(1, 2, 3)) {
            verifyStartAndEnd(rows = FORK_THREE_ROWS.take(count), isWide = false)
        }
    }

    @Test
    @Config(sdk = [35], qualifiers = "w1280dp-h800dp-mdpi")
    fun `first picture lies on each row and last picture lies on each chip within 1dp for 1, 2, and 3 rows at 1280`() {
        for (count in listOf(1, 2, 3)) {
            verifyStartAndEnd(rows = FORK_THREE_ROWS.take(count), isWide = true)
        }
    }

    private fun verifyStartAndEnd(
        rows: List<ForkRowDef>,
        isWide: Boolean,
    ) = runComposeUiTest {
        var sessions by mutableStateOf(forkBaseSessions())
        var panelOpen by mutableStateOf(true)
        setContent {
            ForkTestStage(
                sessions = sessions,
                panelOpen = panelOpen,
                onPanelClose = { panelOpen = false },
                rows = rows,
                isWide = isWide,
            )
        }
        waitForIdle()
        val rowPlaces = rows.associate { it.id to onNodeWithTag("row-${it.id}").fetchSemanticsNode().place }
        if (isWide && rows.size >= 2) {
            val r1 = rowPlaces.getValue("one")
            val r2 = rowPlaces.getValue("two")
            assertTrue("at 1280 two rows stand beside each other", abs(r1.top - r2.top) < 1f && r2.left > r1.right)
        }
        val beforeShot = screenshot()

        mainClock.autoAdvance = false
        Snapshot.withMutableSnapshot {
            val base = forkBaseSessions()
            val added =
                rows.map { r ->
                    NockerlSession("fork-${r.id}", r.name, NockerlSessionState.NEW, context = 0.31f, from = r.id)
                }
            sessions = base.take(2) + added + base.drop(2)
            panelOpen = false
        }
        waitForIdle()
        val frame0Shot = screenshot()
        for ((id, place) in rowPlaces) {
            val diff = countDiffPixels(beforeShot, frame0Shot, place, tolerance = 8)
            assertEquals("frame 0 matches row $id at isWide=$isWide (count=${rows.size})", 0, diff)
        }

        val tailShots = mutableListOf<Bitmap>()
        var movingFrames = 0
        var prevPlace = onNodeWithTag("bar").fetchSemanticsNode().place
        for (step in 1..80) {
            mainClock.advanceTimeByFrame()
            waitForIdle()
            val place = onNodeWithTag("bar").fetchSemanticsNode().place
            if (abs(place.height - prevPlace.height) > 0.1f || abs(place.width - prevPlace.width) > 0.1f) {
                movingFrames++
            }
            if (step >= 60) tailShots += screenshot()
            prevPlace = place
        }
        assertTrue("flight animated smoothly ($movingFrames moving frames)", movingFrames >= 20)
        val settledShot = tailShots.last()
        val lastFlyingShot = tailShots[tailShots.size - 2]
        for (r in rows) {
            val chipPlace = onNodeWithContentDescription(r.name, substring = true).fetchSemanticsNode().place
            if (chipPlace.right <= settledShot.width - 12f) {
                val diff = countDiffPixels(lastFlyingShot, settledShot, chipPlace, tolerance = 8)
                assertEquals("end frame matches chip ${r.name} at isWide=$isWide", 0, diff)
            }
        }
    }

    @Test
    fun `in no picture is a session seen twice or missing, and the later row stacks above the earlier row`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            val magenta = Color(0xFFFF00FF)
            val lime = Color(0xFF00FF44)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    panelContent = {
                        NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(72.dp)
                                    .testTag("row-one")
                                    .nockerlPanelRow("one")
                                    .background(magenta, NockerlControlShape),
                            )
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(72.dp)
                                    .testTag("row-two")
                                    .nockerlPanelRow("two")
                                    .background(lime, NockerlControlShape),
                            )
                        }
                    },
                )
            }
            waitForIdle()
            // Force a draw pass before triggering so GraphicsLayers record the open panel and rows.
            screenshot()
            val row1Start = onNodeWithTag("row-one").fetchSemanticsNode().place
            val row2Start = onNodeWithTag("row-two").fetchSemanticsNode().place

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    listOf(
                        NockerlSession("s-one", "South Ridge", NockerlSessionState.NEW, context = 0.31f, from = "one"),
                        NockerlSession("s-two", "East Fence", NockerlSessionState.NEW, context = 0.31f, from = "two"),
                    ) +
                    base.drop(2)
                panelOpen = false
            }

            // Advance 5 frames (~x=0.13): row 2 has moved upward, so its old bottom strip has zero ghost pixels.
            repeat(5) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val earlyShot = screenshot()
            val oldBottomStrip =
                Rect(row2Start.left + 8f, row2Start.bottom - 6f, row2Start.right - 8f, row2Start.bottom - 1f)
            val ghostLime = earlyShot.colors(oldBottomStrip).count { isColorClose(it, lime.toArgb(), 60) }
            assertEquals("no ghost copy of row 2 left behind in closing panel", 0, ghostLime)

            // Advance 4 more frames (total 9, ~x=0.37): row content is still at ~55% opacity and rows overlap;
            // verify later row (lime) paints on top of earlier row (magenta).
            repeat(4) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val midShot = screenshot()
            val searchArea = Rect(row1Start.left, 40f, row1Start.right, row2Start.bottom)
            var limePixels = 0
            var magentaPixels = 0
            for (c in midShot.colors(searchArea)) {
                val r = (c shr 16) and 0xFF
                val g = (c shr 8) and 0xFF
                val b = c and 0xFF
                if (g > r + 25 && g > b + 20) limePixels++
                if (r > g + 25 && b > g + 25) magentaPixels++
            }
            assertTrue(
                "both rows visible mid-flight ($limePixels, $magentaPixels)",
                limePixels > 200 && magentaPixels > 200,
            )
            assertTrue("later row ($limePixels) stacks above earlier row ($magentaPixels)", limePixels > magentaPixels)
        }

    @Test
    fun `words fade out by 58 percent, chip comes from 35 percent on, panel rest gone after 20 percent`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            val panelMarker = Color(0xFF2266FF)
            val rowMarker = Color(0xFF00FF66)
            setContent {
                ForkTestStage(
                    sessions = sessions,
                    panelOpen = panelOpen,
                    onPanelClose = { panelOpen = false },
                    panelContent = {
                        NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                            // Placed at the top of the body so it remains inside the shrinking panel clip past x=0.20.
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(24.dp)
                                    .testTag("rest-marker")
                                    .background(panelMarker),
                            )
                            Box(
                                Modifier
                                    .fillMaxWidth()
                                    .height(72.dp)
                                    .testTag("row-one")
                                    .nockerlPanelRow("one")
                                    .padding(12.dp),
                            ) {
                                Box(Modifier.width(40.dp).height(20.dp).background(rowMarker))
                            }
                            Box(Modifier.fillMaxWidth().height(120.dp))
                        }
                    },
                )
            }
            waitForIdle()
            // Force a draw pass before triggering so GraphicsLayers record the open panel and row marker.
            screenshot()
            val restBox = onNodeWithTag("rest-marker").fetchSemanticsNode().place

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    NockerlSession("s-one", "South Ridge", NockerlSessionState.NEW, context = 0.9f, from = "one") +
                    base.drop(2)
                panelOpen = false
            }

            // 3 frames (~x=0.04): panel rest marker (blue) still visible (1 - 5x ~ 0.80) and chip red not shown yet (< 35%).
            repeat(3) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val f3 = screenshot()
            val restEarly = f3.colors(restBox).count { (it and 0xFF) > 120 && ((it shr 16) and 0xFF) < 80 }
            assertTrue("panel rest marker visible early ($restEarly)", restEarly > 100)
            val chipRedEarly =
                f3.colors(Rect(12f, 20f, 430f, 200f)).count {
                    val r = (it shr 16) and 0xFF
                    val g = (it shr 8) and 0xFF
                    val b = it and 0xFF
                    r > g + 60 && r > b + 60
                }
            assertEquals("chip content hidden before 35%", 0, chipRedEarly)

            // +6 frames (total 9, ~x=0.31 > 0.20): panel rest is completely gone (1 - 5x = 0), row marker still visible (< 58%).
            repeat(6) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val f9 = screenshot()
            val restGone = f9.colors(restBox).count { (it and 0xFF) > 120 && ((it shr 16) and 0xFF) < 80 }
            assertEquals("panel rest gone after 20%", 0, restGone)
            val rowStillThere =
                f9.colors(Rect(12f, 20f, 430f, 350f)).count {
                    val r = (it shr 16) and 0xFF
                    val g = (it shr 8) and 0xFF
                    val b = it and 0xFF
                    g > r + 25 && g > b + 15
                }
            assertTrue("row content still visible before 58% ($rowStillThere)", rowStillThere > 100)

            // +9 frames (total 18, ~x=0.73 > 0.58): row marker is completely gone, and chip red context line (0.9f) is visible.
            repeat(9) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val f18 = screenshot()
            val rowGone =
                f18.colors(Rect(12f, 20f, 430f, 350f)).count {
                    val r = (it shr 16) and 0xFF
                    val g = (it shr 8) and 0xFF
                    val b = it and 0xFF
                    g > r + 25 && g > b + 15
                }
            assertEquals("row words gone by 58%", 0, rowGone)
            val chipRedSeen =
                f18.colors(Rect(12f, 20f, 430f, 200f)).count {
                    val r = (it shr 16) and 0xFF
                    val g = (it shr 8) and 0xFF
                    val b = it and 0xFF
                    r > g + 60 && r > b + 60
                }
            assertTrue("chip content visible after 35% ($chipRedSeen)", chipRedSeen > 40)
        }

    @Test
    fun `nothing of the chat shines through the flying row over red and cyan stripes`() =
        runComposeUiTest {
            var sessions by mutableStateOf(forkBaseSessions())
            var panelOpen by mutableStateOf(true)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.fillMaxSize()) {
                        Canvas(Modifier.fillMaxSize()) {
                            var x = 0f
                            var idx = 0
                            while (x < size.width) {
                                drawRect(
                                    color = if (idx % 2 == 0) Color(0xFFFF3B30) else Color(0xFF00E5FF),
                                    topLeft = Offset(x, 0f),
                                    size = Size(20f, size.height),
                                )
                                x += 20f
                                idx++
                            }
                        }
                        Box(Modifier.fillMaxWidth().padding(12.dp), contentAlignment = Alignment.TopCenter) {
                            NockerlSessionChipsBar(
                                sessions = sessions,
                                open = "meadow",
                                onOpen = {},
                                title = "Greenhouse",
                                onAdd = {},
                                panelAbout = if (panelOpen) "meadow" else null,
                                onPanelClose = { panelOpen = false },
                                panel =
                                    if (panelOpen) {
                                        {
                                            NockerlSessionPanel(title = "Fork", onStart = {}, page = "fork") {
                                                Box(
                                                    Modifier
                                                        .fillMaxWidth()
                                                        .height(72.dp)
                                                        .testTag("row-one")
                                                        .nockerlPanelRow("one")
                                                        .border(
                                                            1.dp,
                                                            LocalNockerlColors.current.outlineSubtle,
                                                            NockerlControlShape,
                                                        ),
                                                )
                                            }
                                        }
                                    } else {
                                        null
                                    },
                            )
                        }
                    }
                }
            }
            waitForIdle()
            val startBox = onNodeWithTag("row-one").fetchSemanticsNode().place

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot {
                val base = forkBaseSessions()
                sessions =
                    base.take(2) +
                    NockerlSession("s-one", "South Ridge", NockerlSessionState.RESTS, context = 0.31f, from = "one") +
                    base.drop(2)
                panelOpen = false
            }

            repeat(15) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            val shot = screenshot()
            val chipBox = onNodeWithContentDescription("South Ridge", substring = true).fetchSemanticsNode().place
            var foundUniformSolidStrip = false
            val sampleX0 = (startBox.left + 40f).toInt()
            val sampleW = 60
            for (y in (chipBox.bottom.toInt() + 2)..(startBox.top.toInt() + 20)) {
                val first = shot.getPixel(sampleX0, y)
                val r0 = (first shr 16) and 0xFF
                val g0 = (first shr 8) and 0xFF
                val b0 = first and 0xFF
                if (r0 > 120 || b0 > 120) continue
                val uniform =
                    (1 until sampleW).all { dx ->
                        val c = shot.getPixel(sampleX0 + dx, y)
                        abs(((c shr 16) and 0xFF) - r0) <= 2 &&
                            abs(((c shr 8) and 0xFF) - g0) <= 2 &&
                            abs((c and 0xFF) - b0) <= 2
                    }
                if (uniform) {
                    foundUniformSolidStrip = true
                    break
                }
            }
            assertTrue("flying row is completely opaque across red/cyan stripes", foundUniformSolidStrip)
        }

    @Test
    fun `last picture of flight and first picture of real chip match pixel by pixel, both open and not open`() {
        for (openFirst in listOf(true, false)) {
            runComposeUiTest {
                var sessions by mutableStateOf(forkBaseSessions())
                var open by mutableStateOf("meadow")
                var panelOpen by mutableStateOf(true)
                setContent {
                    ForkTestStage(
                        sessions = sessions,
                        open = open,
                        onOpen = { open = it },
                        panelOpen = panelOpen,
                        onPanelClose = { panelOpen = false },
                    )
                }
                waitForIdle()

                mainClock.autoAdvance = false
                Snapshot.withMutableSnapshot {
                    val base = forkBaseSessions()
                    val added =
                        FORK_THREE_ROWS.take(2).map { r ->
                            NockerlSession(
                                "fork-${r.id}",
                                r.name,
                                NockerlSessionState.NEW,
                                context = 0.31f,
                                from = r.id,
                            )
                        }
                    sessions = base.take(2) + added + base.drop(2)
                    if (openFirst) open = added[0].id
                    panelOpen = false
                }

                val shots = mutableListOf<Bitmap>()
                repeat(75) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    if (it >= 55) shots += screenshot()
                }
                val chipPlace = onNodeWithContentDescription("South Ridge", substring = true).fetchSemanticsNode().place
                val finalDiff = countDiffPixels(shots[shots.size - 2], shots.last(), chipPlace, tolerance = 5)
                assertEquals("openFirst=$openFirst final handoff has zero pixel diff", 0, finalDiff)
            }
        }
    }
}
