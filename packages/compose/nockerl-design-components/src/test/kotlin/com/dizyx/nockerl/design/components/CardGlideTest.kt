package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Unit tests for [CardGlide]: pairing rules, fade separation, mid-way reversal, delayed largeBody, and reduced motion. */
class CardGlideTest {
    private fun part(
        key: String,
        row: String = "",
        kind: GlideKind = GlideKind.WORD,
        x: Float = 0f,
        y: Float = 0f,
        w: Float = 40f,
        h: Float = 20f,
        size: Float = 14f,
        seen: Double = 1.0,
    ) = GlidePart(key, row, kind, x, y, w, h, size, seen = seen)

    @Test
    fun `pairs match same row first, then unmatched rows only`() {
        val before =
            listOf(
                WasPart(GlideId("word 41 %", "website", "a"), 1, part("word 41 %", "website", x = 100f, y = 40f)),
                WasPart(GlideId("word 41 %", "shop", "b"), 1, part("word 41 %", "shop", x = 100f, y = 80f)),
                WasPart(GlideId("word 18 GB", "oldRow", "c"), 1, part("word 18 GB", "oldRow", x = 150f, y = 120f)),
            )
        val tWeb = GlideId("word 41 %", "website", "a2")
        val tShop = GlideId("word 41 %", "shop", "b2")
        val tNew = GlideId("word 18 GB", "newRow", "c2")
        val now =
            listOf(
                tShop to part("word 41 %", "shop", x = 200f, y = 120f),
                tWeb to part("word 41 %", "website", x = 200f, y = 60f),
                tNew to part("word 18 GB", "newRow", x = 350f, y = 160f),
            )
        val pairs = pairGlideParts(now, before)
        assertEquals("website", pairs.getValue(tWeb).part.row)
        assertEquals("shop", pairs.getValue(tShop).part.row)
        assertEquals("oldRow", pairs.getValue(tNew).part.row)
    }

    @Test
    fun `old and new lists are never at full opacity at the same time`() {
        val glide = CardGlide()
        lives(glide) { passes ->
            seedLook(
                glide,
                "small",
                isLarge = false,
                listOf(
                    GlideId("word Old", "Old", "s") to part("word Old", "Old", y = 40f),
                ),
            )
            glide.switchTo(
                "large",
                isLarge = true,
                emptyList(),
                hasHeadBelowTitle = false,
                scrollOffset = 0,
                reducedMotion = false,
            )
            glide.liveLayer.parts[GlideId("word New", "New", "l")] = part("word New", "New", y = 40f)
            glide.ensurePaired()

            val oldLayer = glide.outgoing.single()
            var sawOldGone = false
            var sawNewFull = false
            for (ms in 0..420) {
                val oldAlpha = smoothRise(oldLayer.seen)
                val newAlpha = smoothRise(glide.liveLayer.seen)
                assertTrue(
                    "at ${ms}ms old=$oldAlpha and new=$newAlpha overlap too much",
                    !(oldAlpha > 0.05f && newAlpha > 0.05f),
                )
                if (ms < CardGlide.WAITS_MS) {
                    assertEquals("new waits a third of the way (${ms}ms)", 0f, newAlpha, 0.001f)
                }
                if (ms >= CardGlide.GOES_MS) {
                    assertEquals("old is gone by 130ms (${ms}ms)", 0f, oldAlpha, 0.001f)
                    sawOldGone = true
                }
                if (newAlpha >= 0.999f) sawNewFull = true
                passes(1)
            }
            assertTrue(sawOldGone)
            assertTrue(sawNewFull)
            passes(200)
            assertFalse(glide.isGliding)
            assertTrue(glide.outgoing.isEmpty())
        }
    }

    @Test
    fun `turning around mid-way glides from the exact current position without a jump`() {
        val glide = CardGlide()
        lives(glide) { passes ->
            val smallToken = GlideId("word Errors", "Errors", "0")
            val largeToken = GlideId("word Errors", "Errors", "0")
            seedLook(
                glide,
                "small",
                isLarge = false,
                listOf(
                    smallToken to part("word Errors", "Errors", x = 16f, y = 40f),
                ),
            )
            glide.switchTo(
                "large",
                isLarge = true,
                emptyList(),
                hasHeadBelowTitle = false,
                scrollOffset = 0,
                reducedMotion = false,
            )
            glide.liveLayer.parts[largeToken] = part("word Errors", "Errors", x = 16f, y = 240f)
            glide.ensurePaired()

            passes(80)
            val active = glide.glides.getValue(largeToken)
            val midY = glide.onItsWay(active.from.y, active.to.y)
            assertTrue("has moved partway: $midY", midY in 60f..220f)
            val oldSeenAtTurn = glide.outgoing.single().seen
            assertTrue("old look still partly visible at 80ms: $oldSeenAtTurn", oldSeenAtTurn in 0.2..0.6)

            // Turn around back to small!
            glide.switchTo(
                "small",
                isLarge = false,
                emptyList(),
                hasHeadBelowTitle = false,
                scrollOffset = 0,
                reducedMotion = false,
            )
            glide.liveLayer.parts[smallToken] = part("word Errors", "Errors", x = 16f, y = 40f)
            glide.ensurePaired()

            val reversed = glide.glides.getValue(smallToken)
            assertEquals("starts from exact visual Y with zero jump", midY, reversed.from.y, 0.01f)
            assertEquals("resumes returning layer without waiting", 0, glide.liveLayer.waits)
            assertEquals("resumes returning layer from its current opacity", oldSeenAtTurn, glide.liveLayer.seen, 0.01)

            passes(600)
            assertFalse(glide.isGliding)
            assertEquals(1.0, glide.liveLayer.seen, 0.0)
        }
    }

