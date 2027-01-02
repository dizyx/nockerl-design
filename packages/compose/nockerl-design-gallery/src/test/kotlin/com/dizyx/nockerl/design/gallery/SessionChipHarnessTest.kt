package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlHarness
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionChip
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.NockerlSessionState.ASKS
import com.dizyx.nockerl.design.components.NockerlSessionState.FAILED
import com.dizyx.nockerl.design.components.NockerlSessionState.NEW
import com.dizyx.nockerl.design.components.NockerlSessionState.RESTS
import com.dizyx.nockerl.design.components.NockerlSessionState.WORKS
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
import kotlin.math.abs

/**
 * Standalone NockerlSessionChip tests for harness logos: all five states with and without a harness,
 * 20dp sign box, stable name position, 40dp chip height, un-tinted logo pixels, cyan dot placement,
 * and TalkBack contentDescription.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-mdpi")
class SessionChipHarnessTest {
    @Before
    fun host() = declareHostActivity()

    /** Solid magenta square logo so pixel checks immediately notice tinting, hiding, or mis-sizing. */
    private val solidLogo: ImageVector =
        ImageVector
            .Builder(defaultWidth = 16.dp, defaultHeight = 16.dp, viewportWidth = 16f, viewportHeight = 16f)
            .addPath(
                PathParser().parsePathString("M0 0 H16 V16 H0 Z").toNodes(),
                fill = SolidColor(LOGO_COLOR),
            ).build()

    @Test
    fun `standalone chip keeps 40dp height, 20dp box, and stable name position across all five states`() {
        val harness = NockerlHarness("Large", solidLogo)
        var state by mutableStateOf(WORKS)
        var withHarness by mutableStateOf(false)
        showInChat(
            content = {
                Box(Modifier.padding(12.dp)) {
                    NockerlSessionChip(
                        session =
                            NockerlSession(
                                id = "b1",
                                name = "Builder 1",
                                state = state,
                                context = 0.72f,
                                subagents = 2,
                                harness = if (withHarness) harness else null,
                            ),
                        selected = false,
                        onClick = {},
                    )
                }
            },
        ) {
            val chipNode = { onNode(hasClickAction()).fetchSemanticsNode() }
            val nameNode = { onNodeWithText("Builder 1", useUnmergedTree = true).fetchSemanticsNode() }

            // Plain chip baseline across all 5 states.
            val plainOffsets = mutableListOf<Float>()
            for (s in NockerlSessionState.entries) {
                runOnIdle {
                    withHarness = false
                    state = s
                }
                waitForIdle()
                assertEquals("plain height in $s", 40f, chipNode().place.height, 0.1f)
                plainOffsets += nameNode().place.left - chipNode().place.left
            }
            val plainOffset = plainOffsets.first()
            for (o in plainOffsets) assertEquals("plain name stays put", plainOffset, o, 0.1f)

            // Harness chip across all 5 states: 20dp sign box (+7dp vs 13dp), height stays 40dp, name never moves.
            val harnessOffsets = mutableListOf<Float>()
            for (s in NockerlSessionState.entries) {
                runOnIdle {
                    withHarness = true
                    state = s
                }
                waitForIdle()
                val chip = chipNode()
                assertEquals("harness height in $s", 40f, chip.place.height, 0.1f)
                val offset = nameNode().place.left - chip.place.left
                assertEquals("20dp sign box adds 7dp before name in $s", plainOffset + 7f, offset, 0.5f)
                harnessOffsets += offset
                // TalkBack says harness name right after session name; logo itself adds no separate node.
                assertEquals(
                    1,
                    onAllNodes(hasContentDescription("Large", substring = true), useUnmergedTree = true)
                        .fetchSemanticsNodes()
                        .size,
                )
            }
            val expectedOffset = harnessOffsets.first()
            for (o in harnessOffsets) assertEquals("harness name stays put", expectedOffset, o, 0.1f)
        }
    }

    @Test
    fun `logo keeps its own color for works, rests, and new, and yields to hand and x for asks and failed`() {
        val harness = NockerlHarness("Large", solidLogo)
        for (s in NockerlSessionState.entries) {
            showInChat(
                mode = ThemeMode.DARK,
                density = 2f,
                content = {
                    Box(Modifier.padding(12.dp)) {
                        NockerlSessionChip(
                            session = NockerlSession("s", "Main", s, context = 0.4f, harness = harness),
                            selected = false,
                            onClick = {},
                        )
                    }
                },
            ) { colors ->
                val chip = onNode(hasClickAction()).fetchSemanticsNode().place
                // At 2x density, chip padding-start is 12dp = 24px, sign box is 20dp = 40px wide,
                // centered vertically on the 16dp text row (top padding 8dp = 16px, row center 16dp = 32px -> sign top 12px).
                val signLeft = (chip.left + 24f).toInt()
                val signTop = (chip.top + 12f).toInt()
                val bmp = screenshot()
                val logoPixels = countMatching(bmp, signLeft, signTop, 40, 40, LOGO_COLOR)
                val cyanPixels = countMatching(bmp, signLeft, signTop, 48, 40, colors.dotUnread)
                val yellowPixels = countMatching(bmp, signLeft, signTop, 40, 40, colors.statusWarning)
                val redPixels = countMatching(bmp, signLeft, signTop, 40, 40, colors.statusError)
                // Upper-right dot region (2dp = 4px beyond right edge of 40px box, at its top): x in [28..44], y in [0..16].
                val cornerCyan = countMatching(bmp, signLeft + 28, signTop, 16, 16, colors.dotUnread)

                when (s) {
                    WORKS -> {
                        assertTrue(
                            "WORKS draws 11dp un-tinted logo (expected ~484px at 2x, got $logoPixels)",
                            logoPixels in 380..540,
                        )
                        assertTrue("WORKS draws cyan turning ring around logo ($cyanPixels)", cyanPixels > 25)
                    }
                    RESTS -> {
                        assertTrue(
                            "RESTS draws 14dp un-tinted logo (expected ~784px at 2x, got $logoPixels)",
                            logoPixels in 700..840,
                        )
                        assertEquals("RESTS has no cyan dot or ring", 0, cyanPixels)
                    }
                    NEW -> {
                        assertTrue("NEW draws un-tinted logo ($logoPixels)", logoPixels > 500)
                        assertTrue("NEW draws 8dp cyan dot at upper-right corner ($cornerCyan)", cornerCyan > 120)
                    }
                    ASKS -> {
                        assertEquals("ASKS hides logo", 0, logoPixels)
                        assertTrue("ASKS draws yellow hand ($yellowPixels)", yellowPixels > 40)
                    }
                    FAILED -> {
                        assertEquals("FAILED hides logo", 0, logoPixels)
                        assertTrue("FAILED draws red x ($redPixels)", redPixels > 40)
                    }
                }
            }
        }
    }

    @Test
    fun `NEW cyan dot mirrors cleanly in RTL`() {
        val harness = NockerlHarness("Large", solidLogo)
        showInChat(
            mode = ThemeMode.DARK,
            density = 2f,
            content = {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    Box(Modifier.padding(12.dp)) {
                        NockerlSessionChip(
                            session = NockerlSession("s", "Main", NEW, context = 0.4f, harness = harness),
                            selected = false,
                            onClick = {},
                        )
                    }
                }
            },
        ) { colors ->
            val chip = onNode(hasClickAction()).fetchSemanticsNode().place
            // In RTL the sign sits at the right end of the chip: box is [chip.right - 24 - 40 .. chip.right - 24].
            val signLeft = (chip.right - 24f - 40f).toInt()
            val signTop = (chip.top + 12f).toInt()
            val bmp = screenshot()
            // TopEnd in RTL is upper-left, extending 2dp (4px) left past signLeft.
            val topLeftCyan = countMatching(bmp, signLeft - 4, signTop, 16, 16, colors.dotUnread)
            val topRightCyan = countMatching(bmp, signLeft + 28, signTop, 16, 16, colors.dotUnread)
            assertTrue("RTL dot sits at upper-left ($topLeftCyan)", topLeftCyan > 120)
            assertFalse("RTL dot is not at upper-right ($topRightCyan)", topRightCyan > 20)
        }
    }

    private fun countMatching(
        bmp: Bitmap,
        left: Int,
        top: Int,
        width: Int,
        height: Int,
        target: Color,
    ): Int {
        val tr = (target.red * 255f).toInt()
        val tg = (target.green * 255f).toInt()
        val tb = (target.blue * 255f).toInt()
        var count = 0
        val x0 = left.coerceIn(0, bmp.width)
        val y0 = top.coerceIn(0, bmp.height)
        val x1 = (left + width).coerceIn(0, bmp.width)
        val y1 = (top + height).coerceIn(0, bmp.height)
        for (y in y0 until y1) {
            for (x in x0 until x1) {
                val px = bmp.getPixel(x, y)
                val r = (px shr 16) and 0xFF
                val g = (px shr 8) and 0xFF
                val b = px and 0xFF
                if (abs(r - tr) <= 28 && abs(g - tg) <= 28 && abs(b - tb) <= 28) count++
            }
        }
        return count
    }

    private companion object {
        val LOGO_COLOR = Color(0xFFD946EF)
    }
}
