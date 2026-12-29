package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.rememberSplineBasedDecay
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.ScrollableDefaults
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollable
import androidx.compose.foundation.gestures.snapping.SnapLayoutInfoProvider
import androidx.compose.foundation.gestures.snapping.snapFlingBehavior
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ScrollAxisRange
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.horizontalScrollAxisRange
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sign

/** How far a strip of photos has moved, and where each of them stands because of that. Everything is in dp. */
@Stable
internal class StripState(
    by: Double,
) {
    var by by mutableDoubleStateOf(by)
        private set
    private var widths by mutableStateOf(emptyList<Double>())
    private var room by mutableDoubleStateOf(0.0)
    private var density by mutableFloatStateOf(1f)

    /** Whether some of them have no room. */
    val moves: Boolean get() = most > 0
    val most: Double get() = mostOf(widths, room)

    val scroll =
        ScrollableState { delta ->
            val before = this.by
            this.by = (before + delta / density).coerceIn(0.0, most)
            ((this.by - before) * density).toFloat()
        }

    /** It has another width now, or other photos. What stood at the start stays there, as far as it can. */
    fun measured(
        widths: List<Double>,
        room: Double,
        density: Float,
    ) {
        this.widths = widths
        this.room = room
        this.density = density
        if (by > most) by = most
    }

    fun place(index: Int): PhotoPlace = placesOf(widths, room, by)[index]

    /** Where the strip has to stand so that all of this photo is seen, or `null` when that is so already. */
    fun stopFor(index: Int): Double? {
        val (from, to) = place(index)
        return if (to - from < min(widths[index], room / 2) - 1) stopAt(widths, room, index) else null
    }

    fun jumpTo(stop: Double) {
        by = stop.coerceIn(0.0, most)
    }

    /** The stop that is closest to a place so many pixels further on. */
    fun stopNear(further: Float): Double = nearestStop(widths, room, by + further / density)

    /** How far it is from here, in pixels. */
    fun wayTo(stop: Double): Float = ((stop - by) * density).toFloat()

    companion object {
        val Saver = Saver<StripState, Double>(save = { it.by }, restore = { StripState(it) })
    }
}

/** Several photos in one strip. */
@Composable
internal fun PhotoStrip(
    photos: List<NockerlPhoto>,
    places: NockerlPhotoPlaces,
    onOpen: (String) -> Unit,
    modifier: Modifier,
) {
    val strip = rememberSaveable(saver = StripState.Saver) { StripState(0.0) }
    val rooms = photos.map { it.room(isAlone = false) }
    val scope = rememberCoroutineScope()

    // Whoever comes with the keyboard sees all of the photo that he has reached.
    fun show(index: Int) {
        val stop = strip.stopFor(index) ?: return
        scope.launch { strip.scroll.animateScrollBy(strip.wayTo(stop), Moves) }
    }
    // Behind the large photo nobody sees the strip, so it goes along at once. Then all of its place is there, when the
    // photo goes back.
    SideEffect {
        places.onCovered = { id ->
            val index = photos.indexOfFirst { it.id == id }
            if (index >= 0) strip.stopFor(index)?.let(strip::jumpTo)
        }
    }
    Layout(
        content = {
            photos.forEachIndexed { i, photo ->
                key(photo.id) {
                    PhotoInPlace(
                        photo = photo,
                        room = rooms[i],
                        said = photo.said("${i + 1} of ${photos.size}"),
                        places = places,
                        onOpen = onOpen,
                        modifier = Modifier.onFocusChanged { if (it.isFocused) show(i) },
                        piece = { strip.place(i).seen(this) },
                    )
                }
            }
            HowMany(photos.size)
        },
        modifier = modifier.swipes(strip),
        measurePolicy = remember(rooms) { StripLayout(strip, rooms.map { it.width }) },
    )
}

/** Where the photo stands, rounded to whole pixels. */
private fun PhotoPlace.start(density: Density): Int = with(density) { (from + shift).dp.roundToPx() }

/** What one sees of the photo, from its start, in pixels. */
private fun PhotoPlace.seen(density: Density): Pair<Float, Float> =
    with(density) { from.dp.toPx() - start(density) to to.dp.toPx() - start(density) }