    @Test
    fun `delayed largeBody glides smoothly from the current size without a jump`() {
        val glide = CardGlide()
        lives(glide) { passes ->
            val graph = GlideId("marks Errors", "", "marks:0")
            seedLook(
                glide,
                "small",
                isLarge = false,
                listOf(graph to part("marks Errors", "", GlideKind.DRAWN, x = 16f, y = 100f, w = 168f, h = 88f)),
            )
            glide.switchTo(
                "larger, with the small body",
                isLarge = true,
                emptyList(),
                hasHeadBelowTitle = true,
                scrollOffset = 0,
                reducedMotion = false,
            )
            glide.liveLayer.parts[graph] =
                part("marks Errors", "", GlideKind.DRAWN, x = 16f, y = 100f, w = 380f, h = 300f)
            glide.ensurePaired()

            passes(100)
            val beforeArrive = glide.glides.getValue(graph)
            val midW = glide.onItsWay(beforeArrive.from.width, beforeArrive.to.width)
            val midH = glide.onItsWay(beforeArrive.from.height, beforeArrive.to.height)

            // Large body arrives mid-growth: graph height becomes 92px and rows appear below.
            glide.switchTo(
                "large",
                isLarge = true,
                emptyList(),
                hasHeadBelowTitle = true,
                scrollOffset = 0,
                reducedMotion = false,
            )
            glide.liveLayer.parts[graph] =
                part("marks Errors", "", GlideKind.DRAWN, x = 16f, y = 100f, w = 380f, h = 92f)
            glide.liveLayer.parts[GlideId("word Shop", "Shop", "rows:0")] = part("word Shop", "Shop", x = 16f, y = 220f)
            glide.ensurePaired()

            val afterArrive = glide.glides.getValue(graph)
            assertEquals("graph width continues smoothly", midW, afterArrive.from.width, 0.01f)
            assertEquals("graph height continues smoothly", midH, afterArrive.from.height, 0.01f)
            assertEquals("new row waits a third of the way", CardGlide.WAITS_MS, glide.liveLayer.waits)
            passes(600)
            assertFalse(glide.isGliding)
        }
    }

    @Test
    fun `reduced motion settles immediately with no ghost layers`() {
        val glide = CardGlide()
        seedLook(glide, "small", isLarge = false, listOf(GlideId("word A", "A", "0") to part("word A", "A")))
        glide.switchTo(
            "large",
            isLarge = true,
            emptyList(),
            hasHeadBelowTitle = false,
            scrollOffset = 0,
            reducedMotion = true,
        )
        assertFalse(glide.isGliding)
        assertTrue(glide.outgoing.isEmpty())
        assertEquals(1.0, glide.liveLayer.seen, 0.0)
    }

    private fun seedLook(
        glide: CardGlide,
        name: String,
        isLarge: Boolean,
        parts: List<Pair<GlideId, GlidePart>>,
    ) {
        glide.liveBodySize = IntSize(168, 116)
        glide.liveBodyTop = 72
        glide.switchTo(name, isLarge, emptyList(), hasHeadBelowTitle = false, scrollOffset = 0, reducedMotion = true)
        for ((token, p) in parts) glide.liveLayer.parts[token] = p
    }

    private fun lives(
        glide: CardGlide,
        does: suspend (passes: suspend (milliseconds: Int) -> Unit) -> Unit,
    ) = runBlocking {
        val clock = BroadcastFrameClock()
        val job = launch(clock) { glide.live() }
        var now = 0L
        does { ms ->
            repeat(ms) {
                Snapshot.sendApplyNotifications()
                yield()
                now += 1_000_000L
                clock.sendFrame(now)
                yield()
            }
        }
        job.cancel()
    }
}
