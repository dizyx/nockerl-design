package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.FloatSpringSpec
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * The things in a drawing, each as a few numbers on springs. As soon as they belong somewhere else, they move there from where
 * they are, and with the speed that they have.
 *
 * @param gone which numbers something has that is not there. What is new begins with them, and what nobody wants any more goes
 *   there. It is among the others until all of them have come to rest.
 */
@Stable
internal class Follows<K : Any>(
    private val gone: (List<Float>) -> List<Float>,
) {
    /** Where the numbers of something have been when they were wanted somewhere else, how fast, and where they go. */
    private class Way(
        val from: List<Float>,
        val speed: List<Float>,
        val to: List<Float>,
    ) {
        /** How long it takes, in nanoseconds. */
        val long = from.indices.maxOf { SPRING.getDurationNanos(from[it], to[it], speed[it]) }

        fun at(time: Long) = from.indices.map { SPRING.getValueFromNanos(time, from[it], to[it], speed[it]) }

        fun speedAt(time: Long) = from.indices.map { SPRING.getVelocityFromNanos(time, from[it], to[it], speed[it]) }
    }

    private var goals by mutableStateOf(emptyMap<K, List<Float>>())

    /** As long as something moves. */
    private var ways by mutableStateOf(emptyMap<K, Way>())
    private var passed by mutableLongStateOf(0L)

    /** All of them as they are right now. */
    val now: Map<K, List<Float>> get() = if (ways.isEmpty()) goals else ways.mapValues { it.value.at(passed) }

    /** They are simply there. */
    fun areAt(goals: Map<K, List<Float>>) {
        this.goals = goals
        ways = emptyMap()
    }

    /** They go there. Whoever wants something else in between lets them turn around. */
    suspend fun goTo(goals: Map<K, List<Float>>) {
        if (ways.isEmpty() && goals == this.goals) return
        val (before, time) = ways to passed
        val here = now
        ways =
            (here.keys + goals.keys).associateWith { one ->
                val from = here[one] ?: gone(goals.getValue(one))
                Way(from, before[one]?.speedAt(time) ?: from.map { 0f }, to = goals[one] ?: gone(from))
            }
        this.goals = goals
        passed = 0
        val long = (ways.values.maxOf { it.long } / NANOS).toInt()
        // The time goes by as fast as the system lets every movement go. Without animations, all of it is over at once.
        animate(0f, long.toFloat(), animationSpec = tween(long, easing = LinearEasing)) { time, _ ->
            passed = (time * NANOS).toLong()
        }
        ways = emptyMap()
    }

    private companion object {
        val SPRING = FloatSpringSpec(dampingRatio = 0.9f, stiffness = 420f, visibilityThreshold = 0.05f)
        const val NANOS = 1_000_000L
    }
}
