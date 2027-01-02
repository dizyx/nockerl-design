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
    ): Int = measurables.single().minIntrinsicHeight(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = measurables.single().maxIntrinsicHeight(width)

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
        private set
    var headHeights: FloatArray = FloatArray(count)
        private set
    var targetSizes: FloatArray = FloatArray(count)
        private set
    var targetCardHigh: Float = 0f
        private set
    var cardWidePx: Float = 0f
        private set
    var openBesideWidthPx: Float = 0f
        private set
    var isBeside: Boolean = false
        private set
    var isRtl: Boolean = false
        private set
    var cutPx: Float = 0f
        private set

    /** Only whoever really measures writes it down, never somebody who only asks how high it would be. */
    fun take(
        plan: CutCardPlan,
        cardWidth: Int,
        isMirrored: Boolean,
    ) {
        if (stripRects.size != plan.sizes.size) stripRects = Array(plan.sizes.size) { Rect.Zero }
        headHeights = plan.headHeights
        targetSizes = plan.sizes
        targetCardHigh = plan.cardHigh
        cardWidePx = cardWidth.toFloat()
        openBesideWidthPx = plan.openBesideWidthPx
        isBeside = plan.isBeside
        isRtl = isMirrored
        cutPx = plan.cutPx
    }
}

/**
 * Drives all strip springs, content fades, and the way of the page on a single [SpringClock]
 * without recomposing on each frame.
 */
@Stable
internal class CutCardClock : SpringClock(moves = false) {
    val strips = LinkedHashMap<String, CutStripMotion>()
    val cardHigh = Moving(0.0)
    private var cardHighTo = 0.0
    var isBeside = false
        private set
    var initialized = false
        private set
    var lastOpenId: String? = null
    val isAnimating: Boolean get() = moves

    var scrollState: ScrollState? = null
    private val page = Moving(0.0)

    /** Where the page has to be at the end, or `null` while it stays where it is. */
    private var pageTo: Double? = null
    private var pageSeen = 0f
    private var isTakenOver = false

    /** Where the page belongs once the card has its last size, asked for only once. */
    fun takeSettleScroll(): Float? = pageTo?.toFloat().also { pageTo = null }

    /** Everything is where it has to be at once. [isCutShort] when something was still on its way, so that it ends, too. */
    fun snap(
        plan: CutCardPlan,
        ids: List<String>,
        openId: String?,
        isCutShort: Boolean,
    ) {
        initialized = true
        isBeside = plan.isBeside
        pageTo = null
        cardHighTo = plan.cardHigh.toDouble()
        cardHigh.rest(cardHighTo)
        for (i in ids.indices) {
            motionFor(ids[i], i, plan, openId).snap(plan.sizes[i].toDouble(), plan.poses[i], ids[i] == openId)
        }
        strips.keys.retainAll(ids.toSet())
        moves = isCutShort
    }

    /** Another part opens, or the open one closes. */
    fun turn(
        plan: CutCardPlan,
        ids: List<String>,
        openId: String?,
        closingIds: Set<String>,
        scrollGoal: Float?,
    ) {
        if (cardHigh.at <= 0.0) cardHigh.rest(plan.cardHigh.toDouble())
        for (i in ids.indices) {
            val isOpen = ids[i] == openId
            val m = motionFor(ids[i], i, plan, openId)
            if (m.isOpen != isOpen) {
                m.signWait = if (isBeside) 0 else CUT_SIGN_DELAY_MS
                m.contentWait = if (isOpen && m.content <= 0.0) CUT_COMES_WAIT_MS else 0
            }
            m.isOpen = isOpen
            m.hasContent = isOpen || ids[i] in closingIds
        }
        if (isTakenOver || scrollGoal == null) pageTo = null
        isTakenOver = false
        pageSeen = scrollState?.value?.toFloat() ?: 0f
        follow(plan, ids, openId, scrollGoal)
        moves = true
    }

    /** What stands in a part, or the room for it, has changed in the middle of it: everything goes on to its new place. */
    fun follow(
        plan: CutCardPlan,
        ids: List<String>,
        openId: String?,
        scrollGoal: Float?,
    ) {
        cardHighTo = plan.cardHigh.toDouble()
        for (i in ids.indices) {
            val m = motionFor(ids[i], i, plan, openId)
            m.sizeTo = plan.sizes[i].toDouble()
            m.poseTo = plan.poses[i]
        }
        if (strips.size != ids.size) strips.keys.retainAll(ids.toSet())
        if (scrollGoal != null && !isTakenOver) pageGoes(scrollGoal)
    }

    private fun motionFor(
        id: String,
        index: Int,
        plan: CutCardPlan,
        openId: String?,
    ): CutStripMotion =
        strips.getOrPut(id) {
            CutStripMotion(
                plan.sizes[index].toDouble(),
                plan.poses[index],
                id == openId,
            )
        }

    private fun pageGoes(goal: Float) {
        val at = scrollState?.value ?: return
        if (pageTo == null) {
            if (abs(goal - at) <= 0.5f) return
            page.rest(at.toDouble())
        }
        pageTo = goal.toDouble()
    }

    override fun step() {
        cardHigh.step(cardHighTo, CUT_GOES)
        for (m in strips.values) m.step(isBeside)
        pageTo?.let { page.step(it, CUT_GOES) }
    }

    /** Whoever scrolls in the middle of it has the page from then on. A page that gets shorter goes up by itself. */
    override fun takesAlong() {
        val scroll = scrollState ?: return
        val isAtEnd = scroll.value >= scroll.maxValue - 1
        if (scroll.isScrollInProgress || (abs(scroll.value - pageSeen) > 1.5f && !isAtEnd)) {
            isTakenOver = true
            pageTo = null
        }
        if (pageTo != null) {
            val delta = page.at.toFloat() - scroll.value
            if (abs(delta) > 0.25f) scroll.dispatchRawDelta(delta)
        }
        pageSeen = scroll.value.toFloat()
    }

    override fun isStill(): Boolean =
        pageTo?.let { page.isStill(it, close = 0.25) } != false &&
            cardHigh.isStill(cardHighTo, close = 0.25) &&
            strips.values.all { it.isStill() }

    override fun rest() {
        cardHigh.rest(cardHighTo)
        for (m in strips.values) m.rest()
        pageTo?.let(page::rest)
    }
}
