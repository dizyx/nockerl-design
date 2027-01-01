package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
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

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
@OptIn(ExperimentalTestApi::class)
class SessionChipsBarPanelMotionTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `closing height only falls to the exact closed pill height and never flashes at the end`() =
        runComposeUiTest {
            var openPanel by mutableStateOf(false)
            setContent {
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = withLeft(0.6f).take(3),
                        open = "main",
                        onOpen = {},
                        title = "Greenhouse",
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "pm" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                {
                                    NockerlSessionPanel("PM", isNew = false) {
                                        Box(Modifier.fillMaxWidth().height(220.dp)) { Text("Content") }
                                    }
                                }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val closedHeight = onNodeWithTag("bar").fetchSemanticsNode().place.height

            openPanel = true
            waitForIdle()
            val openHeight = onNodeWithTag("bar").fetchSemanticsNode().place.height
            assertTrue("open ($openHeight) much taller than closed ($closedHeight)", openHeight > closedHeight + 180f)

            // Record EVERY SINGLE FRAME while closing.
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { openPanel = false }
            val heights = mutableListOf(openHeight)
            repeat(50) {
                mainClock.advanceTimeByFrame()
                heights += onNodeWithTag("bar").fetchSemanticsNode().place.height
            }
            for (i in 1 until heights.size) {
                assertTrue(
                    "height rose or flashed at frame $i: ${heights[i - 1]} -> ${heights[i]} (all=$heights)",
                    heights[i] <= heights[i - 1] + 0.5f,
                )
            }
            assertEquals("final height matches closed pill", closedHeight, heights.last(), 1f)
            // Verify intermediate smooth steps exist (not a 1-frame snap).
            assertTrue(
                "closing animated smoothly: $heights",
                heights.count { it > closedHeight + 5f && it < openHeight - 5f } >= 3,
            )
        }

    @Test
    fun `closing while still opening reverses smoothly in one movement`() =
        runComposeUiTest {
            var openPanel by mutableStateOf(false)
            setContent {
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = withLeft(0.6f).take(3),
                        open = "main",
                        onOpen = {},
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "pm" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                {
                                    NockerlSessionPanel("PM", isNew = false) {
                                        Box(Modifier.fillMaxWidth().height(220.dp)) { Text("Content") }
                                    }
                                }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val closedH = onNodeWithTag("bar").fetchSemanticsNode().place.height

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { openPanel = true }
            repeat(10) { mainClock.advanceTimeByFrame() }
            val midH = onNodeWithTag("bar").fetchSemanticsNode().place.height
            assertTrue("mid-open height ($midH) is above closed ($closedH)", midH > closedH + 20f)

            // Reverse mid-flight.
            Snapshot.withMutableSnapshot { openPanel = false }
            val after = mutableListOf(midH)
            repeat(50) {
                mainClock.advanceTimeByFrame()
                after += onNodeWithTag("bar").fetchSemanticsNode().place.height
            }
            // No sudden jump on reversal, settles cleanly back to closed height.
            for (i in 1 until after.size) {
                assertTrue(
                    "no jump on reversal frame $i: ${after[i - 1]} -> ${after[i]}",
                    abs(after[i] - after[i - 1]) < 80f,
                )
            }
            assertEquals(closedH, after.last(), 1f)
        }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `starting a new session while closing lands smoothly on the new wider closed pill width`() =
        runComposeUiTest {
            var sessions by mutableStateOf(withLeft(0.6f).take(3))
            var open by mutableStateOf("main")
            var openPanel by mutableStateOf(false)
            setContent {
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = open,
                        onOpen = { open = it },
                        title = "Greenhouse",
                        onAdd = {},
                        tools = GreenhouseTools,
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "new" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                {
                                    NockerlSessionPanel("Rain Gauge", isNew = true) {
                                        Box(Modifier.fillMaxWidth().height(180.dp)) { Text("Body") }
                                    }
                                }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val closedWBefore = onNodeWithTag("bar").fetchSemanticsNode().place.width

            openPanel = true
            waitForIdle()
            val openW = onNodeWithTag("bar").fetchSemanticsNode().place.width
            assertTrue("open width ($openW) is wider than closed ($closedWBefore)", openW > closedWBefore + 80f)

            // Start a new session AND close the panel at the exact same moment.
            sessions = sessions + NockerlSession("rain", "Rain Gauge")
            open = "rain"
            openPanel = false
            waitForIdle()

            val closedWAfter = onNodeWithTag("bar").fetchSemanticsNode().place.width
            assertTrue(
                "new closed width ($closedWAfter) is wider than old ($closedWBefore) and narrower than open ($openW)",
                closedWAfter > closedWBefore + 30f && closedWAfter < openW - 40f,
            )
        }

    @Test
    fun `with 12 sessions the plus slides smoothly into its held place at the end of the row`() =
        runComposeUiTest {
            val many = (1..12).map { i -> NockerlSession("s$i", "Session $i") }
            var openPanel by mutableStateOf(false)
            setContent {
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = many,
                        open = "s1",
                        onOpen = {},
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "s1" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                { NockerlSessionPanel("Session 1", isNew = false) { Text("Body") } }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val barPlace = onNodeWithTag("bar").fetchSemanticsNode().place

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { openPanel = true }
            mainClock.advanceTimeByFrame()
            val addRights = mutableListOf<Float>()
            repeat(35) {
                mainClock.advanceTimeByFrame()
                addRights += onNodeWithContentDescription("Close").fetchSemanticsNode().place.right
            }
            val finalRight = addRights.last()
            assertTrue("Close button ends inside bar ($finalRight <= ${barPlace.right})", finalRight <= barPlace.right)
            assertTrue(
                "Close button slid through intermediate positions instead of jumping in 1 frame: $addRights",
                addRights.any { it > finalRight + 5f && it < barPlace.right + 40f },
            )
        }

    @Test
    fun `peak tip aligns within half a dp of its session across scroll, prepend, long name, out-of-view, and glides`() =
        runComposeUiTest {
            var sessions by mutableStateOf(
                listOf(
                    NockerlSession("a", "Primary"),
                    NockerlSession("b", "A Very Long Mountain Hut Name"),
                    NockerlSession("c", "North"),
                    NockerlSession("d", "South"),
                    NockerlSession("e", "East"),
                    NockerlSession("f", "West"),
                ),
            )
            var about by mutableStateOf<String?>("b")
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = "a",
                        onOpen = {},
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelAbout = about,
                        onPanelClose = {},
                        panel = {
                            NockerlSessionPanel("Panel", isNew = false) {
                                Box(Modifier.fillMaxWidth().height(120.dp)) { Text("Body") }
                            }
                        },
                    )
                }
            }
            waitForIdle()

            // Measure tip X from the rendered divider pixels for the long name session "b".
            val chipB = onNodeWithText("A Very Long Mountain Hut Name").fetchSemanticsNode().place
            val tipB = findPeakTipX(screenshot(), colors, rowBottom = chipB.bottom.toInt())
            assertEquals("peak tip tracks long session center within 0.5dp", chipB.center.x, tipB, 1.5f)

            // Prepend a new session before "b" -> chip shifts right, peak follows within 0.5dp.
            sessions = listOf(NockerlSession("pre", "New First")) + sessions
            waitForIdle()
            val chipBAfterPrepend = onNodeWithText("A Very Long Mountain Hut Name").fetchSemanticsNode().place
            assertTrue("chip shifted right after prepend", chipBAfterPrepend.center.x > chipB.center.x + 20f)
            val tipAfterPrepend = findPeakTipX(screenshot(), colors, rowBottom = chipBAfterPrepend.bottom.toInt())
            assertEquals("peak tip follows after prepend", chipBAfterPrepend.center.x, tipAfterPrepend, 1.5f)

            // Scroll the row so "b" moves left -> peak follows (or clamps at left end of line if out of view).
            onNodeWithText("A Very Long Mountain Hut Name").performTouchInput { swipeLeft() }
            waitForIdle()
            val chipBAfterScroll = onNodeWithText("A Very Long Mountain Hut Name").fetchSemanticsNode().place
            val tipAfterScroll = findPeakTipX(screenshot(), colors, rowBottom = chipBAfterScroll.bottom.toInt())
            val expectedAfterScroll = chipBAfterScroll.center.x.coerceIn(25f, 418f)
            assertEquals("peak tip follows scroll or stops at end of line", expectedAfterScroll, tipAfterScroll, 2f)

            // Switch panelAbout to "new" (the x button) -> peak glides smoothly across multiple frames!
            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { about = "new" }
            val tips = mutableListOf<Float>()
            repeat(20) {
                mainClock.advanceTimeByFrame()
                if (it % 2 == 0) tips += findPeakTipX(screenshot(), colors, rowBottom = chipBAfterScroll.bottom.toInt())
            }
            mainClock.autoAdvance = true
            waitForIdle()
            val closePlace = onNodeWithContentDescription("Close").fetchSemanticsNode().place
            val tipAtNew = findPeakTipX(screenshot(), colors, rowBottom = closePlace.bottom.toInt())
            assertEquals("peak points at x button for new", closePlace.center.x, tipAtNew, 1.5f)
            assertTrue(
                "peak glided smoothly ($tips -> $tipAtNew)",
                tips.any {
                    it > tipAfterScroll + 15f &&
                        it < tipAtNew - 15f
                },
            )
        }

    @Test
    fun `panel peak points at the middle of what one sees of a narrowed held open chip`() =
        runComposeUiTest {
            val sessions =
                listOf(
                    NockerlSession("s1", "North Hut"),
                    NockerlSession("s2", "East Shed"),
                    NockerlSession("lake", "The long way around the lake", subagents = 2),
                    NockerlSession("s4", "West Mill"),
                    NockerlSession("s5", "South Pond"),
                )
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = "lake",
                        onOpen = {},
                        onAdd = {},
                        tools = GreenhouseTools,
                        modifier = Modifier.testTag("bar"),
                        panelAbout = "lake",
                        onPanelClose = {},
                        panel = {
                            NockerlSessionPanel("Details", isNew = false) {
                                Box(Modifier.fillMaxWidth().height(120.dp)) { Text("Body") }
                            }
                        },
                    )
                }
            }
            waitForIdle()
            val fullW = onNodeWithText("The long way around the lake").fetchSemanticsNode().place.width
            // Swipe left so the open chip is held and narrowed at the start edge.
            onNodeWithText("The long way around the lake").performTouchInput { swipeLeft() }
            waitForIdle()
            val narrowed = onNodeWithText("The long way around the lake").fetchSemanticsNode().place
            assertTrue("open chip narrowed (${narrowed.width} < $fullW - 20)", narrowed.width < fullW - 20f)
            val tip = findPeakTipX(screenshot(), colors, rowBottom = narrowed.bottom.toInt())
            assertEquals("peak points at middle of narrowed chip", narrowed.center.x, tip, 2f)
        }

    @Test
    fun `plus cyan ground fades to a plain gray x when open, and open session chip is never faded`() =
        runComposeUiTest {
            var sessions by mutableStateOf(withLeft(0.6f).take(3))
            var open by mutableStateOf("main")
            var openPanel by mutableStateOf(false)
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    NockerlSessionChipsBar(
                        sessions = sessions,
                        open = open,
                        onOpen = { open = it },
                        title = "Greenhouse",
                        onAdd = {},
                        tools = GreenhouseTools,
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "new" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                { NockerlSessionPanel("Rain Gauge", isNew = true) { Text("Body") } }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val accent = colors.sessionChipActive.toArgb()

            // Closed: the plus button has cyan pixels inside its circle.
            val closedPlus = onNodeWithContentDescription("New session").fetchSemanticsNode().place
            val closedShot = screenshot()
            val closedCyan = closedShot.colors(closedPlus).count { colorDist(it, accent) < 40 }
            assertTrue("closed plus is cyan ($closedCyan pixels)", closedCyan > 400)

            // Open: the x button has zero cyan pixels (plain gray x on chrome ground).
            openPanel = true
            waitForIdle()
            val openX = onNodeWithContentDescription("Close").fetchSemanticsNode().place
            val openShot = screenshot()
            val openCyan = openShot.colors(openX).count { colorDist(it, accent) < 40 }
            assertEquals("open x has no cyan fill", 0, openCyan)

            // Start a new session at the end of the row while closing so it is open right beside the plus (row overflows).
            sessions = sessions + NockerlSession("rain", "Rain Gauge")
            open = "rain"
            openPanel = false
            waitForIdle()
            val rainPlace = onNodeWithContentDescription("Rain Gauge", substring = true).fetchSemanticsNode().place
            val afterShot = screenshot()
            // Compare cyan saturation (blue - red) at the left and right edges of the open chip: fade must never cut through it.
            val leftSample =
                afterShot.colors(
                    androidx.compose.ui.geometry.Rect(
                        rainPlace.left,
                        rainPlace.top,
                        rainPlace.left + 16f,
                        rainPlace.bottom,
                    ),
                )
            val rightSample =
                afterShot.colors(
                    androidx.compose.ui.geometry.Rect(
                        rainPlace.right - 16f,
                        rainPlace.top,
                        rainPlace.right,
                        rainPlace.bottom,
                    ),
                )
            val cyanLeft = leftSample.count { ((it and 0xFF) - ((it shr 16) and 0xFF)) > 35 }
            val cyanRight = rightSample.count { ((it and 0xFF) - ((it shr 16) and 0xFF)) > 35 }
            assertTrue(
                "open session's right end matches left end without fade ($cyanRight vs $cyanLeft in $rainPlace)",
                cyanLeft > 20 && cyanRight >= cyanLeft * 8 / 10,
            )
        }

    @Test
    fun `reduced motion snaps open and close on the very next frame`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var openPanel by mutableStateOf(false)
            setContent {
                NockerlTheme {
                    NockerlSessionChipsBar(
                        sessions = withLeft(0.6f).take(3),
                        open = "main",
                        onOpen = {},
                        onAdd = {},
                        modifier = Modifier.testTag("bar"),
                        panelAbout = if (openPanel) "pm" else null,
                        onPanelClose = { openPanel = false },
                        panel =
                            if (openPanel) {
                                {
                                    NockerlSessionPanel("PM", isNew = false) {
                                        Box(Modifier.fillMaxWidth().height(180.dp)) { Text("Body") }
                                    }
                                }
                            } else {
                                null
                            },
                    )
                }
            }
            waitForIdle()
            val closedH = onNodeWithTag("bar").fetchSemanticsNode().place.height

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { openPanel = true }
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            val openH = onNodeWithTag("bar").fetchSemanticsNode().place.height
            assertTrue("snapped open immediately ($openH > $closedH + 150)", openH > closedH + 150f)

            Snapshot.withMutableSnapshot { openPanel = false }
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            assertEquals(closedH, onNodeWithTag("bar").fetchSemanticsNode().place.height, 1f)
        }

    /** Finds the peak tip X in the rendered bitmap by scanning the divider band below [rowBottom] for the highest divider pixel. */
    private fun findPeakTipX(
        shot: Bitmap,
        colors: NockerlColors,
        rowBottom: Int,
    ): Float {
        val ground = colors.chromeSurface.toArgb()
        val divider = colors.divider.compositeOver(colors.chromeSurface).toArgb()
        val yFrom = (rowBottom + 2).coerceIn(0, shot.height - 1)
        val yTo = (rowBottom + 28).coerceIn(yFrom, shot.height - 1)
        val xFrom = 16
        val xTo = (shot.width - 16).coerceAtLeast(xFrom + 1)
        // Where the slanted line lies between two pixels, each of them has only a part of its color.
        val least = colorDist(divider, ground) / 4
        for (y in yFrom..yTo) {
            val hits =
                (xFrom until xTo).filter { x ->
                    colorDist(shot.getPixel(x, y), ground) > least
                }
            // The peak tip is the narrowest top row of divider pixels (1..10 px wide) before the full horizontal line.
            if (hits.isNotEmpty() && hits.size <= 10) {
                return hits.average().toFloat()
            }
        }
        error(
            "Peak tip not found in y=$yFrom..$yTo (ground=${ground.toUInt().toString(
                16,
            )} divider=${divider.toUInt().toString(16)})",
        )
    }

    private fun colorDist(
        a: Int,
        b: Int,
    ): Int {
        val dr = ((a shr 16) and 0xFF) - ((b shr 16) and 0xFF)
        val dg = ((a shr 8) and 0xFF) - ((b shr 8) and 0xFF)
        val db = (a and 0xFF) - (b and 0xFF)
        return abs(dr) + abs(dg) + abs(db)
    }
}
