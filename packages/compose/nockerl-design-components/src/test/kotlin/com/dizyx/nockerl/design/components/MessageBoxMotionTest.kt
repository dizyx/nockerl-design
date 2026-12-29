package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test
import kotlin.math.abs

/** The message box has to open in the same way here and on the web. The numbers come from there. */
class MessageBoxMotionTest {
    @Test
    fun `the edge rises to the same heights as on the web`() {
        for ((isOpen, web) in mapOf(true to UP, false to DOWN)) {
            val heights = EdgeHeights(isOpen = !isOpen)
            val ours = atMoments({ heights.step(isOpen) }) { listOf(heights.tag.at, heights.left.at, heights.right.at) }
            assertEquals("$isOpen", web, ours)
        }
    }

    @Test
    fun `a row comes and goes as on the web`() {
        for ((to, web) in mapOf(1.0 to ROW_COMES, 0.0 to ROW_GOES)) {
            val row = Moving(1 - to)
            assertEquals("$to", web, atMoments({ row.step(to, if (to == 1.0) COMES else GOES) }) { row.at })
        }
    }

    @Test
    fun `the outline is the one of the web`() {
        for ((shape, web) in SHAPES) {
            val (ms, inset, down) = shape
            assertEquals("$shape", web, outline(opened(ms), SIZE, inset, down).asSvg())
        }
    }

    @Test
    fun `the sides of the peak are straight, from its corners to the shoulders`() {
        val isLine = outline(opened(110), SIZE, inset = 0.75).map { it is OutlinePiece.Line }
        assertEquals("line and corner, all the way around", setOf(listOf(true, false)), isLine.chunked(2).toSet())
    }

    @Test
    fun `a tag that stands on the edge is as high as the outline there`() {
        for (ms in listOf(0, 60, 110, 170, 250, 650)) {
            val heights = opened(ms)
            val pieces = outline(heights, SIZE, inset = 0.0)
            for (x in listOf(60.0, 150.0, 220.0, 283.0, 317.0)) {
                // Between the corners the outline is straight. One end of a side is where the piece before it ends.
                val side =
                    pieces.zipWithNext().single { (one, other) -> other is OutlinePiece.Line && x in one.x..other.x }
                val (from, to) = side
                val y = from.y + (to.y - from.y) * (x - from.x) / (to.x - from.x)
                assertEquals("$ms, at $x", y, -SIZE.lift * heights.at(x, SIZE), 0.01)
            }
        }
    }

    private fun opened(milliseconds: Int) =
        EdgeHeights(isOpen = false).also { heights -> repeat(milliseconds) { heights.step(isOpen = true) } }

    private fun <T> atMoments(
        step: () -> Unit,
        read: () -> T,
    ): List<T> {
        var now = 0
        return MOMENTS.map { moment ->
            while (now < moment) {
                step()
                now++
            }
            read()
        }
    }

    /** The outline in the words of an svg, as the web writes it. */
    private fun List<OutlinePiece>.asSvg(): String =
        mapIndexed { i, piece ->
            when (piece) {
                is OutlinePiece.Line -> "${if (i == 0) 'M' else 'L'}${piece.x.short()} ${piece.y.short()}"
                is OutlinePiece.Arc -> {
                    val radius = piece.radius.short()
                    "A$radius $radius 0 0 ${if (piece.clockwise) 1 else 0} ${piece.x.short()} ${piece.y.short()}"
                }
            }
        }.joinToString("") + "Z"

    /** With two digits at most, and halves go up, as `Math.round` of a browser does it. */
    private fun Double.short(): String {
        val rounded = Math.floor(this * 100 + 0.5) / 100
        if (rounded != Math.rint(rounded)) return rounded.toString()
        return abs(rounded.toLong()).let { if (rounded < 0) "-$it" else "$it" }
    }

