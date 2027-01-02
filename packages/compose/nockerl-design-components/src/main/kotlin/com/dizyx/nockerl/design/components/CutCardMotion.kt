package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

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

/** Synchronously shared viewport height from outer bounds to inner scrollable layout (not Compose state). */
internal class CutCardViewport {
    var roomHeightPx: Int = 0
    var ownsScroll: Boolean = false
}

/** Largest finite height that fits Compose's packed [Constraints] for a given [maxWidth]. */
private fun maxFiniteHeightFor(maxWidth: Int): Int =
    when {
        maxWidth <= 8_190 -> 262_142
        maxWidth <= 32_766 -> 65_534
        maxWidth <= 65_534 -> 32_766
        else -> 8_190
    }

/**
 * Outer measure policy for [NockerlCutCard]. Captures whether the card owns a bounded viewport
 * (filling remaining height and scrolling via its own `scrollState`) or sits inside an already
 * scrolling parent (measuring to its natural height with zero scrolling of its own).
 */
internal class CutCardOuterMeasurePolicy(
    private val viewport: CutCardViewport,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val child = measurables.single()
        val bounded = constraints.hasBoundedHeight
        viewport.ownsScroll = bounded
        viewport.roomHeightPx = if (bounded) constraints.maxHeight else 0
        val childConstraints =
            if (bounded) {
                constraints
            } else {
                constraints.copy(maxHeight = maxFiniteHeightFor(constraints.maxWidth))
            }
        val placeable = child.measure(childConstraints)
        return layout(placeable.width, placeable.height) {
            placeable.place(0, 0)
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int {
        viewport.ownsScroll = false
        viewport.roomHeightPx = 0
        return measurables.single().minIntrinsicHeight(width)
    }

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int {
        viewport.ownsScroll = false
        viewport.roomHeightPx = 0
        return measurables.single().maxIntrinsicHeight(width)
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = measurables.single().minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = measurables.single().maxIntrinsicWidth(height)
}

/** Shared layout geometry for hit testing, drawing, and end-size head measurement in [NockerlCutCard]. */
internal class CutCardLayoutState(
    count: Int,
) {
    var stripRects: Array<Rect> = Array(count) { Rect.Zero }
    var headHeights: FloatArray = FloatArray(count)
    var targetSizes: FloatArray = FloatArray(count)
    var targetCardHigh: Float = 0f
    var cardWidePx: Float = 0f
    var openBesideWidthPx: Float = 0f
    var isBeside: Boolean = false
    var isRtl: Boolean = false
    var cutPx: Float = 0f
    var openIndex: Int = -1

    fun ensureSize(count: Int) {
        if (stripRects.size != count) {
            stripRects = Array(count) { Rect.Zero }
            headHeights = FloatArray(count)
            targetSizes = FloatArray(count)
        }
    }
}

/**
 * Drives all strip springs, content fades, and page scroll-reveal on a single [SpringClock]
 * without recomposing on each frame.
 */
@Stable
internal class CutCardClock : SpringClock(moves = false) {
    val strips = LinkedHashMap<String, CutStripMotion>()
    val cardHigh = Moving(0.0)
    var cardHighTo = 0.0
    var isBeside = false
    var initialized = false
    var lastOpenId: String? = null
    val isAnimating: Boolean get() = moves

    var scrollState: ScrollState? = null
    private val revealLeft = Moving(0.0)
    private var revealTo = 0f
    private var revealBy = 0f
    private var revealAt = 0f
    private var revealActive = false
    private var settleScrollTo: Float? = null

    fun motionFor(
        id: String,
        size: Double,
        pose: CutHeadPose,
        isOpen: Boolean,
    ): CutStripMotion = strips.getOrPut(id) { CutStripMotion(size, pose, isOpen) }

    fun takeSettleScroll(): Float? = settleScrollTo.also { settleScrollTo = null }

    fun retarget(
        ids: List<String>,
        sizes: FloatArray,
        poses: List<CutHeadPose>,
        openId: String?,
        closingIds: Set<String>,
        cardHighTarget: Double,
        beside: Boolean,
        animate: Boolean,
        scrollGoal: Float? = null,
    ) {
        isBeside = beside
        cardHighTo = cardHighTarget
        if (!initialized || !animate) {
            initialized = true
            revealActive = false
            settleScrollTo = null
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
                m.contentWait = if (isOpen && m.content <= 0.0) CUT_COMES_WAIT_MS else 0
                changed = true
            }
            if (!m.isStill()) changed = true
        }
        strips.keys.retainAll(ids.toSet())

        val scroll = scrollState
        if (scrollGoal != null && scroll != null) {
            val cur = scroll.value.toFloat()
            if (abs(scrollGoal - cur) > 0.5f) {
                revealLeft.rest(1.0)
                revealTo = scrollGoal
                revealBy = scrollGoal - cur
                revealAt = cur
                revealActive = true
                settleScrollTo = scrollGoal
                changed = true
            } else {
                revealActive = false
                settleScrollTo = null
            }
        } else {
            revealActive = false
            settleScrollTo = null
        }

        if (changed) moves = true
    }

    override fun step() {
        cardHigh.step(cardHighTo, CUT_GOES)
        for (m in strips.values) m.step(isBeside)
        if (revealActive) revealLeft.step(0.0, CUT_GOES)
    }

    override fun takesAlong() {
        val scroll = scrollState ?: return
        if (!revealActive) return
        if (scroll.isScrollInProgress) {
            revealActive = false
            settleScrollTo = null
            return
        }
        val cur = scroll.value.toFloat()
        val moved = abs(cur - revealAt)
        val atLimit = scroll.value >= scroll.maxValue - 1
        if (moved > 1.5f && !atLimit) {
            revealActive = false
            settleScrollTo = null
            return
        }
        val desired = revealTo - revealBy * revealLeft.at.toFloat()
        val delta = desired - cur
        if (abs(delta) > 0.25f) scroll.dispatchRawDelta(delta)
        revealAt = scroll.value.toFloat()
    }

    override fun isStill(): Boolean {
        val revealDone = !revealActive || revealLeft.isStill(0.0, close = 0.25 / max(1f, abs(revealBy)))
        return revealDone &&
            cardHigh.isStill(cardHighTo, close = 0.25) &&
            strips.values.all { it.isStill() }
    }

    override fun rest() {
        cardHigh.rest(cardHighTo)
        for (m in strips.values) m.rest()
        if (revealActive) {
            revealLeft.rest(0.0)
            revealActive = false
        }
    }
}
