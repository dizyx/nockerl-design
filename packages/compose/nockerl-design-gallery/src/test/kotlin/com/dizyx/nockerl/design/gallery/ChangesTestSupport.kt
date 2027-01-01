package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import com.dizyx.nockerl.design.components.NockerlChangedFile
import com.dizyx.nockerl.design.components.NockerlChangedFileState
import kotlin.math.abs

/** Shared fixtures and bitmap helpers for the `NockerlChanges` and changed-file tests. */
internal object ChangesFixtures {
    val SAMPLE: List<NockerlChangedFile> =
        listOf(
            NockerlChangedFile(
                path = "src/pump/Pump.tsx",
                added = 124,
                removed = 31,
                isWriting = true,
            ),
            NockerlChangedFile(
                path = "src/pump/lid.ts",
                added = 96,
                removed = 0,
                state = NockerlChangedFileState.NEW,
            ),
            NockerlChangedFile(
                path = "src/lamp.ts",
                added = 0,
                removed = 58,
                state = NockerlChangedFileState.GONE,
            ),
            NockerlChangedFile(
                path = "src/peak.ts",
                from = "src/line.ts",
                added = 2,
            ),
            NockerlChangedFile(path = "pictures/pump.png"),
        )

    val SIXTY: List<NockerlChangedFile> =
        List(60) { i -> NockerlChangedFile(path = "src/$i.ts", added = 1) }

    val FOUR: List<NockerlChangedFile> =
        listOf(
            NockerlChangedFile(path = "src/a.ts", added = 60, removed = 40),
            NockerlChangedFile(path = "src/b.ts", added = 25),
            NockerlChangedFile(path = "src/c.ts", removed = 4),
            NockerlChangedFile(path = "pump.png"),
        )

    val NEW_FILE = NockerlChangedFile(path = "src/new.ts", added = 9, state = NockerlChangedFileState.NEW)

    const val BEFORE = "one\ntwo\nthree\n"
    const val AFTER = "one\n2\nthree\nfour\n"
}

/** Whether a pixel looks like the brand cyan accent (high green & blue over red). */
internal fun isAccentCyan(pixel: Int): Boolean = Color(pixel).run { green - red > 0.2f && blue - red > 0.2f }

/** Highest cyan pixel inside [area] measured from the baseline [baseY], or 0 if none is above the line. */
internal fun Bitmap.cyanPeakHeight(
    area: Rect,
    baseY: Int,
): Int {
    val top = area.top.toInt().coerceAtLeast(0)
    val left = area.left.toInt().coerceAtLeast(0)
    val right = area.right.toInt().coerceAtMost(width)
    for (y in top until baseY.coerceAtMost(height)) {
        for (x in left until right) {
            if (isAccentCyan(getPixel(x, y))) return baseY - y
        }
    }
    return 0
}

/** Highest non-background pixel (cyan peak or gray mountain) inside [area] measured from [baseY], or 0 if none. */
internal fun Bitmap.drawnHeight(
    area: Rect,
    baseY: Int,
    bg: Int,
): Int {
    val top = area.top.toInt().coerceAtLeast(0)
    val left = area.left.toInt().coerceAtLeast(0)
    val right = area.right.toInt().coerceAtMost(width)
    val bgColor = Color(bg)
    for (y in top until (baseY - 2).coerceAtMost(height)) {
        for (x in left until right) {
            val c = Color(getPixel(x, y))
            val diff = maxOf(abs(c.red - bgColor.red), abs(c.green - bgColor.green), abs(c.blue - bgColor.blue))
            if (diff > 0.08f) return baseY - y
        }
    }
    return 0
}

/** Highest non-background, non-cyan pixel (gray mountain) inside [area] measured from [baseY], or 0 if none. */
internal fun Bitmap.mountainHeight(
    area: Rect,
    baseY: Int,
    bg: Int,
): Int {
    val top = area.top.toInt().coerceAtLeast(0)
    val left = area.left.toInt().coerceAtLeast(0)
    val right = area.right.toInt().coerceAtMost(width)
    val bgColor = Color(bg)
    for (y in top until (baseY - 2).coerceAtMost(height)) {
        for (x in left until right) {
            val p = getPixel(x, y)
            if (isAccentCyan(p)) continue
            val c = Color(p)
            val diff = maxOf(abs(c.red - bgColor.red), abs(c.green - bgColor.green), abs(c.blue - bgColor.blue))
            if (diff > 0.08f) return baseY - y
        }
    }
    return 0
}
