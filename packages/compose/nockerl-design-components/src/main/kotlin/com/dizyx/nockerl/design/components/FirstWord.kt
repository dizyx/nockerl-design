package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.withInfiniteAnimationFrameNanos
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutModifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlin.coroutines.coroutineContext
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * What stands in the place of a reply until its first word comes: a thin cyan line that runs to the end, and a small peak
 * that wanders along it. With the first word the peak sinks where it is, the line becomes the upper edge of the box, and
 * the box opens down from it. The web has the same times and sizes.
 *
 * It can stand there for minutes, so it costs next to nothing: nothing is composed, measured or drawn anew while the peak
 * wanders. One finished drawing is moved to the side.
 */
@Stable
internal class FirstWord {
    /** A reply has its box, or the line until its first word, or nothing, when it has ended without one. */
    private enum class Has { BOX, LINE, NOTHING }

    private var has by mutableStateOf(Has.BOX)

    /** How far the box is open. */
    private var part by mutableDoubleStateOf(1.0)

    /** Whether the line is there, or still on its way out. */
    var isThere by mutableStateOf(false)
        private set

    /** How far the line has run, how high its peak is, and how much of all that is left. */
    var ran by mutableDoubleStateOf(0.0)
        private set
    var up by mutableDoubleStateOf(0.0)
        private set
    var seen by mutableDoubleStateOf(1.0)
        private set

    /** How much one sees of the words below the line. They come a little later. */
    var words by mutableDoubleStateOf(1.0)
        private set

    /** Whether the reply waits for somebody. Then the peak stands still where it is. */
    var asks by mutableStateOf(false)

    /** For so many seconds the peak has wandered. With the animations of the system off, it stands still in the middle. */
    private var wandered by mutableDoubleStateOf(0.0)
    private var isStill by mutableStateOf(false)

    /** Called with each measurement. A reply that is on the screen already has its box at once. */
    fun look(
        isEmpty: Boolean,
        isWorking: Boolean,
    ) {
        val next =
            when {
                !isEmpty -> Has.BOX
                isWorking -> Has.LINE
                else -> Has.NOTHING
            }
        if (next == has) return
        if (next == Has.LINE) isThere = true
        // Without a line there is nothing that the box could come out of.
        part = if (next == Has.BOX && !isThere) 1.0 else 0.0
        has = next
    }

    /** How high the box is in this moment, when all of it is so high. Lower than 2, it would only be its own two edges. */
    fun Density.opened(whole: Int): Int = (whole * part).takeIf { it >= 2.dp.toPx() }?.roundToInt() ?: 0

    /** Free below the line, more than below a box. */
    fun Density.below(): Int = (BELOW.toPx() * (1 - part)).roundToInt()

    /** How much of what is in the box is still hidden. */
    val curtain: Float get() = 1 - softly(part, WORDS, 1.0).toFloat()

    /** Where the drawing of the peak begins on a line that is so long, in pixels. */
    fun Density.peak(length: Float): Float {
        val (from, to) = AWAY.toPx() to length - AWAY.toPx()
        val ways = if (to > from) wandered * PACE.toPx() / (to - from) else 0.0
        val there = Calm.transform((ways % 1).toFloat())
        val at =
            when {
                isStill || to <= from -> 0.5f
                ways.toInt() % 2 == 0 -> there
                else -> 1 - there
            }
        return from + (to - from) * at - WIDE.toPx() / 2
    }

    /** Runs for as long as the line is there. */
    suspend fun live() = snapshotFlow { has }.collectLatest { if (it == Has.LINE) comes() else goes() }

    private suspend fun comes() =
        coroutineScope {
            seen = 1.0
            goOn(STANDS) { time ->
                ran = softly(time, 0.0, RUNS)
                up = softly(time, RISES, STANDS)
                words = softly(time, WORDS_COME, WORDS_STAND)
                if (!asks) wandered = time
            }
            // On its own, because a test stops everything that never ends.
            launch { wander() }
        }

    private suspend fun wander() {
        val scale = coroutineContext[MotionDurationScale]
        var last: Long? = null
        while (true) {
            if (scale?.scaleFactor == 0f) {
                isStill = true
                snapshotFlow { scale.scaleFactor }.first { it > 0f }
                isStill = false
                last = null
            }
            if (asks) {
                snapshotFlow { asks }.first { !it }
                last = null
            }
            withInfiniteAnimationFrameNanos { now ->
                wandered += passed(last, now, scale)
                last = now
            }
        }
    }

    /** The peak sinks, and the line fades. When there is a first word, the box opens. */
    private suspend fun goes() {
        val (ran, up, seen) = listOf(ran, up, seen)
        val words = words
        goOn(OPEN) { time ->
            this.ran = ran + (1 - ran) * softly(time, 0.0, OPENS)
            this.up = up * (1 - softly(time, 0.0, SINKS))
            this.seen = seen * (1 - softly(time, FADES, OPEN))
            this.words = words + (1 - words) * softly(time, 0.0, OPENS)
            if (has == Has.BOX) part = softly(time, OPENS, OPEN)
        }
        isThere = false
    }

    /** Calls [show] for each picture with the seconds that have passed, until so many are over. */
    private suspend fun goOn(
        seconds: Double,
        show: (Double) -> Unit,
    ) {
        val scale = coroutineContext[MotionDurationScale]
        var time = 0.0
        var last: Long? = null
        show(time)
        while (time < seconds && scale?.scaleFactor != 0f) {
            withFrameNanos { now ->
                time += passed(last, now, scale)
                last = now
                show(min(time, seconds))
            }
        }
        show(seconds)
    }