private class StripLayout(
    private val strip: StripState,
    private val widths: List<Double>,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val wide = constraints.constrainWidth(min(whole(), constraints.maxWidth))
        val high = PHOTO_HIGH.dp.roundToPx()
        strip.measured(widths, wide / density.toDouble(), density)
        val photos = widths.mapIndexed { i, one -> measurables[i].measure(Constraints.fixed(one.dp.roundToPx(), high)) }
        val number = measurables.last().measure(Constraints())
        return layout(wide, constraints.constrainHeight(high)) {
            photos.forEachIndexed { i, photo ->
                val place = strip.place(i)
                val (from, to) = place.seen(this@measure)
                photo.placeRelativeWithLayer(place.start(this@measure), 0) {
                    clip = true
                    shape = Piece(from, to)
                }
            }
            val beside = BESIDE_NUMBER.roundToPx()
            if (strip.moves) number.placeRelative(wide - number.width - beside, high - number.height - beside)
        }
    }

    /** With all of them beside each other. */
    private fun Density.whole(): Int = together(widths).dp.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = widths.max().dp.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = whole()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = PHOTO_HIGH.dp.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = PHOTO_HIGH.dp.roundToPx()
}

/** The piece of a photo that one sees, with round corners. */
private class Piece(
    private val from: Float,
    private val to: Float,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline {
        val isLtr = layoutDirection == LayoutDirection.Ltr
        val (left, right) = if (isLtr) from to to else size.width - to to size.width - from
        val round = with(density) { minOf(PHOTO_CORNER.toPx(), (to - from) / 2, size.height / 2) }
        return Outline.Rounded(RoundRect(left, 0f, right, size.height, CornerRadius(round)))
    }
}

/** A finger moves the strip along, and it comes to rest with a whole photo at the start. */
@Composable
private fun Modifier.swipes(strip: StripState): Modifier {
    val moves by remember(strip) { derivedStateOf { strip.moves } }
    val decay = rememberSplineBasedDecay<Float>()
    val fling = remember(strip, decay) { snapFlingBehavior(RestsAtAPhoto(strip), decay, Moves) }
    val direction = LocalLayoutDirection.current
    return semantics {
        isTraversalGroup = true
        horizontalScrollAxisRange = ScrollAxisRange({ strip.by.toFloat() }, { strip.most.toFloat() })
    }.scrollable(
        state = strip.scroll,
        orientation = Orientation.Horizontal,
        enabled = moves,
        reverseDirection = ScrollableDefaults.reverseDirection(direction, Orientation.Horizontal, false),
        flingBehavior = fling,
    )
}

/**
 * It runs out by itself first, as everything that somebody swipes on Android. A spring takes it the rest of the way, to
 * the stop that is closest to where it would have ended.
 */
private class RestsAtAPhoto(
    private val strip: StripState,
) : SnapLayoutInfoProvider {
    /** Where it comes to rest. That is clear as soon as the finger lets go. */
    private var goal = 0.0

    override fun calculateApproachOffset(
        velocity: Float,
        decayOffset: Float,
    ): Float {
        goal = strip.stopNear(decayOffset)
        val way = strip.wayTo(goal)
        return if (way * decayOffset > 0) sign(way) * min(abs(way), abs(decayOffset)) * RUNS_OUT else 0f
    }

    override fun calculateSnapOffset(velocity: Float): Float = strip.wayTo(goal)
}

/** How many photos there are, with their sign. It is dark in both themes, because it lies on the photos. */
@Composable
private fun HowMany(count: Int) {
    val ink = NockerlDarkColors.onCanvas
    Row(
        modifier =
            Modifier
                .clearAndSetSemantics {}
                .background(NockerlDarkColors.canvas.copy(alpha = 0.86f), NockerlPillShape)
                .heightIn(min = 24.dp)
                .padding(horizontal = 9.dp, vertical = 3.dp),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(PhotosSign, contentDescription = null, modifier = Modifier.size(13.dp.grownWith(12.sp)), tint = ink)
        Text(
            text = "$count",
            style =
                MaterialTheme.typography.bodySmall
                    .copy(lineHeight = 18.sp)
                    .withFullLines(),
            fontWeight = NockerlLabelWeight,
            color = ink,
        )
    }
}

/**
 * A gray shape in the place of something that is still loading. Only how strong it is moves. With the animations of the
 * system off, it stands still.
 */
@Composable
internal fun Modifier.pulsing(): Modifier {
    val colors = LocalNockerlColors.current
    val strong =
        if (animationsAreOff()) {
            null
        } else {
            rememberInfiniteTransition("loads").animateFloat(1f, 0.55f, Pulse, "strong")
        }
    return graphicsLayer { alpha = strong?.value ?: 1f }
        .background(colors.cardSurface1.copy(alpha = 0.62f).compositeOver(colors.canvas))
        .sunkenShade(RectangleShape, strength = 0.4f)
}

private val Pulse =
    infiniteRepeatable<Float>(tween(800, easing = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)), RepeatMode.Reverse)

/** The spring of the strip, as on the web. */
private val Moves = spring<Float>(dampingRatio = 1f, stiffness = 210f)

/** So much of its way it runs out by itself. */
private const val RUNS_OUT = 0.7f

/** Between the number and the corner of the strip. */
private val BESIDE_NUMBER = 8.dp
