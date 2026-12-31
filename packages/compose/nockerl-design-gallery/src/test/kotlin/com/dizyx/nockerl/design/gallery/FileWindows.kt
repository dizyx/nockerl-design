package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import org.junit.Assert.assertTrue
import kotlin.math.abs

/** Where the cyan edge around the window is. It is only there as long as it moves. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.edges(): Rect? {
    if (windows() < 2) return null
    val picture = screen()
    val inks = List(picture.height) { y -> picture.colors(Rect(0f, y.toFloat(), picture.width.toFloat(), y + 1f)) }
    // A line across is much longer than anything else in cyan.
    val rows = inks.indices.filter { y -> inks[y].count(::isCyan) > 80 }
    val (top, bottom) = (rows.firstOrNull() ?: return null) to rows.last()
    val across = inks[top].indices.filter { isCyan(inks[top][it]) }
    return Rect(across.first() - 8f, top.toFloat(), across.last() + 9f, bottom + 1f)
}

/** Also when the line lies between two pixels, or is almost gone. */
private fun isCyan(ink: Int) = Color(ink).run { green - red > 0.25f && blue - red > 0.25f }

/** Both corners are no more than [close] pixels away from where they should be. */
internal fun assertNear(
    what: String,
    expected: Rect,
    seen: Rect,
    close: Float,
) {
    val corners = listOf(expected.topLeft - seen.topLeft, expected.bottomRight - seen.bottomRight)
    assertTrue("$what: $expected, $seen", corners.all { abs(it.x) <= close && abs(it.y) <= close })
}
