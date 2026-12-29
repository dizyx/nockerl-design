package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlin.math.max

/**
 * The tag in the edge: what runs, and when it goes on. Open, an arrow stands in the place of the time. With little room
 * the time goes first, then only the number stays, "2" for "2 running", and then the tag is gone.
 */
@Composable
internal fun RunningTag(
    state: MessageBoxState,
    isOpen: Boolean,
    onClick: () -> Unit,
) {
    val says = state.says ?: return
    val colors = LocalNockerlColors.current
    val onlyTime = says.line == null && says.time != null
    val number = if (onlyTime) null else NUMBER.find(says.words())?.value
    val touches = remember { MutableInteractionSource() }
    Layout(
        contents =
            listOf(
                { if (!onlyTime) Spacer(Modifier.size(7.dp).background(colors.accentPrimary, CircleShape)) },
                {
                    if (onlyTime) {
                        Words(says.time.orEmpty(), TagStyle.nockerlMono(), colors.onChromeMuted)
                    } else {
                        Words(says.words(), TagStyle, colors.onChrome)
                    }
                },
                { if (number != null) Words(number, TagStyle, colors.onChrome) },
                { if (!onlyTime && says.time != null) Words(says.time, TagStyle.nockerlMono(), colors.onChromeMuted) },
                { Icon(ChevronSign, contentDescription = null, Modifier.size(12.dp), tint = colors.onChromeMuted) },
            ),
        modifier =
            Modifier
                .semantics {
                    contentDescription = says.said()
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    traversalIndex = FIRST
                }.clickable(touches, indication = null, role = Role.Button, onClick = onClick)
                .tagShape(state, state.tag, touches, Reach.of(isOpen)),
    ) { (dot, words, short, time, arrow), space ->
        val free = Constraints()
        val (point, clock) = dot.firstOrNull()?.measure(free) to time.firstOrNull()?.measure(free)
        val chevron = arrow.single().measure(free)
        val start = FROM_START.roundToPx()
        val before = start + if (point == null) 0 else point.width + 8.dp.roundToPx()
        val behind = 13.dp.roundToPx() + chevron.width + 9.dp.roundToPx()
        val room = space.maxWidth - 2 * Reach.BESIDE.roundToPx()
        val forWords = room - before - behind
        val fitting = (words + short).firstOrNull { it.maxIntrinsicWidth(Constraints.Infinity) <= forWords }
        // Without a number in front, the words end with "…".
        val label = fitting?.measure(free) ?: if (short.isEmpty()) words.cutTo(forWords, this) else null
        if (label == null) return@Layout layout(0, 0) {}
        val withClock = before + label.width + 9.dp.roundToPx() + (clock?.width ?: 0) + start
        val hasClock = clock != null && withClock <= room
        val closed = if (hasClock) withClock else before + label.width + start
        val open = before + label.width + behind
        state.tag.measured(closed.inDp(this), open.inDp(this))

        val high = tagHeight(label.height)
        val (above, below) = Reach.of(isOpen).run { this.above.roundToPx() to this.below.roundToPx() }
        val left = Reach.BESIDE.roundToPx()
        layout((if (isOpen) open else closed) + 2 * left, above + high + below) {
            // The clock and the arrow stand at the end of the tag, wherever that is right now.
            state.frame

            fun middle(height: Int) = above + (high - height) / 2
            val end = left + state.tagWidth().dp.roundToPx()
            val words = state.tag.words
            val isUp = state.heights.tag.at
            point?.placeRelativeWithLayer(left + start, middle(point.height)) { alpha = words.toFloat() }
            label.placeRelativeWithLayer(left + before, middle(label.height)) { alpha = words.toFloat() }
            if (clock != null && hasClock) {
                clock.placeRelativeWithLayer(end - start - clock.width, middle(clock.height)) {
                    alpha = ((1 - softly(isUp, 0.02, 0.3)) * softly(state.tag.part, 0.86, 1.0)).toFloat()
                }
            }
            chevron.placeRelativeWithLayer(end - 9.dp.roundToPx() - chevron.width, middle(chevron.height)) {
                alpha = softly(isUp, 0.55, 0.95).toFloat()
            }
        }
    }
}

/** "Stop" at the end of the edge. It grows out of it toward the middle. */
@Composable
internal fun StopTag(
    state: MessageBoxState,
    isOpen: Boolean,
) {
    val says = state.stopSays ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val word = if (says.isStopping) "Stopping" else "Stop"
    val ink = if (says.isStopping) colors.onChromeMuted else colors.onChrome
    val isLive = state.canStop && !says.isStopping
    Layout(
        contents =
            listOf(
                { Icon(FullSquareSign, contentDescription = null, Modifier.size(10.dp.grownWith(12.sp)), tint = ink) },
                { Words(word, TagStyle, ink) },
            ),
        modifier =
            Modifier
                .semantics {
                    contentDescription = "$word the reply"
                    traversalIndex = SECOND
                }.clickable(touches, indication = null, enabled = isLive, role = Role.Button, onClick = says.onStop)
                .tagShape(state, state.stop, touches, Reach.of(isOpen), isAtEnd = true),
    ) { (sign, words), _ ->
        val square = sign.single().measure(Constraints())
        val label = words.single().measure(Constraints())
        val start = FROM_START.roundToPx()
        val before = start + square.width + 6.dp.roundToPx()
        val whole = before + label.width + start
        state.stop.measured(whole.inDp(this))

        val high = tagHeight(label.height)
        val (above, below) = Reach.of(isOpen).run { this.above.roundToPx() to this.below.roundToPx() }
        val beside = Reach.BESIDE.roundToPx()
        layout(whole + 2 * beside, above + high + below) {
            state.frame

            fun middle(height: Int) = above + (high - height) / 2
            val left =
                beside + whole -
                    state.stop
                        .width()
                        .dp
                        .roundToPx()
            val seen = state.stop.words.toFloat()
            square.placeRelativeWithLayer(left + start, middle(square.height)) { alpha = seen }
            label.placeRelativeWithLayer(left + before, middle(label.height)) { alpha = seen }
        }
    }
}

