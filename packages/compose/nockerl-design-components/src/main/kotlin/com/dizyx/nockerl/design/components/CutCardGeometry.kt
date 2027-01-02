package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.atan
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Own width at which [NockerlCutCard] switches from stacked to side-by-side. */
internal val CUT_AT_THE_SIDE = 980.dp

/** Slant angle everywhere, 3 degrees in radians. */
internal const val CUT_ANGLE_RAD = 3.0 * PI / 180.0

/** Minimum height when parts stand beside each other. */
internal val CUT_BESIDE_HIGH = 500.dp

/** Minimum head height when stacked, and when side-by-side. */
internal val CUT_HEAD_STACK = 96.dp
internal val CUT_HEAD_BESIDE = 108.dp

/** Minimum closed strip height (plus cut) when stacked. */
internal val CUT_LEAST_STACK = 74.dp

/** Closed strip width when side-by-side and another part is open. */
internal val CUT_CLOSED_BESIDE = 104.dp

/** Breathing room below open content when side-by-side. */
internal val CUT_BOTTOM_BESIDE = 34.dp

/** Sign box size (48dp). */
internal val CUT_SIGN_SIZE = 48.dp

/** Same springs as `cutCardMotion.ts` on the web. */
internal val CUT_GOES = Pull(260.0, 1.0)
internal val CUT_TURNS = Pull(205.0, 0.55)
internal val CUT_LAYS = Pull(172.0, 0.82)

internal const val CUT_SIGN_DELAY_MS = 60
internal const val CUT_COMES_WAIT_MS = 120
internal const val CUT_COMES_MS = 360.0
internal const val CUT_GOES_MS = 200.0

/**
 * Target anchor placement of one strip's name and sign in strip-local pixels and degrees.
 *
 * `(wx, wy)` is the name's transform-origin anchor (left-center in LTR, right-center in RTL), so it
 * stays centered even when a heading wraps to two lines. `(sx, sy)` is the center of the 48dp sign.
 */
internal data class CutHeadPose(
    val wx: Double,
    val wy: Double,
    val wrDeg: Double,
    val sx: Double,
    val sy: Double,
    val srDeg: Double,
)

/** Closed and open strip widths in side-by-side mode. */
internal data class CutBesideWidths(
    val closedW: Float,
    val openW: Float,
)

internal fun cutCardBesideWidths(
    count: Int,
    wide: Float,
    overlap: Float,
    density: Float,
): CutBesideWidths {
    if (count <= 0) return CutBesideWidths(0f, 0f)
    val most = wide + (count - 1) * overlap
    val closedCount = count - 1
    val closedWanted = CUT_CLOSED_BESIDE.value * density
    val minOpen = 200f * density
    val closedW =
        if (closedCount > 0) {
            min(closedWanted, max(64f * density, (most - minOpen) / closedCount))
        } else {
            most
        }
    val openW = max(minOpen, most - closedCount * closedW)
    return CutBesideWidths(closedW, openW)
}

/**
 * Maximum width in pixels available to a strip's name at its resting size (`sizeTo`), so names
 * never temporarily wrap to two lines while a narrow strip animates open beside others.
 */
internal fun cutCardNameMaxWidthPx(
    isBeside: Boolean,
    isOpen: Boolean,
    cardWidePx: Float,
    targetStripWPx: Float,
    targetCardHighPx: Float,
    cutPx: Float,
    density: Float,
): Int {
    val signPx = CUT_SIGN_SIZE.value * density
    val raw =
        if (isBeside) {
            if (isOpen) {
                targetStripWPx - 2f * cutPx - (18f + 42f + 16f) * density - signPx * 0.5f
            } else {
                max(CUT_BESIDE_HIGH.value * density, targetCardHighPx) - 124f * density
            }
        } else {
            cardWidePx - 104f * density
        }
    val floorPx = (if (isBeside) 120f else 80f) * density
    return max(floorPx, raw).roundToInt().coerceAtLeast(1)
}

/** How wide the card is on a phone. The name of an open part has the right distance to the line above it there. */
private val CUT_ON_A_PHONE = 419.dp

