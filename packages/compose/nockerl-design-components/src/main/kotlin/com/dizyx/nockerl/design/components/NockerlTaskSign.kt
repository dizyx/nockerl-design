package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.CacheDrawScope
import androidx.compose.ui.draw.DrawResult
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

/**
 * How large the sign of a task is.
 *
 * @property thick how thick its line is in its own box.
 */
enum class NockerlTaskSignSize(
    internal val wide: Dp,
    internal val thick: Float,
) {
    /** 24 wide, for beside a word. */
    SM(24.dp, 2f),

    /** 36 wide, as in the list. */
    MD(36.dp, 1.8f),

    /** 72 wide, to explain it. */
    LG(72.dp, 1.4f),
}

/**
 * The sign of one task, and it is the line of Nockerl: flat as long as nobody has begun, a peak while somebody works, and a
 * mountain when it is done. When the state changes, the line moves there.
 *
 * @param state where the task stands.
 * @param modifier outer modifier.
 * @param steps how much of it is done. The more it is, the higher the peak stands. Only a task in progress shows it.
 * @param waits the task waits for whoever sees the sign, so it is yellow. One that is done or cancelled waits for nobody.
 * @param size how large it is.
 * @param hasTasks it has tasks of its own below it, so two short lines stand below its line.
 * @param contentDescription what a screen reader says. By default the state, like "In progress, 3 of 5 done". `null` hides the
 *   sign, for one that stands beside these words.
 */
@Composable
fun NockerlTaskSign(
    state: NockerlTaskState,
    modifier: Modifier = Modifier,
    steps: NockerlTaskSteps? = null,
    waits: Boolean = false,
    size: NockerlTaskSignSize = NockerlTaskSignSize.MD,
    hasTasks: Boolean = false,
    contentDescription: String? = signSaid(state, steps, waits, hasTasks),
) {
    val said =
        if (contentDescription == null) {
            Modifier
        } else {
            Modifier.semantics {
                this.contentDescription = contentDescription
                role = Role.Image
            }
        }
    TaskSign(state, steps, waits, hasTasks, size.wide, size.thick, modifier.then(said))
}

/** The same without its words, as large as somebody wants it. */
@Composable
internal fun TaskSign(
    state: NockerlTaskState,
    steps: NockerlTaskSteps?,
    waits: Boolean,
    hasTasks: Boolean,
    wide: Dp,
    thick: Float,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val shape = SignShape.of(state, steps, hasTasks).moving()
    val ink =
        animateColorAsState(state.ink(colors, isWaiting = waits && state.isOpen), TURNS, label = "nockerlTaskSignInk")
    Spacer(
        modifier.size(wide, wide * (SIGN_HIGH / SIGN_WIDE)).drawWithCache {
            drawn(SignDrawing.of(shape.value), { ink.value }, thick, isLightSideFull = colors.areDark)
        },
    )
}

private fun NockerlTaskState.ink(
    colors: NockerlColors,
    isWaiting: Boolean,
): Color =
    when {
        isWaiting -> colors.statusWarning
        this == NockerlTaskState.TODO -> colors.onCard
        this == NockerlTaskState.IN_PROGRESS || this == NockerlTaskState.IN_REVIEW -> colors.accentPrimary
        else -> colors.onCardMuted
    }

/** When it becomes another one, each of its numbers moves there. */
@Composable
private fun SignShape.moving(): State<SignShape> {
    val goals = listOf(rise, dot, gaps, cross, filled, below)
    val all = goals.map { animateFloatAsState(it, SIGN_MOVES, label = "nockerlTaskSign") }
    return remember {
        derivedStateOf {
            SignShape(
                rise = all[0].value,
                dot = all[1].value,
                gaps = all[2].value,
                cross = all[3].value,
                filled = all[4].value,
                below = all[5].value,
            )
        }
    }
}

/** @param isLightSideFull of the two sides of a mountain, one has all of the ink, and the other one less. */
private fun CacheDrawScope.drawn(
    drawing: SignDrawing,
    ink: () -> Color,
    thick: Float,
    isLightSideFull: Boolean,
): DrawResult {
    val large = size.width / SIGN_WIDE

    fun along(points: List<Offset>) = Path().apply { goAlong(points, large) }
    val line = along(drawing.line)
    val ground = along(SignDrawing.GROUND)
    val mountain =
        drawing.sides?.let { (light, shade) ->
            // The full side lies on all of it, so nothing is open where both meet.
            along(light.take(2) + shade.take(2).reversed()) to along(if (isLightSideFull) light else shade)
        }
    val arms =
        drawing.arm?.let { arm ->
            val middle = Offset(SignDrawing.MIDDLE, SignDrawing.CROSS)
            listOf(Offset(arm, arm), Offset(arm, -arm)).map { along(listOf(middle - it, middle + it)) }
        }
    val pieces =
        drawing.gap?.let { gap ->
            PathEffect.dashPathEffect(floatArrayOf((SignDrawing.PIECE - gap) * large, gap * large))
        }
    val below = drawing.below?.map { (points, ink) -> along(points) to ink }.orEmpty()
    val stroke = Stroke(width = thick * large, miter = SIGN_MITER)
    val lineStroke = Stroke(width = thick * large, miter = SIGN_MITER, pathEffect = pieces)
    return onDrawBehind {
        val now = ink()
        if (mountain != null) {
            val (all, full) = mountain
            drawPath(all, now, alpha = LESS)
            drawPath(full, now)
        }
        if (drawing.groundInk > 0) drawPath(ground, now, alpha = drawing.groundInk, style = stroke)
        if (drawing.lineInk > 0) drawPath(line, now, alpha = drawing.lineInk, style = lineStroke)
        for ((one, ink) in below) drawPath(one, now, alpha = ink, style = stroke)
        drawing.dot?.let { drawCircle(now, it * large, Offset(SignDrawing.MIDDLE, SignDrawing.DOT) * large) }
        for (arm in arms.orEmpty()) drawPath(arm, now, style = stroke)
    }
}

/** As fast as the line of an app, and it goes a very little too far first. */
private val SIGN_MOVES: FiniteAnimationSpec<Float> =
    spring(dampingRatio = 0.9f, stiffness = 420f, visibilityThreshold = 0.002f)

/** A color turns into another one. */
internal val TURNS = tween<Color>(durationMillis = 250, easing = NockerlMotionEasing.standard)

/** So much of the ink the side of a mountain has that is not the full one. */
private const val LESS = 0.62f

/** How far the tip of a line may go beyond the place where its sides meet, in parts of its width. */
internal const val SIGN_MITER = 8f
