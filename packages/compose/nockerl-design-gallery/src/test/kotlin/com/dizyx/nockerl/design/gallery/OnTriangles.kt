package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlLightColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.RoborazziOptions
import com.github.takahirom.roborazzi.RoborazziTaskType
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File

/**
 * The places in [page] where something looks another way on the triangles, although something solid is below it. So
 * whatever is solid there has forgotten to say it to the parts in it.
 *
 * [page] is drawn twice, once as if it stood on the triangles. Whatever differs has to have the ground of the page
 * around it. In the light theme a field, a button and a label all look another way there.
 */
internal fun forgetful(page: @Composable () -> Unit): List<Rect> {
    val there = drawn(isOnTriangles = true, page)
    val elsewhere = drawn(isOnTriangles = false, page)
    if (there.width != elsewhere.width || there.height != elsewhere.height) {
        return listOf(Rect(0f, 0f, there.width.toFloat(), there.height.toFloat()))
    }
    return differences(there, elsewhere).filterNot { elsewhere.isOnPage(it) }
}

@OptIn(ExperimentalRoborazziApi::class)
private fun drawn(
    isOnTriangles: Boolean,
    page: @Composable () -> Unit,
): Bitmap {
    val file = File.createTempFile("page", ".png")
    captureRoboImage(file.path, roborazziOptions = RoborazziOptions(taskType = RoborazziTaskType.Record)) {
        NockerlTheme(mode = ThemeMode.LIGHT) {
            CompositionLocalProvider(LocalNockerlOnTriangles provides isOnTriangles, content = page)
        }
    }
    return BitmapFactory.decodeFile(file.path).also { file.delete() }
}

private val Pages = NockerlLightColors.run { setOf(canvas.toArgb(), chatBg.toArgb()) }

/** So far outside of a part one looks for what is below it. That is behind its edge, and before the next part. */
private const val OUTSIDE = 4

/** Whether most of what is around [part] is the ground of the page. */
private fun Bitmap.isOnPage(part: Rect): Boolean {
    val (left, right) = part.left.toInt() - OUTSIDE to part.right.toInt() + OUTSIDE - 1
    val (top, bottom) = part.top.toInt() - OUTSIDE to part.bottom.toInt() + OUTSIDE - 1
    val beside = (top..bottom).flatMap { listOf(left to it, right to it) }
    val above = (left..right).flatMap { listOf(it to top, it to bottom) }
    val around = (beside + above).filter { (x, y) -> x in 0 until width && y in 0 until height }
    return around.count { (x, y) -> getPixel(x, y) in Pages } * 2 >= around.size
}

/** The areas in which two pictures differ. What is only a gap of a few pixels belongs together. */
private fun differences(
    one: Bitmap,
    other: Bitmap,
): List<Rect> {
    val wide = one.width
    val (ours, theirs) = one.colors() to other.colors()
    val left = BooleanArray(ours.size) { ours[it] != theirs[it] }
    val areas = mutableListOf<Rect>()
    for (start in left.indices) {
        if (!left[start]) continue
        var area = Rect(start % wide.toFloat(), (start / wide).toFloat(), start % wide + 1f, start / wide + 1f)
        val next = ArrayDeque(listOf(start))
        left[start] = false
        while (next.isNotEmpty()) {
            val at = next.removeLast()
            val (x, y) = at % wide to at / wide
            area = area.around(x, y)
            for (down in maxOf(0, y - GAP)..minOf(one.height - 1, y + GAP)) {
                for (beside in maxOf(0, x - GAP)..minOf(wide - 1, x + GAP)) {
                    val near = down * wide + beside
                    if (left[near]) {
                        left[near] = false
                        next += near
                    }
                }
            }
        }
        areas += area
    }
    return areas
}

private const val GAP = 2

private fun Rect.around(
    x: Int,
    y: Int,
) = Rect(minOf(left, x.toFloat()), minOf(top, y.toFloat()), maxOf(right, x + 1f), maxOf(bottom, y + 1f))
