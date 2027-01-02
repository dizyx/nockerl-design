package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.max
import kotlin.math.min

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
 * is independent of text width and height and stays centered even when a heading wraps to two lines.
 * `(sx, sy)` is the center of the 48dp sign.
 */
internal data class CutHeadPose(
    val wx: Double,
    val wy: Double,
    val wrDeg: Double,
    val sx: Double,
    val sy: Double,
    val srDeg: Double,
)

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
        val leanRad = atan(cut / safeH)
        val leanDeg = leanRad * radToDeg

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

    val headY = headHigh * 0.5 + 3.0 * density
    val padName = 20.0 * density
    val padSign = 44.0 * density
    if (isOpen) {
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
        val equalW = most / count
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
    val closedCount = if (openIndex >= 0) count - 1 else count
    val baseShare =
        if (closedCount > 0) {
            (most - openH) / closedCount
        } else {
            0f
        }
    val sizes =
        FloatArray(count) { i ->
            if (i == openIndex) {
                openH
            } else {
                max(leastStackPerStrip[i] + cut, baseShare)
            }
        }
    val cardHigh = sizes.sum() - (count - 1) * overlap
    return CutCardTargets(cut, cardHigh, sizes)
}

/** Live spring state for one strip inside [CutCardClock]. */
internal class CutStripMotion(
    size: Double,
    pose: CutHeadPose,
    var isOpen: Boolean,
) {
    val size = Moving(size)
    val wx = Moving(pose.wx)
    val wy = Moving(pose.wy)
    val wrDeg = Moving(pose.wrDeg)
    val sx = Moving(pose.sx)
    val sy = Moving(pose.sy)
    val srDeg = Moving(pose.srDeg)
    var signWait = 0
    var content = if (isOpen) 1.0 else 0.0
    var contentWait = 0
    var hasContent = isOpen
    var sizeTo = size
    var poseTo = pose

    fun snap(
        size: Double,
        pose: CutHeadPose,
        open: Boolean,
    ) {
        isOpen = open
        hasContent = open
        sizeTo = size
        poseTo = pose
        this.size.rest(size)
        wx.rest(pose.wx)
        wy.rest(pose.wy)
        wrDeg.rest(pose.wrDeg)
        sx.rest(pose.sx)
        sy.rest(pose.sy)
        srDeg.rest(pose.srDeg)
        signWait = 0
        contentWait = 0
        content = if (open) 1.0 else 0.0
    }

    fun step(isBeside: Boolean) {
        val posPull = if (isBeside) CUT_LAYS else CUT_GOES
        val rotPull = if (isBeside) CUT_LAYS else CUT_TURNS
        size.step(sizeTo, CUT_GOES)
        wx.step(poseTo.wx, posPull)
        wy.step(poseTo.wy, posPull)
        wrDeg.step(poseTo.wrDeg, rotPull)
        sx.step(poseTo.sx, posPull)
        sy.step(poseTo.sy, posPull)
        if (signWait > 0) signWait-- else srDeg.step(poseTo.srDeg, rotPull)

        if (isOpen) {
            if (contentWait > 0) contentWait-- else content = min(1.0, content + 1.0 / CUT_COMES_MS)
        } else if (hasContent) {
            content = max(0.0, content - 1.0 / CUT_GOES_MS)
        }
    }

    fun isStill(): Boolean {
        val contentDone = if (isOpen) content >= 1.0 else !hasContent || content <= 0.0
        return signWait == 0 &&
            contentDone &&
            size.isStill(sizeTo, close = 0.25) &&
            wx.isStill(poseTo.wx, close = 0.25) &&
            wy.isStill(poseTo.wy, close = 0.25) &&
            wrDeg.isStill(poseTo.wrDeg, close = 0.12) &&
            sx.isStill(poseTo.sx, close = 0.25) &&
            sy.isStill(poseTo.sy, close = 0.25) &&
            srDeg.isStill(poseTo.srDeg, close = 0.12)
    }

    fun rest() {
        snap(sizeTo, poseTo, isOpen)
    }

    val contentAlpha: Float get() = smoothRise(content)
}

/** Shared layout state for hit testing and drawing in [NockerlCutCard]. */
internal class CutCardLayoutState(
    count: Int,
) {
    var stripRects: Array<Rect> = Array(count) { Rect.Zero }
    var headHeights: FloatArray = FloatArray(count)
    var isBeside: Boolean = false
    var isRtl: Boolean = false
    var cutPx: Float = 0f
    var openIndex: Int = -1

    fun ensureSize(count: Int) {
        if (stripRects.size != count) {
            stripRects = Array(count) { Rect.Zero }
            headHeights = FloatArray(count)
        }
    }
}

/** Drives all strip springs and content fades on a single [SpringClock] without recomposition per frame. */
@Stable
internal class CutCardClock : SpringClock(moves = false) {
    val strips = LinkedHashMap<String, CutStripMotion>()
    val cardHigh = Moving(0.0)
    var cardHighTo = 0.0
    var isBeside = false
    var initialized = false
    var lastOpenId: String? = null
    val isAnimating: Boolean get() = moves

    fun motionFor(
        id: String,
        size: Double,
        pose: CutHeadPose,
        isOpen: Boolean,
    ): CutStripMotion = strips.getOrPut(id) { CutStripMotion(size, pose, isOpen) }

    fun retarget(
        ids: List<String>,
        sizes: FloatArray,
        poses: List<CutHeadPose>,
        openId: String?,
        closingIds: Set<String>,
        cardHighTarget: Double,
        beside: Boolean,
        animate: Boolean,
    ) {
        isBeside = beside
        cardHighTo = cardHighTarget
        if (!initialized || !animate) {
            initialized = true
            cardHigh.rest(cardHighTarget)
            for (i in ids.indices) {
                val id = ids[i]
                motionFor(id, sizes[i].toDouble(), poses[i], id == openId).snap(
                    sizes[i].toDouble(),
                    poses[i],
                    id == openId,
                )
            }
            strips.keys.retainAll(ids.toSet())
            moves = false
            return
        }
        if (cardHigh.at <= 0.0) cardHigh.rest(cardHighTarget)
        var changed = abs(cardHigh.at - cardHighTarget) > 0.5
        for (i in ids.indices) {
            val id = ids[i]
            val isOpen = id == openId
            val hasContent = isOpen || id in closingIds
            val m = motionFor(id, sizes[i].toDouble(), poses[i], isOpen)
            val wasOpen = m.isOpen
            m.sizeTo = sizes[i].toDouble()
            m.poseTo = poses[i]
            m.isOpen = isOpen
            m.hasContent = hasContent
            if (wasOpen != isOpen) {
                m.signWait = if (beside) 0 else CUT_SIGN_DELAY_MS
                if (isOpen) {
                    m.contentWait = if (m.content > 0.0) 0 else CUT_COMES_WAIT_MS
                } else {
                    m.contentWait = 0
                }
                changed = true
            }
            if (!m.isStill()) changed = true
        }
        strips.keys.retainAll(ids.toSet())
        if (changed) {
            moves = true
        }
    }

    override fun step() {
        cardHigh.step(cardHighTo, CUT_GOES)
        for (m in strips.values) m.step(isBeside)
    }

    override fun isStill(): Boolean = cardHigh.isStill(cardHighTo, close = 0.25) && strips.values.all { it.isStill() }

    override fun rest() {
        cardHigh.rest(cardHighTo)
        for (m in strips.values) m.rest()
    }
}
