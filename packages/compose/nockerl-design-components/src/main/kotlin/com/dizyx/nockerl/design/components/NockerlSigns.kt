package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

/*
 * The small signs that stand beside a word, as thin lines, the same ones as on the web. Material's
 * own set has only some of them, and those are solid.
 *
 * Lucide: check, triangle-alert, circle-alert, square, clock, x, hand, ban, brain, chevron-down.
 */

/** Done, or arrived. */
internal val CheckSign: ImageVector = sign("Check", "M20 6 9 17l-5-5")

/** Not certain. */
internal val TriangleSign: ImageVector =
    sign(
        "Triangle",
        "m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3M12 9v4M12 17h.01",
    )

/** Went wrong. */
internal val AlertSign: ImageVector = sign("Alert", "M12 8v4M12 16h.01M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0Z")

/** Stopped by somebody. */
internal val SquareSign: ImageVector =
    sign("Square", "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z")

/** It is not its turn yet. */
internal val ClockSign: ImageVector = sign("Clock", "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 6v6l4 2")

/** It failed. */
internal val CrossSign: ImageVector = sign("Cross", "M18 6 6 18M6 6l12 12")

/** It waits for an answer. */
internal val HandSign: ImageVector =
    sign(
        "Hand",
        "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6" +
            "a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
    )

/** Nobody allowed it. */
internal val BanSign: ImageVector = sign("Ban", "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM4.9 4.9 19.1 19.1")

/** It thinks. */
internal val BrainSign: ImageVector =
    sign(
        "Brain",
        "M12 18V5M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4M17.7 6.3A3 3 0 1 0 12 5a3 3 0 1 0-5.7 1.3" +
            "M18 5.1a4 4 0 0 1 2.5 5.8M18 18a4 4 0 0 0 2-7.5M20 17.5a4 4 0 1 1-8 .5 4 4 0 1 1-8-.5" +
            "M6 18a4 4 0 0 1-2-7.5M6 5.1a4 4 0 0 0-2.5 5.8",
    )

/** Opens something below it. */
internal val ChevronSign: ImageVector = sign("Chevron", "m6 9 6 6 6-6")

/** A line of 2 in a box of 24. It has no color of its own: `Icon` gives it one. */
private fun sign(
    name: String,
    path: String,
): ImageVector =
    ImageVector
        .Builder(name = name, defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
        .addPath(
            pathData = PathParser().parsePathString(path).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
