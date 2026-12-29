package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.isRoot
import com.dizyx.nockerl.design.components.NockerlPhoto
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.RoborazziOptions
import com.github.takahirom.roborazzi.RoborazziTaskType
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File
import kotlin.math.abs

/** Photos for the tests. Each has a color of its own, so one row of a picture says where each of them is. */
internal object Photos {
    val PHONE = 390 to 844
    val WINDOW = 1280 to 800

    /** The same ten as in the table of the places: seven of a phone, and three of a window. */
    val TEN = listOf(PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE)

    fun color(index: Int): Color =
        Color(
            red = 40 + 20 * index,
            green = 255 - 24 * index,
            blue =
                if (index % 2 ==
                    0
                ) {
                    20
                } else {
                    230
                },
        )

    fun of(
        sizes: List<Pair<Int, Int>>,
        change: (NockerlPhoto) -> NockerlPhoto = { it },
    ): List<NockerlPhoto> =
        sizes.mapIndexed { i, (width, height) ->
            val photo =
                NockerlPhoto(id = "$i", contentDescription = "Photo $i", width = width, height = height) {
                    Spacer(Modifier.fillMaxSize().background(color(i)))
                }
            change(photo)
        }

    /** Which photo has this color, or `null` for everything else. */
    fun indexOf(color: Int): Int? {
        val seen = Color(color)
        return (0..9).firstOrNull { i ->
            val own = color(i)
            listOf(own.red - seen.red, own.green - seen.green, own.blue - seen.blue).all { abs(it) < 0.01f }
        }
    }
}

/** Where the color of each photo begins and ends in one row of a picture. */
internal fun Bitmap.photosAt(y: Float): Map<Int, ClosedFloatingPointRange<Float>> {
    val row = colors(Rect(0f, y, width.toFloat(), y + 1)).map(Photos::indexOf)
    return row.indices
        .filter { row[it] != null }
        .groupBy { row[it]!! }
        .mapValues { (_, at) -> at.first().toFloat()..at.last() + 1f }
}

/** The same for one column. */
internal fun Bitmap.photosDown(x: Float): Map<Int, ClosedFloatingPointRange<Float>> {
    val column = colors(Rect(x, 0f, x + 1, height.toFloat())).map(Photos::indexOf)
    return column.indices
        .filter { column[it] != null }
        .groupBy { column[it]!! }
        .mapValues { (_, at) -> at.first().toFloat()..at.last() + 1f }
}

/** A picture of one window: 0 is the app, and 1 is what lies above it. Where one sees the app, that is transparent. */
@OptIn(ExperimentalTestApi::class, ExperimentalRoborazziApi::class)
internal fun ComposeUiTest.window(index: Int): Bitmap {
    val file = File.createTempFile("window", ".png")
    val options = RoborazziOptions(taskType = RoborazziTaskType.Record)
    onAllNodes(isRoot())[index].captureRoboImage(file.path, roborazziOptions = options)
    return BitmapFactory.decodeFile(file.path).also { file.delete() }
}

/** How many windows there are: 1 for the app, and 2 with something above it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.windows(): Int = onAllNodes(isRoot()).fetchSemanticsNodes().size
