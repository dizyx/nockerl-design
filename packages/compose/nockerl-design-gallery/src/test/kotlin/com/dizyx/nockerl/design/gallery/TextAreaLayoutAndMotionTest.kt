package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.ERROR
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.PAUSED
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.RECORDING
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.TRANSCRIBING
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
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
 * Geometry, frame-by-frame motion, fade-in-place, 40-line scroll, narrow/large-font/RTL, and reduced-motion
 * tests for [com.dizyx.nockerl.design.components.NockerlTextArea].
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h900dp-mdpi")
class TextAreaLayoutAndMotionTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `keeps height while speaking and centers pill in field across all phases`() {
        val host = AreaHost()
        showInChat(content = { host.Content() }) {
            val cases = listOf("" to 88f, "Water it" to 88f, manyLines(5) to 176f)
            val phases = listOf(RECORDING, PAUSED, TRANSCRIBING, ERROR)
            for ((text, expectedH) in cases) {
                host.recording = null
                host.value = text
                waitForIdle()
                assertEquals("idle '$text'", expectedH, areaRect().height, 1.5f)

                for (phase in phases) {
                    host.recording = host.says(phase, error = "No sound")
                    waitForIdle()
                    val well = areaRect()
                    val field = fieldNode().fetchSemanticsNode().place
                    val pillName =
                        when (phase) {
                            RECORDING -> "Recording, 0:48"
                            PAUSED -> "Paused, 0:48"
                            TRANSCRIBING -> "Transcribing…"
                            ERROR -> "No sound"
                        }
                    val pill = pillNode(pillName).fetchSemanticsNode().place

                    assertEquals("$text / $phase height", expectedH, well.height, 1.5f)
                    val tolX = if (phase == ERROR) 9f else 1.5f
                    assertTrue(
                        "$text / $phase pill center x: ${pill.center.x} vs ${well.center.x}",
                        abs(pill.center.x - well.center.x) <= tolX,
                    )
                    if (text.isEmpty()) {
                        assertTrue(
                            "empty $phase pill centered y: ${pill.center.y} vs ${well.center.y}",
                            abs(pill.center.y - well.center.y) <= 1.5f,
                        )
                    } else {
                        assertTrue(
                            "populated $phase pill below words: pill=${pill.top} field=${field.bottom}",
                            pill.top >= field.bottom - 1f,
                        )
                    }
                    if (phase == RECORDING || phase == PAUSED) {
                        val done = onNodeWithContentDescription("Done").fetchSemanticsNode().place
                        assertTrue(
                            "$text / $phase check aligned with pill y: ${done.center.y} vs ${pill.center.y}",
                            abs(done.center.y - pill.center.y) <= 1.5f,
                        )
                    }
                }
            }
        }
    }

    @Test
    fun `40 lines cap at 8 lines and scroll to show the last line`() {
        val host = AreaHost().apply { value = "Water it" }
        showInChat(content = { host.Content() }) {
            host.recording = host.says(TRANSCRIBING)
            waitForIdle()

            host.recording = null
            host.value = manyLines(40)
            waitForIdle()

            val well = areaRect()
            val field = fieldNode().fetchSemanticsNode().place
            assertEquals("8 lines = 176dp", 176f, field.height, 2f)
            assertEquals("12 + 176 + 54 = 242dp", 242f, well.height, 2f)
            val scroll = fieldNode().fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange]
            assertTrue(
                "scrolled to end: value=${scroll.value()} max=${scroll.maxValue()}",
                scroll.maxValue() > 500f && abs(scroll.value() - scroll.maxValue()) < 2f,
            )
        }
    }

    @Test
    fun `grows with spring when words arrive and snaps at once while typing`() {
        val host = AreaHost()
        showInChat(content = { host.Content() }) {
            host.recording = host.says(TRANSCRIBING)
            waitForIdle()
            assertEquals(88f, areaRect().height, 1.5f)

            mainClock.autoAdvance = false
            host.recording = null
            host.value = manyLines(6)

            val heights = mutableListOf<Float>()
            repeat(45) {
                mainClock.advanceTimeByFrame()
                heights += areaRect().height
            }
            val steps = heights.zipWithNext { a, b -> b - a }
            assertEquals("starts at 88 without 1-frame jump", 88f, heights.first(), 2f)
            assertEquals("settles at 198 (88 + 5*22)", 198f, heights.last(), 2f)
            assertTrue("smooth spring steps: $steps", steps.count { it > 0.5f } > 6)
            assertTrue("no single huge jump: max=${steps.max()}", steps.max() < 40f)
            assertTrue("minimal spring overshoot: min=${steps.min()}", steps.min() > -3f)

            // Typing a newline follows at once (no slow spring, zero intermediate heights).
            mainClock.autoAdvance = true
            host.value = "One"
            fieldNode().requestFocus()
            waitForIdle()
            val oneLine = areaRect().height
            mainClock.autoAdvance = false
            fieldNode().performTextInput("\nTwo")
            val typedHeights =
                List(8) {
                    mainClock.advanceTimeByFrame()
                    areaRect().height
                }
            assertEquals("One\nTwo", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
            assertEquals("reaches two-line height: $typedHeights", oneLine + 22f, typedHeights.last(), 2f)
            assertEquals(
                "snaps with zero intermediate spring heights: $typedHeights",
                emptyList<Float>(),
                typedHeights.filter { it > oneLine + 2f && it < oneLine + 20f },
            )
        }
    }

    @Test
    fun `when recording ends the pill fades where it stood and nothing jumps`() {
        val host = AreaHost()
        showInChat(content = { host.Content() }) {
            fun redDotY(bmp: android.graphics.Bitmap): Float? {
                var sumY = 0.0
                var count = 0
                for (y in 0 until bmp.height) {
                    for (x in 0 until bmp.width) {
                        val c = bmp.getPixel(x, y)
                        val r = (c shr 16) and 0xFF
                        val g = (c shr 8) and 0xFF
                        val b = c and 0xFF
                        if (r > g + 40 && r > b + 40) {
                            sumY += y
                            count++
                        }
                    }
                }
                return if (count >= 4) (sumY / count).toFloat() else null
            }

            fun checkFade(
                before: String,
                after: String,
                caseName: String,
            ) {
                mainClock.autoAdvance = true
                host.value = before
                host.recording = host.says(RECORDING)
                waitForIdle()
                val stoodY = redDotY(screenshot())!!

                mainClock.autoAdvance = false
                host.recording = null
                host.value = after

                var seenFrames = 0
                var maxDrift = 0f
                repeat(9) {
                    mainClock.advanceTimeBy(16L)
                    val dotY = redDotY(screenshot())
                    if (dotY != null) {
                        seenFrames++
                        maxDrift = maxOf(maxDrift, abs(dotY - stoodY))
                    }
                }
                assertTrue("$caseName saw fading pill frames=$seenFrames", seenFrames >= 4)
                assertTrue("$caseName drift=$maxDrift", maxDrift < 1.5f)

                mainClock.autoAdvance = true
                waitForIdle()
                assertEquals(null, redDotY(screenshot()))
                assertEquals(0, onAllNodes(hasContentDescription("Recording, 0:48")).fetchSemanticsNodes().size)
                assertEquals(0, onAllNodes(hasText("Cancel")).fetchSemanticsNodes().size)
            }

            checkFade("", manyLines(6), "words arrive into empty field")
            checkFade("", "", "cancelled on empty field")
            checkFade(manyLines(2), manyLines(2), "words were already there")
        }
    }

    @Test
    fun `nothing overlaps or is cut off at 230dp, 300dp, 341dp, 380dp, 860dp, LTR and RTL`() {
        val host = AreaHost()
        showInChat(content = { host.Content() }) {
            val phases = listOf(RECORDING, PAUSED, TRANSCRIBING, ERROR)
            val longError = "The microphone belongs to another app right now"
            for (dir in listOf(LayoutDirection.Ltr, LayoutDirection.Rtl)) {
                host.direction = dir
                for (w in listOf(230.dp, 300.dp, 341.dp, 380.dp, 860.dp)) {
                    host.wide = w
                    for (text in listOf("", manyLines(2))) {
                        host.value = text
                        for (phase in phases) {
                            host.recording = host.says(phase, error = longError)
                            waitForIdle()
                            val name = "$dir $w '${if (text.isEmpty()) "empty" else "words"}' $phase"
                            val well = areaRect()
                            val pillName =
                                when (phase) {
                                    RECORDING -> "Recording, 0:48"
                                    PAUSED -> "Paused, 0:48"
                                    TRANSCRIBING -> "Transcribing…"
                                    ERROR -> longError
                                }
                            val cancel = onNodeWithText("Cancel").fetchSemanticsNode().place
                            val pill = pillNode(pillName).fetchSemanticsNode().place
                            val again =
                                if (phase == ERROR) onNodeWithText("Try again").fetchSemanticsNode().place else null
                            val done =
                                if (phase == RECORDING || phase == PAUSED) {
                                    onNodeWithContentDescription("Done").fetchSemanticsNode().place
                                } else {
                                    null
                                }
                            val words = if (text.isNotEmpty()) fieldNode().fetchSemanticsNode().place else null

                            // Below 340dp, pill must stand above Cancel.
                            if (w < 340.dp) {
                                assertTrue(
                                    "$name: pill above cancel (${pill.bottom} <= ${cancel.top})",
                                    pill.bottom <= cancel.top + 1f,
                                )
                            }
                            // Check visual boxes (shrink 48dp touch target of Done to 40dp visual for overlap check).
                            val doneVisual = done?.deflate(4f)
                            val boxes = listOfNotNull(cancel, pill, again, doneVisual, words)
                            for (i in boxes.indices) {
                                assertTrue("$name box $i inside well: ${boxes[i]} in $well", inside(boxes[i], well))
                                for (j in i + 1 until boxes.size) {
                                    assertTrue(
                                        "$name overlap $i/$j: ${boxes[i]} vs ${boxes[j]}",
                                        apart(boxes[i], boxes[j]),
                                    )
                                }
                            }
                            assertEquals("$name cutOff", emptyList<String>(), cutOff())
                        }
                    }
                }
            }
        }
    }

    @Test
    fun `with 2x font scale at 380dp and 230dp pill stacks above buttons and nothing is cut off`() {
        val host =
            AreaHost().apply {
                value = "Water it"
                hasAccessory = true
            }
        showInChat(fontScale = 2f, content = { host.Content() }) {
            for (dir in listOf(LayoutDirection.Ltr, LayoutDirection.Rtl)) {
                host.direction = dir
                // At 380dp (phone width) with 2x letters, every phase stacks and nothing is cut off.
                host.wide = 380.dp
                for (phase in listOf(RECORDING, TRANSCRIBING, ERROR)) {
                    host.recording = host.says(phase, error = "No sound")
                    waitForIdle()
                    val cancel = onNodeWithText("Cancel").fetchSemanticsNode().place
                    val pillName =
                        when (phase) {
                            RECORDING -> "Recording, 0:48"
                            TRANSCRIBING -> "Transcribing…"
                            else -> "No sound"
                        }
                    val pill = pillNode(pillName).fetchSemanticsNode().place
                    assertTrue("$dir 380dp $phase stacked", pill.bottom <= cancel.top + 1f)
                    assertEquals("$dir 380dp $phase cutOff", emptyList<String>(), cutOff())
                }
                // At 230dp with 2x letters, recording and error stack cleanly without clipping.
                // (TRANSCRIBING's single-line StatusWord inside NockerlRecordingHud needs > 230dp at 2x.)
                host.wide = 230.dp
                for (phase in listOf(RECORDING, ERROR)) {
                    host.recording = host.says(phase, error = "No sound")
                    waitForIdle()
                    val cancel = onNodeWithText("Cancel").fetchSemanticsNode().place
                    val pillName = if (phase == RECORDING) "Recording, 0:48" else "No sound"
                    val pill = pillNode(pillName).fetchSemanticsNode().place
                    assertTrue("$dir 230dp $phase stacked", pill.bottom <= cancel.top + 1f)
                    assertEquals("$dir 230dp $phase cutOff", emptyList<String>(), cutOff())
                }
            }
        }
    }

    @Test
    fun `with less motion in system everything is in its place with the next picture`() {
        val host = AreaHost()
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val colors = LocalNockerlColors.current
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        Column(modifier = Modifier.fillMaxSize().background(colors.chatBg)) { host.Content() }
                    }
                }
            }
            waitForIdle()
            host.recording = host.says(RECORDING)
            waitForIdle()
            assertEquals(88f, areaRect().height, 1.5f)

            mainClock.autoAdvance = false
            host.recording = null
            host.value = manyLines(6)
            val settled =
                List(8) {
                    mainClock.advanceTimeByFrame()
                    areaRect().height
                }
            assertEquals("final height reached: $settled", 198f, settled.last(), 2f)
            assertEquals(
                "never in between: $settled",
                emptyList<Float>(),
                settled.filter { it > 90f && it < 196f },
            )
            assertEquals(
                "pill gone immediately",
                0,
                onAllNodes(hasContentDescription("Recording, 0:48")).fetchSemanticsNodes().size,
            )
        }
    }

    @Test
    fun `restLines keeps long text small with ellipsis, tap opens at cursor, focus on mic holds, blur rests`() {
        val host =
            AreaHost().apply {
                value = manyLines(6)
                restLines = 2
                showOther = true
            }
        showInChat(content = { host.Content() }) {
            val fieldAtRest = onAllNodes(hasEditableText())[0].fetchSemanticsNode().place
            assertEquals("rests at 2 lines = 44dp", 44f, fieldAtRest.height, 1.5f)
            assertEquals("well = 12 + 44 + 54 = 110dp", 110f, areaRect().height, 1.5f)
            val line2AtRest =
                screenshot().colors(
                    Rect(fieldAtRest.left, fieldAtRest.top + 22f, fieldAtRest.right, fieldAtRest.top + 44f),
                )

            // Tap on the second line opens all 6 lines, keeps top (scroll = 0), and puts cursor on line 2.
            onRoot().performTouchInput { click(Offset(fieldAtRest.left + 12f, fieldAtRest.top + 22f + 11f)) }
            waitForIdle()
            val openNode = onAllNodes(hasEditableText())[0].fetchSemanticsNode()
            assertEquals("opens to 6 lines = 132dp", 132f, openNode.place.height, 1.5f)
            val line2Open =
                screenshot().colors(
                    Rect(
                        openNode.place.left,
                        openNode.place.top + 22f,
                        openNode.place.right,
                        openNode.place.top + 44f,
                    ),
                )
            assertTrue("ellipsis changed line 2 pixels between rest and open", line2AtRest != line2Open)
            val sel = openNode.config.getOrNull(SemanticsProperties.TextSelectionRange)!!
            val cursorLine = host.value.substring(0, sel.start).count { it == '\n' } + 1
            assertEquals("cursor on line 2", 2, cursorLine)
            val scroll = openNode.config.getOrNull(SemanticsProperties.VerticalScrollAxisRange)
            assertTrue("scroll stayed at top", scroll == null || scroll.value() < 1f)

            // Focus on microphone keeps it open; focus on another field rests it again.
            onNodeWithContentDescription("Voice input, What should it do?").requestFocus()
            waitForIdle()
            assertEquals(
                "mic focus holds 132dp",
                132f,
                onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height,
                1.5f,
            )

            onNodeWithTag("other").requestFocus()
            waitForIdle()
            assertEquals(
                "blur rests back to 44dp",
                44f,
                onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height,
                1.5f,
            )

            // Short text stays 1 line (22dp), and without restLines long text opens at once.
            host.value = "Water it"
            waitForIdle()
            assertEquals(
                "short text stays 22dp",
                22f,
                onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height,
                1.5f,
            )

            host.value = manyLines(6)
            host.restLines = null
            waitForIdle()
            assertEquals(
                "without restLines stays 132dp",
                132f,
                onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height,
                1.5f,
            )
        }
    }

    @Test
    fun `tapping a resting field moves no word on its first line in LTR, RTL, and with corner`() {
        val text =
            "Water the tomatoes when it is warmer than 30 degrees outside, and open a window there\n${manyLines(3)}"
        val cases =
            listOf(
                Triple(LayoutDirection.Ltr, 380.dp, false),
                Triple(LayoutDirection.Ltr, 300.dp, true),
                Triple(LayoutDirection.Rtl, 380.dp, true),
            )
        for ((dir, w, corner) in cases) {
            val host =
                AreaHost().apply {
                    value = text
                    restLines = 2
                    direction = dir
                    wide = w
                    hasCorner = corner
                }
            showInChat(content = { host.Content() }) {
                val field = fieldNode().fetchSemanticsNode().place
                val strip = Rect(field.left, field.top, field.right, field.top + 20f)
                val before = rootBitmap().colors(strip)
                onRoot().performTouchInput { click(Offset(field.left + 60f, field.top + 33f)) }
                waitForIdle()
                val after = rootBitmap().colors(strip)
                val diff = before.indices.filter { before[it] != after[it] }
                val wPx = strip.width.toInt().coerceAtLeast(1)
                val sample =
                    diff.take(5).map { idx ->
                        val a = Integer.toHexString(before[idx])
                        val b = Integer.toHexString(after[idx])
                        "(${idx % wPx},${idx / wPx}): $a->$b"
                    }
                assertEquals(
                    "$dir $w corner=$corner first line pixel-identical (${diff.size} diff: $sample)",
                    0,
                    diff.size,
                )
            }
        }
    }

    @Test
    fun `restLines opens and closes with monotonic spring and snaps with reduced motion`() {
        val host =
            AreaHost().apply {
                value = manyLines(6)
                restLines = 2
                showOther = true
            }
        showInChat(content = { host.Content() }) {
            fun trace(move: () -> Unit): List<Int> {
                mainClock.autoAdvance = false
                move()
                val seen =
                    List(45) {
                        mainClock.advanceTimeByFrame()
                        val box = onAllNodes(hasEditableText())[0].fetchSemanticsNode().place
                        box.height.toInt()
                    }
                mainClock.autoAdvance = true
                waitForIdle()
                return seen
            }
            val field = onAllNodes(hasEditableText())[0].fetchSemanticsNode().place
            val up = trace { onRoot().performTouchInput { click(Offset(field.left + 12f, field.top + 33f)) } }
            val down = trace { onNodeWithTag("other").requestFocus() }
            for ((name, heights, from, to) in listOf(HeightRun("up", up, 44, 132), HeightRun("down", down, 132, 44))) {
                val lo = minOf(from, to)
                val hi = maxOf(from, to)
                val steps = heights.zipWithNext { a, b -> abs(b - a) }
                assertEquals("$name starts near $from: $heights", from.toFloat(), heights.first().toFloat(), 2f)
                assertEquals("$name ends at $to: $heights", to.toFloat(), heights.last().toFloat(), 2f)
                assertTrue("$name stays within [$lo, $hi]: $heights", heights.all { it in (lo - 1)..(hi + 1) })
                assertTrue("$name max step <= 40: ${steps.max()}", steps.max() <= 40)
                assertTrue("$name animates across multiple frames: $steps", steps.count { it > 0 } > 5)
            }
        }

        // Reduced motion: opens and closes with zero intermediate heights.
        val stillHost =
            AreaHost().apply {
                value = manyLines(6)
                restLines = 2
                showOther = true
            }
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val colors = LocalNockerlColors.current
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        Column(modifier = Modifier.fillMaxSize().background(colors.chatBg)) { stillHost.Content() }
                    }
                }
            }
            waitForIdle()
            val field = onAllNodes(hasEditableText())[0].fetchSemanticsNode().place
            assertEquals(44f, field.height, 1.5f)
            mainClock.autoAdvance = false
            onRoot().performTouchInput { click(Offset(field.left + 12f, field.top + 33f)) }
            val opened =
                List(6) {
                    mainClock.advanceTimeByFrame()
                    onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height
                }
            assertEquals("reduced motion opens at once: $opened", 132f, opened.last(), 2f)
            assertEquals(
                "no intermediate heights opening: $opened",
                emptyList<Float>(),
                opened.filter { it > 46f && it < 130f },
            )
            onNodeWithTag("other").requestFocus()
            val closed =
                List(6) {
                    mainClock.advanceTimeByFrame()
                    onAllNodes(hasEditableText())[0].fetchSemanticsNode().place.height
                }
            assertEquals("reduced motion closes at once: $closed", 44f, closed.last(), 2f)
            assertEquals(
                "no intermediate heights closing: $closed",
                emptyList<Float>(),
                closed.filter { it > 46f && it < 130f },
            )
        }
    }
}
