package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset

/** The box in which the sign of a task is drawn. */
internal const val SIGN_WIDE = 36f
internal const val SIGN_HIGH = 28f

/**
 * The sign of a task, as numbers from 0 to 1. Each state is a few of them, and between two states they move. So the line really
 * rises to a peak, and nothing fades into something else.
 *
 * @property rise how high the line stands.
 * @property dot the dot in a peak that somebody looks at.
 * @property gaps how far the line is broken into pieces.
 * @property cross the x above the line.
 * @property filled how far the mountain is filled, from the ground on.
 * @property below the two short lines below the line, for a task that has tasks of its own. They grow out of the middle.
 */
internal data class SignShape(
    val rise: Float,
    val dot: Float,
    val gaps: Float,
    val cross: Float,
    val filled: Float,
    val below: Float,
) {
    companion object {
        fun of(
            state: NockerlTaskState,
            steps: NockerlTaskSteps? = null,
            hasTasks: Boolean = false,
        ) = SignShape(
            rise = riseOf(state, steps).toFloat(),
            dot = if (state == NockerlTaskState.IN_REVIEW) 1f else 0f,
            gaps = if (state == NockerlTaskState.BACKLOG) 1f else 0f,
            cross = if (state == NockerlTaskState.CANCELLED) 1f else 0f,
            filled = if (state == NockerlTaskState.DONE) 1f else 0f,
            below = if (hasTasks) 1f else 0f,
        )
    }
}

/**
 * What there is to draw of a [SignShape], in its box. Whatever nobody would see is left out.
 *
 * @property line the line with its peak.
 * @property lineInk how much of its ink it has. It goes while the mountain fills.
 * @property gap how long the gaps in it are, when it is in pieces.
 * @property groundInk the same for the flat line below a mountain.
 * @property sides both sides of the mountain, the one at the left first.
 * @property dot the radius of the dot.
 * @property arm how far each arm of the x goes.
 * @property below the two short lines below the line of a task that has tasks of its own, with how much of their ink one
 *   sees, the one farther up first. They stand below the box, and nothing cuts them off.
 */
internal class SignDrawing(
    val line: List<Offset>,
    val lineInk: Float,
    val gap: Float?,
    val groundInk: Float,
    val sides: Pair<List<Offset>, List<Offset>>?,
    val dot: Float?,
    val arm: Float?,
    val below: List<Pair<List<Offset>, Float>>?,
) {
    companion object {
        const val BASE = 24f
        const val MIDDLE = SIGN_WIDE / 2

        /** Where the dot has its middle, and the x. */
        const val DOT = BASE - 6
        const val CROSS = 15.5f

        /** The flat line. */
        val GROUND = listOf(Offset(1f, BASE), Offset(SIGN_WIDE - 1, BASE))

        /** One piece of the line and one gap are together so long. */
        const val PIECE = 6.2f

        /** Where each of the two short lines below the line stands, and how much of its ink one sees. */
        private val BELOW = listOf(28.4f to 0.7f, 32.8f to 0.45f)

        /** How far beside the middle each of them goes when the task has its tasks below it. */
        private val REACH = listOf(12f, 7f)

        /** Nobody sees so little of them. */
        private const val BELOW_NOTHING = 0.02f

        fun of(shape: SignShape): SignDrawing {
            val (high, half) = 20 * shape.rise to 11.5f * shape.rise
            val peak = listOf(Offset(MIDDLE - half, BASE), Offset(MIDDLE, BASE - high), Offset(MIDDLE + half, BASE))
            val left = (1 - shape.filled).coerceIn(0f, 1f)
            val gap = 3.2f * shape.gaps.coerceIn(0f, 1f)
            val dot = 2.2f * shape.dot * softly(shape.rise.toDouble(), from = 0.5, to = 1.0).toFloat()
            // The x has room only when the peak has gone down.
            val arm = 4 * shape.cross * (1 - shape.rise).coerceIn(0f, 1f)
            val reach = shape.below.coerceIn(0f, 1f)
            return SignDrawing(
                line = if (high < NOTHING) GROUND else listOf(GROUND.first()) + peak + GROUND.last(),
                lineInk = minOf(1f, 2 * left),
                gap = gap.takeIf { it > 0.02f },
                groundInk = minOf(1f, 2 - 2 * left),
                sides = if (left < 1 && high > NOTHING) sidesOf(high, half, ridge = 3 * shape.rise, left) else null,
                dot = dot.takeIf { it > NOTHING },
                arm = arm.takeIf { it > NOTHING },
                below =
                    if (reach < BELOW_NOTHING) {
                        null
                    } else {
                        BELOW.mapIndexed { i, (at, ink) ->
                            listOf(Offset(MIDDLE - REACH[i] * reach, at), Offset(MIDDLE + REACH[i] * reach, at)) to ink
                        }
                    },
            )
        }

        /**
         * @param ridge so far beside the middle the edge between the light side and the dark one meets the ground.
         * @param left so much of the mountain is not filled yet.
         */
        private fun sidesOf(
            high: Float,
            half: Float,
            ridge: Float,
            left: Float,
        ): Pair<List<Offset>, List<Offset>> {
            val top = BASE - high * (1 - left)
            val edge = listOf(Offset(MIDDLE + ridge * left, top), Offset(MIDDLE + ridge, BASE))
            return listOf(Offset(MIDDLE - half, BASE), Offset(MIDDLE - half * left, top)) + edge to
                listOf(Offset(MIDDLE + half, BASE), Offset(MIDDLE + half * left, top)) + edge
        }

        /** Nobody sees so little. */
        private const val NOTHING = 0.05f
    }
}