/**
 * By how many pixels the head of an open part is lower than on a phone, so that its name keeps the distance to the line above
 * it. The wider the card, the further that line comes down at the side of the name. The first part has a straight edge above
 * it, and parts beside each other have their lines at the sides.
 */
internal fun cutCardHeadLowerPx(
    index: Int,
    cutPx: Float,
    isBeside: Boolean,
    density: Float,
): Float =
    if (isBeside || index == 0) {
        0f
    } else {
        max(0f, cutPx - slantedCutPx(CUT_ANGLE_RAD, CUT_ON_A_PHONE.value * density))
    }

/** Computes the exact target head pose for one strip, matching `headPose` on the web. */
internal fun cutCardHeadPose(
    index: Int,
    count: Int,
    isBeside: Boolean,
    isOpen: Boolean,
    isRtl: Boolean,
    wide: Float,
    high: Float,
    stripSize: Float,
    cut: Float,
    headHigh: Float,
    density: Float,
): CutHeadPose {
    val isFirst = index == 0
    val isLast = index == count - 1
    val radToDeg = 180.0 / PI

    if (isBeside) {
        val headY = headHigh * 0.5 + 2.0 * density
        if (isOpen) {
            val padStart = cut + 18.0 * density
            val padSign = cut + 42.0 * density
            val wx = if (isRtl) stripSize - padStart else padStart
            val sx = if (isRtl) padSign else stripSize - padSign
            return CutHeadPose(wx, headY, 0.0, sx, headY, 0.0)
        }
        val safeH = max(1f, high).toDouble()
        val leanDeg = atan(cut / safeH) * radToDeg

        fun middle(y: Double): Double {
            val left = if (isFirst) 0.0 else cut * (1.0 - y / safeH)
            val right = if (isLast) stripSize.toDouble() else stripSize - (cut * y) / safeH
            return (left + right) * 0.5
        }

        val baseY = safeH - 28.0 * density
        val signY = 56.0 * density
        val midWord = middle(baseY)
        val midSign = middle(signY)
        return if (isRtl) {
            CutHeadPose(
                wx = stripSize - midWord,
                wy = baseY,
                wrDeg = 90.0 - leanDeg,
                sx = stripSize - midSign,
                sy = signY,
                srDeg = -leanDeg,
            )
        } else {
            CutHeadPose(
                wx = midWord,
                wy = baseY,
                wrDeg = leanDeg - 90.0,
                sx = midSign,
                sy = signY,
                srDeg = leanDeg,
            )
        }
    }

    val padName = 20.0 * density
    val padSign = 44.0 * density
    if (isOpen) {
        val headY = (headHigh + cutCardHeadLowerPx(index, cut, isBeside, density)) * 0.5 + 3.0 * density
        val wx = if (isRtl) wide - padName else padName
        val sx = if (isRtl) padSign else wide - padSign
        return CutHeadPose(wx, headY, 0.0, sx, headY, 0.0)
    }

    val quarter =
        when {
            isFirst && isLast -> 0.0
            isFirst -> -cut * 0.25
            isLast -> cut * 0.25
            else -> 0.0
        }
    val middle = stripSize * 0.5 + quarter
    val safeW = max(1f, wide).toDouble()
    val slope = cut / safeW
    val angleDeg = atan(slope) * radToDeg
    val wordY = middle + (safeW * 0.5 - padName) * slope
    val signY = middle - (safeW * 0.5 - padSign) * slope
    return if (isRtl) {
        CutHeadPose(
            wx = safeW - padName,
            wy = wordY,
            wrDeg = angleDeg,
            sx = padSign,
            sy = signY,
            srDeg = angleDeg,
        )
    } else {
        CutHeadPose(
            wx = padName,
            wy = wordY,
            wrDeg = -angleDeg,
            sx = safeW - padSign,
            sy = signY,
            srDeg = -angleDeg,
        )
    }
}

/** Pure strip size calculation for stacked and side-by-side layouts. */
internal data class CutCardTargets(
    val cut: Float,
    val cardHigh: Float,
    val sizes: FloatArray,
)

