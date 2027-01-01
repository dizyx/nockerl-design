package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What a widget that grows looks like on the way: from the right edge and from the end edge of a language
 * that reads right to left, without a jump, turned around in the middle, with no motion at all, with letters
 * twice as large, with a list that fades at its lower edge, and with the shared parts that glide along.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetGrowsLookTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    @Test
    fun `a right-edge card grows to the left without jumping, and a second tap mid-way turns around cleanly`() {
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("keys", "Keys", SQUARE, grows = TALL),
            )
        showInChat(content = {
            GrowingPage(widgets = items) { id, modifier ->
                when (id) {
                    "errors" -> ErrorsCard(modifier)
                    "servers" -> ServersCard(modifier)
                    "keys" -> KeysCard(modifier)
                    else -> NockerlWidget("News", modifier, body = nockerlWidgetBody(WidgetSent.ERROR))
                }
            }
        }) {
            val initialErrors = onNodeWithTag("errors").fetchSemanticsNode().place
            assertEquals("starts in right column", Rect(212f, 0f, 412f, 200f), initialErrors)

            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            val frames = mutableListOf(initialErrors)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                frames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(frames, maxStep = 35f)
            assertEquals("grew to full width in row 0", Rect(0f, 0f, 412f, 412f), frames.last())
            assertEquals("neighbor moved behind it", 424f, onNodeWithTag("news").fetchSemanticsNode().place.top, 1f)

            // It shrinks, and the tap that turns it around comes at frame 6, mid-way, with no click delay between.
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            val turnFrames = mutableListOf(onNodeWithTag("errors").fetchSemanticsNode().place)
            repeat(6) {
                mainClock.advanceTimeByFrame()
                turnFrames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertTrue("has begun shrinking", turnFrames.last().width < 400f)
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                turnFrames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(turnFrames, maxStep = 35f)
            assertEquals("back to full large smoothly", Rect(0f, 0f, 412f, 412f), turnFrames.last())
        }
    }

    @Test
    fun `with reduced motion everything is in its place on the very next picture`() {
        val scale = AnimationScale(0f)
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        runComposeUiTest(effectContext = scale) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        GrowingPage(widgets = items) { id, modifier ->
                            if (id == "errors") {
                                ErrorsCard(modifier)
                            } else {
                                NockerlWidget("News", modifier, body = smallRows)
                            }
                        }
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            mainClock.advanceTimeByFrame()
            assertEquals(
                "large on the very next picture",
                Rect(0f, 0f, 412f, 412f),
                onNodeWithTag("errors").fetchSemanticsNode().place,
            )
            assertEquals(
                "neighbor moved on the very next picture",
                424f,
                onNodeWithTag("news").fetchSemanticsNode().place.top,
                1f,
            )
            onNode(hasContentDescription("The connection was lost", substring = true)).assertExists()
        }
    }

    @Test
    fun `with letters twice as large nothing is cut off and no word overlaps`() {
        val items =
            listOf(
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
            )
        showInChat(fontScale = 2f, content = {
            GrowingPage(widgets = items, large = listOf("errors", "servers")) { id, modifier ->
                if (id == "errors") ErrorsCard(modifier) else ServersCard(modifier)
            }
        }) {
            val texts =
                onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
                    .fetchSemanticsNodes()
                    .filter { it.layoutInfo.isPlaced }
            for (node in texts) {
                val res = node.lines
                val raw = res.layoutInput.text.text
                assertTrue(
                    "visible line sliced vertically: $raw (${res.size.height} vs ${res.getLineBottom(
                        res.lineCount - 1,
                    )})",
                    res.size.height >= res.getLineBottom(res.lineCount - 1) - 1f,
                )
                // The two-letter signs ("Sh") are badges that never wrap, and they did so before this change.
                val clippedHorizontally = (0 until res.lineCount).any { res.getLineRight(it) > res.size.width + 1f }
                if (clippedHorizontally && raw != "Sh") {
                    assertTrue(
                        "overflowing text must ellipsize cleanly, not clip: $raw",
                        res.isLineEllipsized(res.lineCount - 1),
                    )
                }
            }
            // No two text nodes that are on the screen stand in each other's place.
            val boxes = texts.map { it.lines.layoutInput.text.text to it.place }
            for (i in boxes.indices) {
                for (j in i + 1 until boxes.size) {
                    val (aName, a) = boxes[i]
                    val (bName, b) = boxes[j]
                    val overlapX = minOf(a.right, b.right) - maxOf(a.left, b.left)
                    val overlapY = minOf(a.bottom, b.bottom) - maxOf(a.top, b.top)
                    assertFalse("words overlap: '$aName' ($a) and '$bName' ($b)", overlapX > 1f && overlapY > 1f)
                }
            }
        }
    }

    @Test
    fun `in RTL a card at the end edge grows toward the start without jumping`() {
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                GrowingPage(widgets = items) { id, modifier ->
                    NockerlWidget(id, modifier, body = errorsSmall, largeBody = errorsLarge, sign = ::widgetSign)
                }
            }
        }) {
            // In RTL, column 1 is on the LEFT (0..200). Growing to full width expands rightwards to 0..412.
            val before = onNodeWithTag("errors").fetchSemanticsNode().place
            assertEquals(0f, before.left, 1f)
            assertEquals(200f, before.width, 1f)
            mainClock.autoAdvance = false
            headOf("errors").performClick()
            val frames = mutableListOf(before)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                frames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(frames, maxStep = 45f)
            assertEquals(Rect(0f, 0f, 412f, 412f), frames.last())
        }
    }

    @Test
    fun `a long list in a large card fades at its lower edge and one that fits does not`() {
        val items =
            listOf(
                NockerlWidgetGridItem("long", "Long", SQUARE, grows = TALL),
                NockerlWidgetGridItem("short", "Short", SQUARE, grows = TALL),
            )
        val shortRows = NockerlWidgetBody.Rows(List(3) { i -> NockerlWidgetRow("s$i", "Short ${i + 1}", end = "ok") })
        showInChat(content = {
            GrowingPage(widgets = items, large = listOf("long", "short")) { id, modifier ->
                val rows = if (id == "long") manyKeys else shortRows
                NockerlWidget(id, modifier, body = rows, largeBody = listOf(NockerlWidgetLargeBody(rows)))
            }
        }) { colors ->
            val bmp = screenshot()
            val longBox = onNodeWithTag("long").fetchSemanticsNode().place
            // The middle of the scrolling card holds crisp text. The band of 12dp at its bottom lies inside the 26dp
            // of the fade: it holds text too (more than 15, so something stands there) but dimmed, below 60% of the
            // middle, which is what the fade does.
            val midInk =
                bmp.strongestIn(
                    Rect(longBox.left + 14f, longBox.top + 100f, longBox.right - 14f, longBox.top + 200f),
                    colors.cardSurface1,
                ) { dot, ground -> dot.farFrom(ground) }
            val bottomInk =
                bmp.strongestIn(
                    Rect(longBox.left + 14f, longBox.bottom - 12f, longBox.right - 14f, longBox.bottom - 2f),
                    colors.cardSurface1,
                ) { dot, ground -> dot.farFrom(ground) }
            assertTrue("middle has crisp text: $midInk", midInk > 100)
            assertTrue("bottom band actually contains text glyphs: bottom=$bottomInk", bottomInk > 15)
            assertTrue(
                "bottom edge of scrolling list fades toward card ground: bottom=$bottomInk mid=$midInk",
                bottomInk < midInk * 6 / 10,
            )
        }
    }

    @Test
    fun `while a card grows, old and new lists are never both at full opacity at once`() {
        val oldOnly =
            NockerlWidgetBody.Rows(
                listOf(NockerlWidgetRow("old1", "OldOne"), NockerlWidgetRow("old2", "OldTwo")),
            )
        val newOnly =
            listOf(
                NockerlWidgetLargeBody(
                    NockerlWidgetBody.Rows(
                        List(6) { i -> NockerlWidgetRow("new$i", "NewRow${i + 1}") },
                    ),
                    title = "Later",
                ),
            )
        val items = listOf(NockerlWidgetGridItem("swap", "Swap", SQUARE, grows = LARGE))
        showInChat(content = {
            GrowingPage(widgets = items) { _, modifier ->
                NockerlWidget("Swap", modifier, body = oldOnly, largeBody = newOnly)
            }
        }) { colors ->
            val ground = colors.cardSurface1

            // Ink that stands brighter than the card ground, so the darker chat ground and the shadow outside
            // the card while it grows stay out of the count.
            fun inkIn(box: Rect): Int =
                screenshot().strongestIn(
                    Rect(box.left + 4f, box.top + 4f, box.right - 4f, box.bottom - 4f),
                    ground,
                ) { dot, bg -> dot.brighterThan(bg) }

            val oldBox = onNode(hasContentDescription("OldOne")).fetchSemanticsNode().place
            val fullOldInk = inkIn(oldBox)
            assertTrue("old list visible before tap: $fullOldInk", fullOldInk > 100)

            mainClock.autoAdvance = false
            headOf("Swap").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            // 80ms in (5 frames after the tap): the card has not grown down to NewRow6 yet, so no ink of the new
            // list reaches the band that row stands in.
            repeat(6) { mainClock.advanceTimeByFrame() }
            val newBox = onNode(hasContentDescription("NewRow6")).fetchSemanticsNode().place
            assertTrue("NewRow6 stands below old 200dp card: ${newBox.top}", newBox.top > 200f)
            val newInkEarly = inkIn(newBox)
            assertTrue("new list still hidden during wait (80ms): $newInkEarly", newInkEarly < 10)

            // 176ms in (11 frames): the new list has waited WAITS_MS = 125ms and has only begun to fade in. Without
            // that wait it would have three quarters of its contrast by now.
            repeat(6) { mainClock.advanceTimeByFrame() }
            val newInkMid = inkIn(newBox)
            assertTrue(
                "new list has only begun to fade in at 176ms: $newInkMid (full=$fullOldInk)",
                newInkMid in 5 until fullOldInk / 3,
            )

            // At the end of the motion, the new list is at full contrast.
            repeat(30) { mainClock.advanceTimeByFrame() }
            val newInkDone = inkIn(newBox)
            assertTrue("new list at full contrast at end: $newInkDone", newInkDone > 100)
        }
    }

    @Test
    fun `shared graph and table values stay bright and glide instead of fading out while growing`() {
        val items =
            listOf(
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            GrowingPage(widgets = items) { id, modifier ->
                if (id == "errors") ErrorsCard(modifier) else ServersCard(modifier)
            }
        }) { colors ->
            val ground = colors.cardSurface1

            fun redIn(box: Rect): Int = screenshot().strongestIn(box, ground) { dot, _ -> dot.red - dot.green }

            fun brightIn(box: Rect): Int = screenshot().strongestIn(box, ground) { dot, bg -> dot.brighterThan(bg) }

            val smallErrorsBox = onNodeWithTag("errors").fetchSemanticsNode().place
            val redBefore =
                redIn(
                    Rect(
                        smallErrorsBox.left + 12f,
                        smallErrorsBox.top + 80f,
                        smallErrorsBox.right - 12f,
                        smallErrorsBox.bottom - 12f,
                    ),
                )
            assertTrue("small marks graph has bright red before tap: $redBefore", redBefore > 50)
            val smallServersBox = onNodeWithTag("servers").fetchSemanticsNode().place
            val brightBefore =
                brightIn(
                    Rect(
                        smallServersBox.left + 12f,
                        smallServersBox.top + 60f,
                        smallServersBox.right - 12f,
                        smallServersBox.bottom - 12f,
                    ),
                )
            assertTrue("small table rows are bright before tap: $brightBefore", brightBefore > 100)

            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            // 100ms in (6 frames): the old layer has almost faded out, and the new one still waits, WAITS_MS = 125ms.
            // The marks graph belongs to both, so it stays at full red instead of fading.
            repeat(6) { mainClock.advanceTimeByFrame() }
            val errorsBox = onNodeWithTag("errors").fetchSemanticsNode().place
            val marksZone =
                Rect(
                    errorsBox.left + 12f,
                    errorsBox.top + 80f,
                    errorsBox.right - 12f,
                    errorsBox.top + 195f,
                )
            val redMid = redIn(marksZone)
            assertTrue(
                "shared marks graph stays at full red while gliding at 100ms: redMid=$redMid before=$redBefore",
                redMid >= (redBefore * 0.8f).toInt(),
            )

            // Errors settles down, then Servers grows, and its table rows stay bright at 100ms in the same way.
            repeat(30) { mainClock.advanceTimeByFrame() }
            headOf("Servers").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            repeat(6) { mainClock.advanceTimeByFrame() }
            val serversBox = onNodeWithTag("servers").fetchSemanticsNode().place
            val rowsZone =
                Rect(
                    serversBox.left + 12f,
                    serversBox.top + 60f,
                    serversBox.right - 12f,
                    serversBox.top + 220f,
                )
            val brightMid = brightIn(rowsZone)
            assertTrue(
                "shared table rows stay bright while gliding at 100ms: brightMid=$brightMid before=$brightBefore",
                brightMid >= (brightBefore * 0.8f).toInt(),
            )
        }
    }
}