    private fun passed(
        last: Long?,
        now: Long,
        scale: MotionDurationScale?,
    ): Double = min(LONGEST, (now - (last ?: now)) / 1_000_000_000.0 / (scale?.scaleFactor ?: 1f))

    private companion object {
        /** How close the middle of the peak comes to the ends of the line. */
        val AWAY = 40.dp

        /** On average it goes so far in a second. So it is as calm on a wide screen as on a phone. */
        val PACE = 220.dp

        /** Slow at both ends. */
        val Calm = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)

        /** In seconds: the line runs to the end, and on its way the peak rises. */
        const val RUNS = 0.45
        const val RISES = 0.3
        const val STANDS = 0.7
        const val WORDS_COME = 0.1
        const val WORDS_STAND = 0.4

        /** After the first word the peak sinks, and the box opens. The line fades meanwhile. */
        const val OPENS = 0.16
        const val SINKS = 0.18
        const val FADES = 0.2
        const val OPEN = 0.42

        /** From this part of the way on, one sees what is in the box. */
        const val WORDS = 0.55

        /** One picture is never longer than that, also when the app was busy. */
        const val LONGEST = 0.064
    }
}

/**
 * A reply, and above its upper edge the line that stands there until its first word.
 *
 * @param spaceAbove how much is free above the reply.
 */
@Composable
internal fun WithFirstLine(
    first: FirstWord,
    spaceAbove: Dp,
    box: @Composable () -> Unit,
) = Layout(contents = listOf(box, { if (first.isThere) FirstLine(first, spaceAbove) })) { (boxes, lines), space ->
    val reply = boxes.single().measure(space)
    val high = (ABOVE + THICK / 2).roundToPx()
    val line = lines.map { it.measure(Constraints.fixed(reply.width, high)) }
    layout(reply.width, reply.height + with(first) { below() }) {
        reply.placeRelative(0, 0)
        for (one in line) one.placeRelative(0, -ABOVE.roundToPx())
    }
}

/** The line with its peak. A screen reader knows nothing of it: "Working" stands right below. */
@Composable
private fun FirstLine(
    first: FirstWord,
    spaceAbove: Dp,
) {
    LaunchedEffect(first) { first.live() }
    val cyan = LocalNockerlColors.current.accentPrimary
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val path = remember { Path() }
    // In a run of messages there is less room above it.
    val high = minOf(HIGH, spaceAbove - FREE)
    Box(
        modifier =
            Modifier
                .clearAndSetSemantics {}
                .graphicsLayer {
                    alpha = first.seen.toFloat()
                    scaleX = if (isMirrored) -1f else 1f
                }.drawWithContent {
                    clipRect(right = size.width * first.ran.toFloat()) { this@drawWithContent.drawContent() }
                },
    ) {
        Spacer(
            modifier =
                Modifier
                    .fillMaxSize()
                    .graphicsLayer { translationX = with(first) { peak(size.width) } }
                    .drawBehind {
                        val (line, wide) = ABOVE.toPx() to WIDE.toPx()
                        path.rewind()
                        path.moveTo(-size.width, line)
                        path.lineTo(0f, line)
                        path.lineTo(wide / 2, line - high.toPx() * first.up.toFloat())
                        path.lineTo(wide, line)
                        path.lineTo(size.width + wide, line)
                        drawPath(path, cyan, style = Stroke(THICK.toPx(), join = StrokeJoin.Round))
                    },
        )
    }
}

/** A box without any height has no edge and no shadow either. */
internal fun Modifier.notWithoutHeight(): Modifier = drawWithContent { if (size.height > 0f) drawContent() }

/** What is in the box stands still while that opens, and comes out from behind its [ground]. */
internal fun Modifier.curtain(
    first: FirstWord,
    ground: Color,
): Modifier =
    drawWithContent {
        drawContent()
        drawRect(ground, alpha = first.curtain)
    }

/** Finds out with each measurement whether there is anything to see in a reply. */
internal fun Modifier.looksFor(
    first: FirstWord,
    isWorking: Boolean,
): Modifier = then(LooksInside(first, isWorking))

private data class LooksInside(
    private val first: FirstWord,
    private val isWorking: Boolean,
) : LayoutModifier {
    override fun MeasureScope.measure(
        measurable: Measurable,
        constraints: Constraints,
    ): MeasureResult {
        val all = measurable.measure(constraints.copy(minWidth = 0, minHeight = 0))
        // A text without a letter is as high as a line, but it has no width.
        first.look(isEmpty = all.width == 0 || all.height == 0, isWorking)
        val (width, height) = constraints.constrainWidth(all.width) to constraints.constrainHeight(all.height)
        return layout(width, height) { all.placeRelative(0, 0) }
    }

    // Whoever only asks for a size gets to see nothing. So nothing is decided then.
    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = measurable.minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = measurable.maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.minIntrinsicHeight(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.maxIntrinsicHeight(width)
}

/** The peak, and how thick the line is. */
private val WIDE = 30.dp
private val HIGH = 11.dp
private val THICK = 1.5.dp

/** The line lies on the upper edge of the box. So much is above its middle, with the tip of the peak. */
private val ABOVE = HIGH + THICK

/** Free between the peak and what stands above it. */
private val FREE = 2.dp

/** So much more is free below the line than below a box. */
private val BELOW = 3.dp