internal fun cutCardStripSizes(
    count: Int,
    openIndex: Int,
    isBeside: Boolean,
    wide: Float,
    roomHigh: Float,
    openContentHigh: Float,
    headHigh: Float,
    leastStackPerStrip: FloatArray,
    density: Float,
): CutCardTargets {
    if (count == 0) return CutCardTargets(0f, 0f, FloatArray(0))
    val gapPx = STRIP_GAP.value * density
    val cut = slantedCutPx(CUT_ANGLE_RAD, if (isBeside) CUT_BESIDE_HIGH.value * density else max(1f, wide))
    val overlap = max(0f, cut - gapPx)

    if (isBeside) {
        val (closedW, openW) = cutCardBesideWidths(count, wide, overlap, density)
        val equalW = (wide + (count - 1) * overlap) / count
        val minH = CUT_BESIDE_HIGH.value * density
        val openH = if (openIndex >= 0) headHigh + openContentHigh + CUT_BOTTOM_BESIDE.value * density else 0f
        val cardHigh = max(minH, openH)
        val sizes =
            FloatArray(count) { i ->
                when {
                    openIndex < 0 -> equalW
                    i == openIndex -> openW
                    else -> closedW
                }
            }
        return CutCardTargets(cut, cardHigh, sizes)
    }

    val openH = if (openIndex >= 0) headHigh + openContentHigh + cut else 0f
    val most = max(0f, roomHigh) + (count - 1) * overlap
    val mins = FloatArray(count) { i -> if (i == openIndex) openH else leastStackPerStrip[i] + cut }
    val sizes = FloatArray(count)
    val locked = BooleanArray(count) { it == openIndex }
    var remaining = most - openH
    var freeCount = count - if (openIndex >= 0) 1 else 0
    while (freeCount > 0) {
        val share = remaining / freeCount
        var lockedAny = false
        for (i in 0 until count) {
            if (!locked[i] && mins[i] >= share) {
                sizes[i] = mins[i]
                locked[i] = true
                remaining -= mins[i]
                freeCount--
                lockedAny = true
            }
        }
        if (!lockedAny) {
            for (i in 0 until count) {
                if (!locked[i]) sizes[i] = share
            }
            break
        }
    }
    if (openIndex >= 0) sizes[openIndex] = openH
    val cardHigh = sizes.sum() - (count - 1) * overlap
    return CutCardTargets(cut, cardHigh, sizes)
}

/** Exact integer height of a planned card, matching the cursor loop used in placement. */
internal fun cutCardMeasuredHeightPx(
    isBeside: Boolean,
    sizes: FloatArray,
    cardHigh: Float,
    overlapPx: Float,
    minBesidePx: Int,
): Int {
    if (sizes.isEmpty()) return 0
    if (isBeside) return cardHigh.roundToInt().coerceAtLeast(minBesidePx)
    var cursor = 0f
    var lastEnd = 0
    for (i in sizes.indices) {
        val y = cursor.roundToInt()
        val h = sizes[i].roundToInt().coerceAtLeast(1)
        lastEnd = y + h
        cursor += sizes[i] - overlapPx
    }
    return lastEnd
}

/** Computes the target scroll offset keeping the opened part's head and as much content as fits in view. */
internal fun cutCardScrollGoal(
    plan: CutCardPlan,
    cardTopY: Int,
    padBottom: Int,
    viewportH: Int,
    currentScroll: Float,
    density: Float,
): Float {
    var cursor = 0f
    var openTop = cardTopY.toFloat()
    var openBottom = openTop
    var totalCardH = 0
    for (i in plan.sizes.indices) {
        val y = cursor.roundToInt()
        val h = plan.sizes[i].roundToInt().coerceAtLeast(1)
        if (i == plan.openIndex) {
            openTop = (cardTopY + y).toFloat()
            openBottom = (cardTopY + y + h).toFloat()
        }
        totalCardH = y + h
        cursor += plan.sizes[i] - plan.overlapPx
    }
    val targetMaxScroll = (cardTopY + totalCardH + padBottom - viewportH).coerceAtLeast(0).toFloat()
    val around = 16f * density
    val seenBottom = currentScroll + viewportH
    val above = openTop - around - currentScroll
    val below = openBottom + around - seenBottom
    val by = if (above < 0f) above else min(above, max(0f, below))
    return (currentScroll + by).coerceIn(0f, targetMaxScroll)
}
