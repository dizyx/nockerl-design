package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * One task: its sign, its name, and a small line below it. All of it is one target. It has no ground and no edge, so it stands
 * on the card of a pane as well as on a page. In a list, [NockerlTaskList] does this for all of them.
 *
 * What lights up under a finger reaches 8 further than the row at both sides, so that the words stay where they are.
 *
 * A row alone counts the tasks below its own, and does not show them.
 *
 * @param task what it shows.
 * @param modifier outer modifier.
 * @param open it is open beside the list. Its name is cyan.
 * @param onOpen called with the `id` of the task on a tap. Without it, and without [onHold], the row is only there to read.
 * @param onHold called with the `id` of the task on a long press, on the right button of a mouse, and on the menu key.
 */
@Composable
fun NockerlTaskRow(
    task: NockerlTask,
    modifier: Modifier = Modifier,
    open: Boolean = false,
    onOpen: ((id: String) -> Unit)? = null,
    onHold: ((id: String) -> Unit)? = null,
) = TaskRow(task, open, onOpen, onHold, modifier)

/**
 * The same with something at the end of its first line, in a list: the [arrow] of a task that holds others.
 *
 * @param hasTasks it has tasks of its own below it. In a list, the task itself no longer knows them by then.
 */
@Composable
internal fun TaskRow(
    task: NockerlTask,
    isOpen: Boolean,
    onOpen: ((id: String) -> Unit)?,
    onHold: ((id: String) -> Unit)?,
    modifier: Modifier = Modifier,
    hasTasks: Boolean = task.hasTasks,
    arrow: (@Composable () -> Unit)? = null,
) {
    val touches = remember { MutableInteractionSource() }
    val steps = task.itsSteps
    Becomes(
        what = task,
        modifier =
            modifier
                .feelsFinger(touches)
                .semantics { if (isOpen) selected = true }
                .opensAndHolds(
                    touches = touches,
                    onOpen = onOpen?.let { { it(task.id) } },
                    opens = null,
                    onHold = onHold?.let { { it(task.id) } },
                    holds = "What can be done with it",
                ).clearAndSetSemantics { contentDescription = task.said() },
        spec = SLIDES,
    ) {
        val (line, smallLine) = taskName().lineInDp() to taskSmall().lineInDp()
        val column = taskSign()
        val hand = if (task.isWaiting) HAND.grownWith(LETTERS) else null
        Layout(
            contents =
                listOf(
                    { TaskSign(task.state, steps, task.waits, hasTasks, column, SIGN_THICK) },
                    { TaskName(task, isOpen) },
                    { TaskSmallLine(task, steps) },
                    { TaskHand(isThere = task.isWaiting) },
                    { arrow?.invoke() },
                ),
            measurePolicy = remember(line, smallLine, column, hand) { TaskRowLayout(line, smallLine, column, hand) },
        )
    }
}

/**
 * Under a finger a row gets a very little smaller, and lights up. Under a mouse, and for the keyboard, it only lights up.
 *
 * @param beside what lights up is so much wider than the row, at both sides.
 */
@Composable
internal fun Modifier.feelsFinger(
    touches: InteractionSource,
    beside: DrawScope.() -> Float = { TASK_LIGHT.toPx() },
    active: Boolean = true,
): Modifier = getsSmaller(touches, ROW_SHRINKS, active).lightsUp(touches, beside, active = active)

/** Under a finger it gets smaller, [by] a very small part of its size. */
@Composable
internal fun Modifier.getsSmaller(
    touches: InteractionSource,
    by: Float,
    active: Boolean = true,
): Modifier {
    val isPressed by touches.collectIsPressedAsState()
    val touch = animateFloatAsState(if (isPressed && active) 1f else 0f, ROW_FEELS, label = "nockerlTaskTouch")
    return graphicsLayer {
        scaleX = 1f - by * touch.value
        scaleY = scaleX
    }
}

/** Under a finger, under a mouse, and for the keyboard it lights up, and the keyboard has a ring, too. */
@Composable
internal fun Modifier.lightsUp(
    touches: InteractionSource,
    beside: DrawScope.() -> Float = { TASK_LIGHT.toPx() },
    round: Dp = Radius.control,
    active: Boolean = true,
): Modifier {
    val isPressed by touches.collectIsPressedAsState()
    val isUnderMouse by touches.collectIsHoveredAsState()
    val isReached by touches.collectIsFocusedAsState()
    val isLit = (isPressed && active) || (isUnderMouse && active) || isReached
    val light = animateFloatAsState(if (isLit) 1f else 0f, ROW_FEELS, label = "nockerlTaskLight")
    val colors = LocalNockerlColors.current
    return drawBehind {
        val more = beside()
        val (wide, corner) = size.width + 2 * more to round.toPx()
        if (light.value > 0f) {
            drawRoundRect(
                color = colors.onCard,
                topLeft = Offset(-more, 0f),
                size = Size(wide, size.height),
                cornerRadius = CornerRadius(corner),
                alpha = ROW_LIGHT * light.value,
            )
        }
        if (isReached) {
            val half = RING.toPx() / 2
            drawRoundRect(
                color = colors.accentPrimary,
                topLeft = Offset(half - more, half),
                size = Size(wide - 2 * half, size.height - 2 * half),
                cornerRadius = CornerRadius(corner - half),
                style = Stroke(2 * half),
            )
        }
    }
}