    private companion object {
        val SIZE = BoxSize(width = 387.0, height = 62.0, lift = 142.0, tagLeft = 34.0, tagWidth = 130.0, above = 31.0)
        val MOMENTS = listOf(0, 50, 100, 160, 240, 350, 600)

        /** The tag, the left shoulder and the right one at each moment. */
        val UP =
            listOf(
                listOf(0.0, 0.0, 0.0),
                listOf(0.20976852084354833, 0.02466298874159488, 0.013542341946627824),
                listOf(0.526260045632377, 0.17370235370171458, 0.1095249110684257),
                listOf(0.7974895218820485, 0.4641447415315539, 0.33699978182177104),
                listOf(0.9580411543929107, 0.7870898045163592, 0.6597153627511422),
                listOf(1.0032634933582747, 0.9694098928545141, 0.9133510044233025),
                listOf(1.0003326643000467, 1.001280341071729, 1.0008916641129824),
            )
        val DOWN =
            listOf(
                listOf(1.0, 1.0, 1.0),
                listOf(0.9760674851931103, 0.7136195441679488, 0.7136195441679488),
                listOf(0.83153764566863, 0.36916676524260966, 0.36916676524260966),
                listOf(0.5502688337041983, 0.1376363052241098, 0.1376363052241098),
                listOf(0.2359157873482807, 0.029690950116110518, 0.029690950116110518),
                listOf(0.04954893333947169, 0.002438124656692141, 0.002438124656692141),
                listOf(0.0003393373124370768, -0.000014189597394929272, -0.000014189597394929272),
            )
        val ROW_COMES =
            listOf(
                0.0,
                0.2278911914600019,
                0.5471563209039264,
                0.803149321017386,
                0.9495235171505192,
                0.9958524150539644,
                1.0001467592686195,
            )
        val ROW_GOES =
            listOf(
                1.0,
                0.7203340995778799,
                0.38836725007124123,
                0.16031404221026113,
                0.044049734846917425,
                0.0067704350046209495,
                0.00008267273181971486,
            )

        /** After so many thousandths of a second, moved inwards and down by so much. */
        val SHAPES =
            mapOf(
                Triple(0, 0.75, 0.0) to
                    "M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 31A30.25 30.25 0 0 1 31 0.75L34 0.75L164 0.75" +
                    "L356 0.75A30.25 30.25 0 0 1 386.25 31L386.25 31A30.25 30.25 0 0 1 356 61.25Z",
                Triple(60, 0.5, 0.0) to
                    "M31 61.5A30.5 30.5 0 0 1 0.5 31L0.5 7.2A30.5 30.5 0 0 1 9.64 -14.57L31.96 -36.47" +
                    "A7 7 0 0 1 36.86 -38.48L163.22 -38.48A14 14 0 0 1 165.43 -38.3L360.82 -7.06" +
                    "A30.5 30.5 0 0 1 386.5 23.06L386.5 31A30.5 30.5 0 0 1 356 61.5Z",
                Triple(110, 0.75, 0.0) to
                    "M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 -21.3A30.25 30.25 0 0 1 5.56 -37.67" +
                    "L31.93 -78.67A7 7 0 0 1 37.82 -81.88L172.3 -81.88A14 14 0 0 1 176.27 -81.31" +
                    "L364.57 -25.67A30.25 30.25 0 0 1 386.25 3.34L386.25 31A30.25 30.25 0 0 1 356 61.25Z",
                Triple(170, 0.0, 3.0) to
                    "M31 65A31 31 0 0 1 0 34L0 -59.37A31 31 0 0 1 6.3 -78.1L31.9 -111.86" +
                    "A7 7 0 0 1 37.48 -114.63L223.44 -114.63A14 14 0 0 1 228.6 -113.65L367.41 -58.72" +
                    "A31 31 0 0 1 387 -29.89L387 34A31 31 0 0 1 356 65Z",
                Triple(250, 1.5, 1.0) to
                    "M31 61.5A29.5 29.5 0 0 1 1.5 32L1.5 -97.45A29.5 29.5 0 0 1 14.66 -122.01L32.24 -133.7" +
                    "A7 7 0 0 1 36.12 -134.88L308.22 -134.88A14 14 0 0 1 314.75 -133.26L369.77 -104.22" +
                    "A29.5 29.5 0 0 1 385.5 -78.13L385.5 32A29.5 29.5 0 0 1 356 61.5Z",
                Triple(650, 0.75, 0.0) to
                    "M31 61.25A30.25 30.25 0 0 1 0.75 31L0.75 -111.02A30.25 30.25 0 0 1 31.07 -141.27" +
                    "L33.99 -141.26L355.23 -141.26L355.9 -141.27A30.25 30.25 0 0 1 386.25 -111.02L386.25 31" +
                    "A30.25 30.25 0 0 1 356 61.25Z",
            )
    }
}