/** So few letters would look like a mistake. */
private fun List<Measurable>.cutTo(
    wide: Int,
    density: Density,
): Placeable? = if (wide < with(density) { 24.dp.roundToPx() }) null else single().measure(Constraints(maxWidth = wide))

private fun Int.inDp(density: Density): Double = this / density.density.toDouble()

private fun NockerlRunning.words(): String = line ?: "${jobs.size} running"

/** "2 running, next at 3:30 PM", also while the time does not stand there. */
private fun NockerlRunning.said(): String =
    when (time) {
        null -> words()
        else -> if (line == null) "Next at $time" else "$line, next at $time"
    }

/** The ground and the edge of a tag, with its words in it, and a ring for the keyboard around it. */
@Composable
private fun Modifier.tagShape(
    state: MessageBoxState,
    tag: TagState,
    touches: MutableInteractionSource,
    reach: Reach,
    isAtEnd: Boolean = false,
): Modifier {
    val isPressed by touches.collectIsPressedAsState()
    val isReached by touches.collectIsFocusedAsState()
    val colors = LocalNockerlColors.current
    val cyan = colors.accentPrimary
    val plain = colors.chromeSurface
    val ground = if (isPressed) colors.onChrome.copy(alpha = PRESSED).compositeOver(plain) else plain
    return drawWithContent {
        state.frame
        val thick = NockerlFloatingBorderWidth.toPx()
        val pill = pill(tag.part, tag.width(if (isAtEnd) 0.0 else state.heights.tag.at), thick, reach, isAtEnd)
        val inside = pill.deflate(thick / 2)
        drawRoundRect(ground, inside.topLeft, inside.size, CornerRadius(inside.height / 2))
        clipRect(pill.left, pill.top, pill.right, pill.bottom) { this@drawWithContent.drawContent() }
        drawEdge(cyan, inside, thick)
        if (isReached) drawEdge(cyan, pill.inflate(4.dp.toPx()), 2.dp.toPx())
    }
}

/** Where the tag is. At first it is as thin as the edge that it comes out of, and lies on it. */
private fun DrawScope.pill(
    part: Double,
    width: Double,
    thick: Float,
    reach: Reach,
    isAtEnd: Boolean,
): Rect {
    val (above, beside) = reach.above.roundToPx() to Reach.BESIDE.roundToPx()
    val whole = size.height - above - reach.below.roundToPx()
    val high = max(thick, whole * softly(part, 0.0, 0.6).toFloat())
    val wide = width.dp.toPx()
    val isRight = isAtEnd == (layoutDirection == LayoutDirection.Ltr)
    val left = if (isRight) size.width - beside - wide else beside.toFloat()
    val top = above + (whole - high) / 2 + thick / 2 * (1 - part.toFloat())
    return Rect(Offset(left, top), Size(wide, high))
}

private fun DrawScope.drawEdge(
    color: Color,
    around: Rect,
    thick: Float,
) = drawRoundRect(color, around.topLeft, around.size, CornerRadius(around.height / 2), style = Stroke(thick))

@Composable
private fun Words(
    text: String,
    style: TextStyle,
    color: Color,
) = Text(
    text = text,
    modifier = Modifier.clearAndSetSemantics {},
    color = color,
    style = style,
    maxLines = 1,
    softWrap = false,
    overflow = TextOverflow.Ellipsis,
)

private val TagStyle: TextStyle
    @Composable get() =
        MaterialTheme.typography.bodySmall
            .copy(lineHeight = 18.sp, fontWeight = NockerlLabelWeight)
            .withFullLines()

/** The number in "2 running". */
private val NUMBER = Regex("[0-9]+")

/** A screen reader comes by the tags first, and then by everything below them. */
private const val FIRST = -2f
private const val SECOND = -1f

/** How much of the color of the words lies over a tag while a finger is on it. */
private const val PRESSED = 0.1f

/** Between the edge of the tag and its words. */
private val FROM_START = 11.dp

/** So high the tag looks, with [words] that are so high. */
private fun Density.tagHeight(words: Int): Int = max(22.dp.roundToPx(), words + 4.dp.roundToPx())

/**
 * What a finger can hit: a tag is 22 high, and this lies around it, so that it has 48. In an open box something else
 * begins right below it. Beside it, it has half of the way to the next tag.
 */
internal enum class Reach(
    val above: Dp,
    val below: Dp,
) {
    CLOSED(above = 16.dp, below = 10.dp),
    OPEN(above = 26.dp, below = 0.dp),
    ;

    companion object {
        val BESIDE = 4.dp

        fun of(isOpen: Boolean) = if (isOpen) OPEN else CLOSED
    }
}

/** How far below its upper end the middle of a tag is that is so high, with everything around it. */
internal fun Density.tagMiddle(
    height: Int,
    reach: Reach,
): Int {
    val above = reach.above.roundToPx()
    return above + (height - above - reach.below.roundToPx()) / 2
}