@Composable
private fun TaskName(
    task: NockerlTask,
    isOpen: Boolean,
) {
    val colors = LocalNockerlColors.current
    val hasTurn = task.state.isOpen && task.state != NockerlTaskState.BACKLOG
    val goal =
        when {
            isOpen -> colors.accentPrimary
            hasTurn -> colors.onCard
            else -> colors.onCardMuted
        }
    val ink = animateColorAsState(goal, TURNS, label = "nockerlTaskName")
    BasicText(
        text = task.name,
        style = taskName(),
        overflow = TextOverflow.Ellipsis,
        maxLines = 2,
        color = { ink.value },
    )
}

/** What there is to say besides its name. When it does not fit beside each other, it breaks. */
@Composable
private fun TaskSmallLine(
    task: NockerlTask,
    steps: NockerlTaskSteps?,
) {
    val (style, ink) = taskSmall() to LocalNockerlColors.current.onCardMuted
    task.flag?.let { TaskFlag(it, style) }
    for (words in listOfNotNull(stepsOf(task.state, steps), task.number, task.note)) {
        if (words.isNotEmpty()) Text(words, style = style, color = ink)
    }
}

@Composable
private fun TaskFlag(
    flag: NockerlTaskFlag,
    style: TextStyle,
) {
    val colors = LocalNockerlColors.current
    val (sign, tint, ink) =
        when (flag) {
            NockerlTaskFlag.URGENT -> Triple(FullFlagSign, colors.statusError, colors.onCardError)
            NockerlTaskFlag.HIGH -> {
                val orange = colors.accentWarm
                // On white, orange is too pale for a word, so it gets some of the ink there.
                val word = if (colors.areDark) orange else orange.copy(alpha = 0.8f).compositeOver(colors.onCard)
                Triple(FlagSign, orange, word)
            }
        }
    Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(sign, contentDescription = null, Modifier.size(14.dp.grownWith(14.sp)), tint)
        Text(flag.label, style = style, color = ink)
    }
}

/** The yellow hand at the end of a task that waits. It grows there, and gets small again when somebody has answered. */
@Composable
private fun TaskHand(isThere: Boolean) {
    val size = animateFloatAsState(if (isThere) 1f else 0f, HAND_GROWS, label = "nockerlTaskHand")
    val isSeen by remember { derivedStateOf { size.value > 0f } }
    if (!isThere && !isSeen) return
    Icon(
        imageVector = ThinHandSign,
        contentDescription = null,
        modifier =
            Modifier.size(HAND.grownWith(LETTERS)).graphicsLayer {
                scaleX = size.value
                scaleY = size.value
                alpha = size.value.coerceIn(0f, 1f)
            },
        tint = LocalNockerlColors.current.statusWarning,
    )
}

/**
 * Every row is at least as high as one with both lines. All signs stay beside the first line when a name takes two.
 *
 * @param line how high one line of the name is, and [smallLine] one below it.
 * @param column so wide is the place of the sign.
 * @param hand how wide the hand is. Without one, the words have all of the room, also when one is still on its way out.
 */
private class TaskRowLayout(
    private val line: Dp,
    private val smallLine: Dp,
    private val column: Dp,
    private val hand: Dp?,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (sign, name, small, hands, arrows) = parts
        val between = BETWEEN.roundToPx()
        val start = column.roundToPx() + between
        val arrow = arrows.singleOrNull()?.fit(Constraints.Infinity)
        val behind = arrow?.let { it.width + between } ?: 0
        val end = behind + (hand?.let { it.roundToPx() + Space.space4.roundToPx() } ?: 0)
        val room = width.without(start + end)
        val words = name.single().fit(room)
        val below = Rows(small, room, gap = Space.space3.roundToPx(), betweenRows = 0)
        val gap = Space.space05.roundToPx()
        val both = line.roundToPx() + gap + smallLine.roundToPx()
        val (first, says) =
            if (small.isEmpty()) line.roundToPx() to words.height else both to words.height + gap + below.size.height
        val high = maxOf(both, says) + 2 * ABOVE.roundToPx()
        val top = (high - maxOf(first, says)) / 2
        words.at(start, top)
        below.at(start, top + words.height + gap)
        val wide = if (width == Constraints.Infinity) start + maxOf(words.width, below.size.width) + end else width

        fun Part.stands(x: Int) = at(x, top + (first - height) / 2)
        sign.single().fit(Constraints.Infinity).stands(0)
        // The hand lies over the end of the words. So when it goes, they have their room back at once.
        hands.singleOrNull()?.fit(Constraints.Infinity)?.let { it.stands(wide - behind - it.width) }
        arrow?.stands(wide - arrow.width)
        return IntSize(wide, high)
    }
}

@Composable
internal fun taskName(): TextStyle =
    MaterialTheme.typography.bodyLarge
        .copy(fontSize = LETTERS, lineHeight = 22.sp, fontWeight = FontWeight.Light)
        .withFullLines()

@Composable
private fun taskSmall(): TextStyle = inboxSmall()

/** So wide is the sign of a task. */
@Composable
internal fun taskSign(): Dp = SIGN_WIDE.dp.grownWith(LETTERS)

/** The words of a task begin so far behind the beginning of its row. */
@Composable
internal fun besideTaskSign(): Dp = taskSign() + BETWEEN

private val LETTERS = 16.sp
private const val SIGN_THICK = 1.8f

/** So much is free between the sign, the words and the arrow, and so much above and below all of them. */
private val BETWEEN = 14.dp
private val ABOVE = 7.dp
private val HAND = 18.dp
private val RING = 2.dp

/** What lights up is so much wider than the row, at both sides. */
internal val TASK_LIGHT = Space.space2
private val HAND_GROWS = spring<Float>(dampingRatio = 0.9f, stiffness = 420f, visibilityThreshold = 0.002f)
